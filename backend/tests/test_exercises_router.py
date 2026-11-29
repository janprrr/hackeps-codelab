import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.auth import require_student
from backend.database import Base, get_db
from backend.main import app
from backend.models import Exercise, User


class ExerciseRouterResponseTest(unittest.TestCase):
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
                username="response-test-student",
                password_hash="not-used",
                role="student",
                full_name="Response Test Student",
            )
            exercise = Exercise(
                slug="internal-error-type-slug",
                title="Response test exercise",
                description="A test exercise.",
                concept="loops",
                buggy_code="def run():\n    return 1\n",
                tests_json="[]",
                hints_json="{}",
                error_types_json="[]",
            )
            db.add_all([student, exercise])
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
            username="response-test-student",
            password_hash="not-used",
            role="student",
            full_name="Response Test Student",
        )
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        app.dependency_overrides.clear()

    def test_exercise_list_does_not_expose_slug(self) -> None:
        response = self.client.get("/api/exercises")

        self.assertEqual(response.status_code, 200)
        self.assertFalse({"slug", "tests", "expected", "solution"} & response.json()[0].keys())

    def test_exercise_detail_does_not_expose_slug(self) -> None:
        response = self.client.get("/api/exercises/{}".format(self.exercise_id))

        self.assertEqual(response.status_code, 200)
        self.assertFalse({"slug", "tests", "expected", "solution"} & response.json().keys())


if __name__ == "__main__":
    unittest.main()