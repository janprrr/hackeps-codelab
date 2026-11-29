import unittest
from datetime import datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.auth import current_user
from backend.database import Base, get_db
from backend.main import app
from backend.models import Attempt, Exercise, HintUsage, User
from backend.services import stats_service


class DashboardRouterTest(unittest.TestCase):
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
            students = [
                User(
                    username="dashboard-student-{}".format(index),
                    password_hash="not-used",
                    role="student",
                    full_name="Student {}".format(index),
                )
                for index in range(1, 6)
            ]
            teacher = User(
                username="dashboard-teacher",
                password_hash="not-used",
                role="teacher",
                full_name="Dashboard Teacher",
            )
            exercise = Exercise(
                slug="dashboard-exercise",
                title="Dashboard exercise",
                description="A dashboard test exercise.",
                concept="bucles",
                buggy_code="def run():\n    return 0\n",
                tests_json="[]",
                hints_json="{}",
                error_types_json='["off_by_one", "other"]',
            )
            untouched_exercise = Exercise(
                slug="dashboard-untouched",
                title="Untouched exercise",
                description="No attempts yet.",
                concept="bucles",
                buggy_code="def run():\n    return 0\n",
                tests_json="[]",
                hints_json="{}",
                error_types_json="[]",
            )
            db.add_all(students + [teacher, exercise, untouched_exercise])
            db.commit()
            cls.student_ids = [student.id for student in students]
            cls.teacher_id = teacher.id
            cls.exercise_id = exercise.id
            cls.untouched_exercise_id = untouched_exercise.id

    @classmethod
    def _seed_attempts_and_hints(cls) -> None:
        with cls.session_factory() as db:
            attempt_specs = [
                (cls.student_ids[0], False, "off_by_one"),
                (cls.student_ids[0], False, "off_by_one"),
                (cls.student_ids[0], False, "other"),
                (cls.student_ids[1], False, "off_by_one"),
                (cls.student_ids[2], False, "off_by_one"),
                (cls.student_ids[2], True, None),
                (cls.student_ids[4], True, None),
                (cls.teacher_id, False, "off_by_one"),
            ]
            start = datetime(2026, 1, 1)
            db.add_all(
                [
                    Attempt(
                        user_id=user_id,
                        exercise_id=cls.exercise_id,
                        submitted_code="private student code",
                        passed=passed,
                        tests_passed=1 if passed else 0,
                        tests_total=1,
                        error_type=error_type,
                        ai_summary="private summary",
                        hints_used_at_time=0,
                        created_at=start + timedelta(minutes=index),
                    )
                    for index, (user_id, passed, error_type) in enumerate(attempt_specs)
                ]
            )
            hint_specs = [
                (cls.student_ids[0], 1),
                (cls.student_ids[0], 2),
                (cls.student_ids[1], 1),
                (cls.student_ids[2], 1),
                (cls.teacher_id, 1),
                (cls.teacher_id, 2),
            ]
            db.add_all(
                [HintUsage(user_id=user_id, exercise_id=cls.exercise_id, level=level) for user_id, level in hint_specs]
            )
            db.commit()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.engine.dispose()

    def setUp(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(Attempt))
            db.execute(delete(HintUsage))
            db.commit()
        self._seed_attempts_and_hints()

        def override_get_db():
            with self.session_factory() as db:
                yield db

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[current_user] = lambda: User(
            id=self.teacher_id,
            username="dashboard-teacher",
            password_hash="not-used",
            role="teacher",
            full_name="Dashboard Teacher",
        )
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        app.dependency_overrides.clear()

    def test_overview_aggregates_class_success_attempts_and_hints(self) -> None:
        response = self.client.get("/api/dashboard/overview")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["hardest_exercise_id"], self.exercise_id)
        self.assertEqual([row["exercise_id"] for row in payload["exercises"]], [self.exercise_id, self.untouched_exercise_id])
        exercise = payload["exercises"][0]
        self.assertEqual(exercise["concept"], "bucles")
        self.assertEqual(exercise["students_total"], 5)
        self.assertEqual(exercise["students_done"], 2)
        self.assertEqual(exercise["success_rate"], 0.4)
        self.assertEqual(exercise["avg_attempts"], 1.4)
        self.assertEqual(exercise["avg_hints"], 0.8)
        untouched = payload["exercises"][1]
        self.assertEqual(untouched["students_done"], 0)
        self.assertEqual(untouched["success_rate"], 0)
        self.assertEqual(untouched["avg_attempts"], 0)
        self.assertEqual(untouched["avg_hints"], 0)
        self.assertEqual(
            payload["by_concept"],
            [
                {"concept": "bucles", "exercises_total": 2, "success_rate": 0.2, "students_done": 2},
            ],
        )

    def test_students_include_pending_and_compute_status_from_student_records(self) -> None:
        response = self.client.get("/api/dashboard/students")

        self.assertEqual(response.status_code, 200)
        rows = response.json()
        self.assertEqual(len(rows), 10)
        self.assertEqual(
            [(row["exercise_id"], row["student_id"]) for row in rows],
            sorted((row["exercise_id"], row["student_id"]) for row in rows),
        )
        by_student = {row["student_id"]: row for row in rows if row["exercise_id"] == self.exercise_id}
        self.assertEqual(by_student[self.student_ids[0]]["status"], "stuck")
        self.assertEqual(by_student[self.student_ids[0]]["attempts"], 3)
        self.assertEqual(by_student[self.student_ids[0]]["hints_used"], 2)
        self.assertEqual(by_student[self.student_ids[0]]["last_error_type"], "other")
        self.assertEqual(by_student[self.student_ids[1]]["status"], "in_progress")
        self.assertEqual(by_student[self.student_ids[2]]["status"], "done")
        self.assertEqual(by_student[self.student_ids[3]]["status"], "pending")
        self.assertEqual(by_student[self.student_ids[4]]["status"], "done")
        self.assertTrue(all(row["student_id"] != self.teacher_id for row in rows))

    def test_segments_classify_students_and_return_student_id_order(self) -> None:
        response = self.client.get("/api/dashboard/segments")

        self.assertEqual(response.status_code, 200)
        segments = response.json()
        self.assertEqual([item["student_id"] for item in segments], self.student_ids)
        by_student = {item["student_id"]: item for item in segments}
        self.assertEqual(by_student[self.student_ids[0]]["segment"], "support")
        self.assertEqual(by_student[self.student_ids[0]]["exercises_stuck"], 1)
        self.assertEqual(by_student[self.student_ids[0]]["reasons"], ["1 exercici encallat"])
        self.assertEqual(by_student[self.student_ids[1]]["segment"], "progress")
        self.assertEqual(by_student[self.student_ids[2]]["segment"], "progress")
        self.assertEqual(by_student[self.student_ids[2]]["exercises_done"], 1)

    def test_segments_mark_fast_completers_as_challenge(self) -> None:
        with self.session_factory() as db:
            exercises = [
                Exercise(
                    slug="dashboard-challenge-{}".format(index),
                    title="Challenge {}".format(index),
                    description="Temporary challenge exercise.",
                    concept="bucles",
                    buggy_code="def run():\n    return 0\n",
                    tests_json="[]",
                    hints_json="{}",
                    error_types_json="[]",
                )
                for index in (1, 2)
            ]
            db.add_all(exercises)
            db.flush()
            exercise_ids = [exercise.id for exercise in exercises]
            db.add_all(
                [
                    Attempt(
                        user_id=self.student_ids[4],
                        exercise_id=exercise_id,
                        submitted_code="temporary test code",
                        passed=True,
                        tests_passed=1,
                        tests_total=1,
                        error_type=None,
                        ai_summary=None,
                        hints_used_at_time=0,
                    )
                    for exercise_id in exercise_ids
                ]
            )
            db.commit()

        try:
            response = self.client.get("/api/dashboard/segments")
            self.assertEqual(response.status_code, 200)
            student = next(item for item in response.json() if item["student_id"] == self.student_ids[4])
            self.assertEqual(student["segment"], "challenge")
            self.assertEqual(student["exercises_done"], 3)
            self.assertIn("Mitjana d'1 intent", student["reasons"])
            self.assertIn("Mitjana de 0 pistes", student["reasons"])
        finally:
            with self.session_factory() as db:
                db.execute(delete(Attempt).where(Attempt.exercise_id.in_(exercise_ids)))
                db.execute(delete(Exercise).where(Exercise.id.in_(exercise_ids)))
                db.commit()

    def test_rule_based_insight_uses_alert_evidence_and_suggests_two_minute_activity(self) -> None:
        stats = {
            "alerts": [
                {
                    "exercise_id": self.exercise_id,
                    "error_type": "off_by_one",
                    "students_affected": 3,
                    "students_total": 5,
                }
            ],
            "overview": {
                "exercises": [
                    {"exercise_id": self.exercise_id, "title": "Suma fins a N", "success_rate": 0.4}
                ],
                "hardest_exercise_id": self.exercise_id,
            },
        }

        result = stats_service.build_rule_based_insight(stats)

        self.assertEqual(result["insight"], "3 de 5 alumnes fallen off_by_one a Suma fins a N")
        self.assertEqual(result["suggestion"], "Reexplicar què inclou range()")
        self.assertIn("2 minuts", result["suggested_activity"])
        self.assertEqual(
            result["evidence"],
            [
                {
                    "exercise_id": self.exercise_id,
                    "exercise_title": "Suma fins a N",
                    "error_type": "off_by_one",
                    "students_affected": 3,
                    "students_total": 5,
                }
            ],
        )

    def test_rule_based_insight_handles_empty_stats_and_hardest_exercise(self) -> None:
        empty_result = stats_service.build_rule_based_insight(
            {"alerts": [], "overview": {"exercises": [], "hardest_exercise_id": None}}
        )
        self.assertIn("encara no hi ha prou dades", empty_result["insight"].lower())
        self.assertEqual(empty_result["evidence"], [])

        hardest_result = stats_service.build_rule_based_insight(
            {
                "alerts": [],
                "overview": {
                    "exercises": [
                        {"exercise_id": self.exercise_id, "title": "Suma fins a N", "success_rate": 0.2}
                    ],
                    "hardest_exercise_id": self.exercise_id,
                },
            }
        )
        self.assertIn("Suma fins a N", hardest_result["insight"])
        self.assertIn("2 minuts", hardest_result["suggested_activity"])

    def test_errors_count_failed_attempts_and_exclude_teacher(self) -> None:
        response = self.client.get("/api/dashboard/errors")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            [{"exercise_id": self.exercise_id, "counts": {"off_by_one": 4, "other": 1}}],
        )

    def test_alerts_count_distinct_students_and_exclude_generic_errors(self) -> None:
        response = self.client.get("/api/dashboard/alerts")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            [
                {
                    "exercise_id": self.exercise_id,
                    "error_type": "off_by_one",
                    "students_affected": 3,
                    "students_total": 5,
                }
            ],
        )

    def test_student_receives_forbidden(self) -> None:
        app.dependency_overrides[current_user] = lambda: User(
            id=self.student_ids[0],
            username="dashboard-student-1",
            password_hash="not-used",
            role="student",
            full_name="Student 1",
        )

        response = self.client.get("/api/dashboard/overview")
        segments_response = self.client.get("/api/dashboard/segments")

        self.assertEqual(response.status_code, 403)
        self.assertEqual(segments_response.status_code, 403)

    def test_responses_do_not_expose_student_code_or_private_fields(self) -> None:
        responses = [
            self.client.get("/api/dashboard/overview"),
            self.client.get("/api/dashboard/students"),
            self.client.get("/api/dashboard/errors"),
            self.client.get("/api/dashboard/alerts"),
            self.client.get("/api/dashboard/segments"),
        ]

        for response in responses:
            self.assertEqual(response.status_code, 200)
            for private_field in (
                "submitted_code",
                "tests_json",
                "expected",
                "ai_summary",
                "private student code",
                "private summary",
            ):
                self.assertNotIn(private_field, response.text)

    def test_empty_attempt_data_returns_zeroes_or_empty_lists(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(Attempt))
            db.execute(delete(HintUsage))
            db.commit()

        overview = self.client.get("/api/dashboard/overview").json()
        students = self.client.get("/api/dashboard/students").json()
        errors = self.client.get("/api/dashboard/errors").json()
        alerts = self.client.get("/api/dashboard/alerts").json()
        segments = self.client.get("/api/dashboard/segments").json()

        self.assertIsNone(overview["hardest_exercise_id"])
        self.assertTrue(all(row["success_rate"] == 0 and row["avg_attempts"] == 0 and row["avg_hints"] == 0 for row in overview["exercises"]))
        self.assertTrue(all(row["status"] == "pending" for row in students))
        self.assertEqual(errors, [])
        self.assertEqual(alerts, [])
        self.assertEqual(len(segments), 5)
        self.assertTrue(all(item["segment"] == "progress" for item in segments))

    def test_empty_database_returns_empty_responses_without_division_by_zero(self) -> None:
        empty_engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=empty_engine)
        empty_session_factory = sessionmaker(bind=empty_engine, expire_on_commit=False)

        def override_empty_db():
            with empty_session_factory() as db:
                yield db

        app.dependency_overrides[get_db] = override_empty_db
        client = TestClient(app)
        try:
            overview = client.get("/api/dashboard/overview")
            students = client.get("/api/dashboard/students")
            errors = client.get("/api/dashboard/errors")
            alerts = client.get("/api/dashboard/alerts")
            segments = client.get("/api/dashboard/segments")

            self.assertEqual(overview.status_code, 200)
            self.assertEqual(
                overview.json(),
                {"exercises": [], "by_concept": [], "hardest_exercise_id": None},
            )
            self.assertEqual(students.json(), [])
            self.assertEqual(errors.json(), [])
            self.assertEqual(alerts.json(), [])
            self.assertEqual(segments.json(), [])
        finally:
            client.close()
            empty_engine.dispose()


if __name__ == "__main__":
    unittest.main()