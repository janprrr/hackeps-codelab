import json
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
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

        self.assertEqual(len(exercise_files), 5)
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
                hints_json="{}",
                error_types_json="[]",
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
        def override_get_db():
            with self.session_factory() as db:
                yield db

        app.dependency_overrides[get_db] = override_get_db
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

    def test_attempt_is_saved_and_success_marks_exercise_done_without_expected(self) -> None:
        response = self.client.post(
            "/api/attempts",
            json={"exercise_id": self.exercise_id, "code": "def square(n):\n    return n * n\n"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.json()), {"passed", "tests_passed", "tests_total", "message"})
        self.assertTrue(response.json()["passed"])
        self.assertNotIn("expected", response.text)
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

    def test_failed_attempt_response_does_not_expose_expected(self) -> None:
        response = self.client.post(
            "/api/attempts",
            json={"exercise_id": self.exercise_id, "code": "def square(n):\n    return n + n\n"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["passed"])
        self.assertNotIn("expected", response.text)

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