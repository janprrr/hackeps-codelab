import unittest
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import patch, sentinel

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.auth import current_user
from backend.database import Base, get_db
from backend.main import app
from backend.models import Attempt, Exercise, HintUsage, User
from backend.routers import dashboard_router


class DashboardAiRouterTest(unittest.TestCase):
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
            cls.student = User(
                username="dashboard-ai-student",
                password_hash="not-used",
                role="student",
                full_name="AI Student",
            )
            cls.teacher = User(
                username="dashboard-ai-teacher",
                password_hash="not-used",
                role="teacher",
                full_name="AI Teacher",
            )
            cls.exercise = Exercise(
                slug="dashboard-ai-exercise",
                title="Suma fins a N",
                description="A dashboard AI test exercise.",
                concept="bucles",
                buggy_code="def run():\n    return 0\n",
                tests_json="[]",
                hints_json="{}",
                error_types_json='["off_by_one", "other"]',
            )
            db.add_all([cls.student, cls.teacher, cls.exercise])
            db.commit()
            cls.student_id = cls.student.id
            cls.teacher_id = cls.teacher.id
            cls.exercise_id = cls.exercise.id

    @classmethod
    def tearDownClass(cls) -> None:
        cls.engine.dispose()

    def setUp(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(Attempt))
            db.execute(delete(HintUsage))
            db.add_all(
                [
                    Attempt(
                        user_id=self.student_id,
                        exercise_id=self.exercise_id,
                        submitted_code="PRIVATE_SUBMISSION_SHOULD_NOT_LEAK",
                        passed=False,
                        tests_passed=0,
                        tests_total=1,
                        error_type="off_by_one",
                        ai_summary="PRIVATE_SUMMARY_SHOULD_NOT_LEAK",
                        hints_used_at_time=0,
                        created_at=datetime(2026, 1, 1, 12, 0),
                    ),
                    Attempt(
                        user_id=self.student_id,
                        exercise_id=self.exercise_id,
                        submitted_code="PRIVATE_SECOND_SUBMISSION",
                        passed=True,
                        tests_passed=1,
                        tests_total=1,
                        error_type=None,
                        ai_summary=None,
                        hints_used_at_time=1,
                        created_at=datetime(2026, 1, 1, 12, 1),
                    ),
                ]
            )
            db.add(HintUsage(user_id=self.student_id, exercise_id=self.exercise_id, level=1))
            db.commit()

        with dashboard_router._AI_CACHE_LOCK:
            dashboard_router._CLASS_INSIGHT_CACHE.clear()
            dashboard_router._STUDENT_DIAGNOSIS_CACHE.clear()
            dashboard_router._LAST_CLASS_INSIGHT_REFRESH.clear()

        def override_get_db():
            with self.session_factory() as db:
                yield db

        app.dependency_overrides.clear()
        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[current_user] = lambda: User(
            id=self.teacher_id,
            username="dashboard-ai-teacher",
            password_hash="not-used",
            role="teacher",
            full_name="AI Teacher",
        )
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        app.dependency_overrides.clear()

    @classmethod
    def set_response(cls, openai, content: str) -> None:
        openai.return_value.chat.completions.create.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
        )

    def test_class_insight_response_and_evidence_are_aggregated_and_private(self) -> None:
        response_content = (
            '{"insight":"La classe pot revisar els límits dels bucles.",'
            '"suggestion":"Revisar els límits de range().",'
            '"suggested_activity":"Comparar dos rangs durant dos minuts."}'
        )
        alerts = self.client.get("/api/dashboard/alerts").json()
        with patch("backend.services.ai_service.OPENAI_API_KEY", sentinel.api_key), patch(
            "backend.services.ai_service.OpenAI"
        ) as openai:
            self.set_response(openai, response_content)
            response = self.client.get("/api/dashboard/class-insight")
            call = openai.return_value.chat.completions.create.call_args.kwargs

        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(
            set(result),
            {
                "insight",
                "suggestion",
                "suggested_activity",
                "evidence",
                "based_on_attempts",
                "generated_at",
                "cached",
                "source",
            },
        )
        self.assertEqual(result["source"], "ai")
        self.assertFalse(result["cached"])
        self.assertEqual(result["based_on_attempts"], 2)
        self.assertEqual(len(result["evidence"]), len(alerts))
        for item, alert in zip(result["evidence"], alerts):
            for key in ("exercise_id", "error_type", "students_affected", "students_total"):
                self.assertEqual(item[key], alert[key])
            self.assertEqual(item["exercise_title"], "Suma fins a N")
        self.assertNotIn("PRIVATE_SUBMISSION_SHOULD_NOT_LEAK", response.text)
        self.assertNotIn("PRIVATE_SUMMARY_SHOULD_NOT_LEAK", response.text)
        self.assertNotIn("submitted_code", response.text)
        prompt = call["messages"][1]["content"]
        self.assertNotIn("PRIVATE_SUBMISSION_SHOULD_NOT_LEAK", prompt)
        self.assertNotIn("submitted_code", prompt)

    def test_class_insight_caches_for_60_seconds_and_refresh_is_rate_limited(self) -> None:
        with patch("backend.routers.dashboard_router.summarize_class_pattern", return_value={
            "insight": "Insight.",
            "suggestion": "Suggeriment.",
            "suggested_activity": "Activitat de dos minuts.",
        }) as summarize, patch("backend.routers.dashboard_router.time.monotonic", return_value=100):
            first = self.client.get("/api/dashboard/class-insight")
            cached = self.client.get("/api/dashboard/class-insight")
            self.assertEqual(first.status_code, 200)
            self.assertFalse(first.json()["cached"])
            self.assertTrue(cached.json()["cached"])
            summarize.assert_called_once()

            with patch("backend.routers.dashboard_router.time.monotonic", return_value=161):
                expired = self.client.get("/api/dashboard/class-insight")
            self.assertEqual(expired.status_code, 200)
            self.assertFalse(expired.json()["cached"])
            self.assertEqual(summarize.call_count, 2)

        with patch("backend.routers.dashboard_router.summarize_class_pattern", return_value={
            "insight": "Insight.",
            "suggestion": "Suggeriment.",
            "suggested_activity": "Activitat de dos minuts.",
        }) as summarize, patch("backend.routers.dashboard_router.time.monotonic", return_value=200):
            first_refresh = self.client.get("/api/dashboard/class-insight?refresh=1")
            limited_refresh = self.client.get("/api/dashboard/class-insight?refresh=1")
        self.assertEqual(first_refresh.status_code, 200)
        self.assertEqual(limited_refresh.status_code, 429)
        summarize.assert_called_once()

    def test_class_insight_uses_rules_without_key_or_after_openai_error(self) -> None:
        with patch("backend.services.ai_service.OPENAI_API_KEY", None), patch(
            "backend.services.ai_service.OpenAI"
        ) as openai:
            no_key = self.client.get("/api/dashboard/class-insight")
        self.assertEqual(no_key.status_code, 200)
        self.assertEqual(no_key.json()["source"], "rules")
        openai.assert_not_called()

        with patch("backend.services.ai_service.OPENAI_API_KEY", sentinel.api_key), patch(
            "backend.services.ai_service.OpenAI"
        ) as openai:
            openai.return_value.chat.completions.create.side_effect = RuntimeError("provider failure")
            failed = self.client.get("/api/dashboard/class-insight?refresh=1")
        self.assertEqual(failed.status_code, 200)
        self.assertEqual(failed.json()["source"], "rules")
        self.assertIn("off_by_one", failed.json()["insight"])

    def test_diagnosis_response_omits_submitted_code_and_is_cached(self) -> None:
        diagnosis = {
            "pattern": "canvia_error",
            "likely_cause": "L'alumne prova estratègies diferents.",
            "suggested_focus": "Revisar el raonament pas a pas.",
            "teacher_question": "Què esperaves que passés?",
        }
        with patch("backend.routers.dashboard_router.diagnose_student", return_value=diagnosis) as diagnose:
            path = "/api/dashboard/students/{}/diagnosis?exercise_id={}".format(
                self.student_id, self.exercise_id
            )
            response = self.client.get(path)
            cached = self.client.get(path)

        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result["source"], "ai")
        self.assertEqual(result["diagnosis"], diagnosis)
        self.assertEqual(len(result["attempts"]), 2)
        self.assertEqual(set(result["attempts"][0]), {"n", "passed", "error_type", "hints_used_at_time", "created_at"})
        self.assertEqual(cached.json()["diagnosis"], diagnosis)
        diagnose.assert_called_once()
        self.assertNotIn("PRIVATE_SUBMISSION_SHOULD_NOT_LEAK", response.text)
        self.assertNotIn("PRIVATE_SECOND_SUBMISSION", response.text)
        self.assertNotIn("submitted_code", response.text)

    def test_diagnosis_falls_back_without_key_and_missing_resources_return_404(self) -> None:
        with patch("backend.services.ai_service.OPENAI_API_KEY", None):
            response = self.client.get(
                "/api/dashboard/students/{}/diagnosis?exercise_id={}".format(
                    self.student_id, self.exercise_id
                )
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["source"], "rules")
        self.assertIsNone(response.json()["diagnosis"])
        self.assertEqual(len(response.json()["attempts"]), 2)

        missing_student = self.client.get(
            "/api/dashboard/students/9999/diagnosis?exercise_id={}".format(self.exercise_id)
        )
        missing_exercise = self.client.get(
            "/api/dashboard/students/{}/diagnosis?exercise_id=9999".format(self.student_id)
        )
        self.assertEqual(missing_student.status_code, 404)
        self.assertEqual(missing_exercise.status_code, 404)

    def test_unexpected_ai_exception_falls_back_without_server_error(self) -> None:
        path = "/api/dashboard/students/{}/diagnosis?exercise_id={}".format(
            self.student_id, self.exercise_id
        )
        with patch("backend.routers.dashboard_router.diagnose_student", side_effect=RuntimeError("failure")):
            response = self.client.get(path)
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json()["diagnosis"])
        self.assertEqual(response.json()["source"], "rules")

    def test_student_cannot_access_class_insight_or_diagnosis(self) -> None:
        app.dependency_overrides[current_user] = lambda: User(
            id=self.student_id,
            username="dashboard-ai-student",
            password_hash="not-used",
            role="student",
            full_name="AI Student",
        )
        insight = self.client.get("/api/dashboard/class-insight")
        diagnosis = self.client.get(
            "/api/dashboard/students/{}/diagnosis?exercise_id={}".format(
                self.student_id, self.exercise_id
            )
        )
        self.assertEqual(insight.status_code, 403)
        self.assertEqual(diagnosis.status_code, 403)


if __name__ == "__main__":
    unittest.main()