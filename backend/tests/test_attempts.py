import json
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.auth import require_student
from backend.database import Base, get_db
from backend.main import app
from backend.models import Attempt, Exercise, HintUsage, User
from backend.services.runner import function_name_from_code, run_tests


class RunnerTest(unittest.TestCase):
    def test_function_name_is_readable_from_all_exercise_sources(self) -> None:
        exercises_directory = Path(__file__).resolve().parents[1] / "exercises"
        exercise_files = sorted(exercises_directory.glob("*.json"))

        self.assertEqual(len(exercise_files), 15)
        for exercise_path in exercise_files:
            with exercise_path.open("r", encoding="utf-8") as exercise_file:
                exercise = json.load(exercise_file)
            self.assertEqual(function_name_from_code(exercise["buggy_code"]), exercise["function_name"])

    def test_correct_code_passes(self) -> None:
        result = run_tests("def square(n):\n    return n * n\n", "square", [{"args": [3], "expected": 9}])

        self.assertTrue(result["passed"])
        self.assertEqual(result["tests_passed"], 1)
        self.assertEqual(result["tests_total"], 1)

    def test_incorrect_code_fails(self) -> None:
        result = run_tests("def square(n):\n    return n + n\n", "square", [{"args": [3], "expected": 9}])

        self.assertFalse(result["passed"])
        self.assertEqual(result["tests_passed"], 0)
        self.assertEqual(result["failed_test_indices"], [1])
        self.assertNotIn("expected", repr(result))

    def test_infinite_loop_times_out(self) -> None:
        result = run_tests(
            "def square(n):\n    while True:\n        pass\n",
            "square",
            [{"args": [3], "expected": 9}],
        )

        self.assertFalse(result["passed"])
        self.assertEqual(result["error_message"], "El codi ha trigat massa.")

    def test_syntax_error_is_reported_without_traceback(self) -> None:
        result = run_tests("def square(:\n    return 9\n", "square", [{"args": [3], "expected": 9}])

        self.assertFalse(result["passed"])
        self.assertIn("sintaxi", result["error_message"])
        self.assertNotIn("Traceback", result["error_message"])

    def test_student_code_does_not_receive_project_environment(self) -> None:
        result = run_tests(
            "import os\ndef has_openai_key():\n    return 'OPENAI_API_KEY' in os.environ\n",
            "has_openai_key",
            [{"args": [], "expected": False}],
        )

        self.assertTrue(result["passed"])

    def test_excessive_output_is_bounded(self) -> None:
        result = run_tests(
            "def square(n):\n    print('x' * 100000)\n    return n * n\n",
            "square",
            [{"args": [3], "expected": 9}],
        )

        self.assertFalse(result["passed"])
        self.assertIn("sortida", result["error_message"])


class AttemptsRouterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=cls.engine)
        cls.session_factory = sessionmaker(bind=cls.engine, expire_on_commit=False)
        with cls.session_factory() as db:
            student = User(
                username="attempt-test-student",
                password_hash="not-used",
                role="student",
                full_name="Attempt Test Student",
            )
            exercise = Exercise(
                slug="attempt-test",
                title="Square a number",
                description="Return the square of a number.",
                concept="functions",
                buggy_code="def square(n):\n    return n + n\n",
                tests_json=json.dumps([{"args": [3], "expected": 9}]),
                hints_json=json.dumps({"1": "Hint one", "2": "Hint two", "3": "Hint three"}),
                error_types_json=json.dumps(["off_by_one", "other"]),
            )
            db.add_all([student, exercise])
            db.commit()
            db.add_all(
                [
                    HintUsage(user_id=student.id, exercise_id=exercise.id, level=1),
                    HintUsage(user_id=student.id, exercise_id=exercise.id, level=2),
                ]
            )
            db.commit()
            cls.student_id = student.id
            cls.exercise_id = exercise.id

    @classmethod
    def tearDownClass(cls) -> None:
        cls.engine.dispose()

    def setUp(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(Attempt))
            db.execute(delete(HintUsage))
            db.add_all(
                [
                    HintUsage(user_id=self.student_id, exercise_id=self.exercise_id, level=1),
                    HintUsage(user_id=self.student_id, exercise_id=self.exercise_id, level=2),
                ]
            )
            db.commit()

        def override_get_db():
            with self.session_factory() as db:
                yield db

        app.dependency_overrides[get_db] = override_get_db
        self.session_local_patcher = patch("backend.routers.attempts_router.SessionLocal", self.session_factory)
        self.session_local_patcher.start()
        app.dependency_overrides[require_student] = lambda: User(
            id=self.student_id,
            username="attempt-test-student",
            password_hash="not-used",
            role="student",
            full_name="Attempt Test Student",
        )
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        app.dependency_overrides.clear()
        self.session_local_patcher.stop()

    @patch("backend.routers.attempts_router.classify_error")
    def test_attempt_is_saved_and_success_marks_exercise_done_without_expected(self, classify_mock) -> None:
        response = self.client.post(
            "/api/attempts",
            json={"exercise_id": self.exercise_id, "code": "def square(n):\n    return n * n\n"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.json()), {"passed", "tests_passed", "tests_total", "message", "new_badges", "xp_gained"})
        self.assertTrue(response.json()["passed"])
        self.assertNotIn("expected", response.text)
        classify_mock.assert_not_called()
        with self.session_factory() as db:
            attempt = db.scalar(select(Attempt).where(Attempt.user_id == self.student_id))
            self.assertIsNotNone(attempt)
            self.assertEqual(attempt.submitted_code, "def square(n):\n    return n * n\n")
            self.assertTrue(attempt.passed)
            self.assertEqual(attempt.tests_passed, 1)
            self.assertEqual(attempt.tests_total, 1)
            self.assertEqual(attempt.hints_used_at_time, 2)
            self.assertIsNone(attempt.error_type)
            self.assertIsNone(attempt.ai_summary)

        exercises_response = self.client.get("/api/exercises")
        self.assertEqual(exercises_response.status_code, 200)
        self.assertEqual(exercises_response.json()[0]["status"], "done")

    @patch(
        "backend.routers.attempts_router.classify_error",
        return_value={"error_type": "off_by_one", "summary": "El límit del càlcul no coincideix."},
    )
    def test_failed_attempt_response_does_not_expose_classification_or_expected(self, classify_mock) -> None:
        response = self.client.post(
            "/api/attempts",
            json={"exercise_id": self.exercise_id, "code": "def square(n):\n    return n + n\n"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["passed"])
        self.assertNotIn("expected", response.text)
        self.assertNotIn("error_type", response.text)
        self.assertNotIn("summary", response.text)
        classify_mock.assert_called_once()
        with self.session_factory() as db:
            attempt = db.scalar(select(Attempt).where(Attempt.user_id == self.student_id))
            self.assertEqual(attempt.error_type, "off_by_one")
            self.assertEqual(attempt.ai_summary, "El límit del càlcul no coincideix.")

    def test_hints_are_returned_in_order_and_third_hint_is_not_logged_twice(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(HintUsage))
            db.commit()

        with patch("backend.routers.attempts_router.classify_error", return_value={"error_type": "other", "summary": ""}):
            self.client.post(
                "/api/attempts",
                json={"exercise_id": self.exercise_id, "code": "def square(n):\n    return n * n\n"},
            )

        responses = [
            self.client.post("/api/hints", json={"exercise_id": self.exercise_id})
            for _ in range(4)
        ]
        self.assertEqual([response.json()["level"] for response in responses], [1, 2, 3, 3])
        self.assertEqual([response.json()["hint"] for response in responses], ["Hint one", "Hint two", "Hint three", "Hint three"])
        self.assertEqual([response.json()["hints_remaining"] for response in responses], [2, 1, 0, 0])
        self.assertTrue(all(set(response.json()) == {"level", "hint", "hints_remaining"} for response in responses))
        with self.session_factory() as db:
            usage_count = db.scalar(select(func.count(HintUsage.id)))
            self.assertEqual(usage_count, 3)

    def test_hints_require_a_previous_attempt(self) -> None:
        response = self.client.post("/api/hints", json={"exercise_id": self.exercise_id})

        self.assertEqual(response.status_code, 409)
        self.assertIn("Prova-ho primer", response.json()["detail"])

    def test_attempt_records_updated_hint_count(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(HintUsage))
            db.commit()
        with patch("backend.routers.attempts_router.classify_error"):
            self.client.post(
                "/api/attempts",
                json={"exercise_id": self.exercise_id, "code": "def square(n):\n    return n * n\n"},
            )
        for _ in range(2):
            self.client.post("/api/hints", json={"exercise_id": self.exercise_id})
        self.client.post("/api/attempts", json={"exercise_id": self.exercise_id, "code": "def square(n):\n    return n * n\n"})

        with self.session_factory() as db:
            attempts = db.scalars(select(Attempt).order_by(Attempt.id)).all()
            self.assertEqual(attempts[-1].hints_used_at_time, 2)

    def test_unknown_exercise_returns_404(self) -> None:
        response = self.client.post("/api/attempts", json={"exercise_id": 9999, "code": ""})

        self.assertEqual(response.status_code, 404)

    def test_code_size_is_limited(self) -> None:
        response = self.client.post(
            "/api/attempts",
            json={"exercise_id": self.exercise_id, "code": "x" * 10001},
        )

        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()