import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.auth import current_user
from backend.database import Base, get_db
from backend.main import app
from backend.models import ExerciseDraft, Generation, Material, User


class MaterialsRouterTest(unittest.TestCase):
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
            teachers = [
                User(username="materials-teacher-1", password_hash="unused", role="teacher", full_name="Teacher 1"),
                User(username="materials-teacher-2", password_hash="unused", role="teacher", full_name="Teacher 2"),
                User(username="materials-student", password_hash="unused", role="student", full_name="Student"),
            ]
            db.add_all(teachers)
            db.commit()
            cls.teacher_ids = (teachers[0].id, teachers[1].id)
            cls.student_id = teachers[2].id

    @classmethod
    def tearDownClass(cls) -> None:
        cls.engine.dispose()

    def setUp(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(ExerciseDraft))
            db.execute(delete(Generation))
            db.execute(delete(Material))
            db.commit()

        def override_get_db():
            with self.session_factory() as db:
                yield db

        app.dependency_overrides[get_db] = override_get_db
        self.as_user(self.teacher_ids[0], "teacher")
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        app.dependency_overrides.clear()

    def as_user(self, user_id: int, role: str) -> None:
        app.dependency_overrides[current_user] = lambda: User(
            id=user_id,
            username="test-user",
            password_hash="unused",
            role=role,
            full_name="Test User",
        )

    def create_material(self, teacher_id: int) -> int:
        with self.session_factory() as db:
            material = Material(teacher_id=teacher_id, filename="notes.txt", size_bytes=5, text="notes")
            db.add(material)
            db.commit()
            return material.id

    def test_upload_list_and_detail_only_return_the_teacher_material(self) -> None:
        response = self.client.post("/api/materials", files={"file": ("notes.txt", b"Hello")})

        self.assertEqual(response.status_code, 201)
        self.assertNotIn("text", response.json())
        material_id = response.json()["id"]
        self.assertEqual(response.json()["size_bytes"], 5)

        listed = self.client.get("/api/materials")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual([material["id"] for material in listed.json()], [material_id])
        self.assertEqual(self.client.get(f"/api/materials/{material_id}").json()["text"], "Hello")

    def test_students_are_forbidden(self) -> None:
        self.as_user(self.student_id, "student")

        response = self.client.get("/api/materials")

        self.assertEqual(response.status_code, 403)

    def test_teacher_cannot_read_or_delete_another_teachers_material(self) -> None:
        material_id = self.create_material(self.teacher_ids[0])
        self.as_user(self.teacher_ids[1], "teacher")

        self.assertEqual(self.client.get("/api/materials").json(), [])
        self.assertEqual(self.client.get(f"/api/materials/{material_id}").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/materials/{material_id}").status_code, 404)

    def test_delete_removes_material_generations_and_drafts(self) -> None:
        with self.session_factory() as db:
            material = Material(teacher_id=self.teacher_ids[0], filename="notes.txt", size_bytes=5, text="notes")
            db.add(material)
            db.flush()
            generation = Generation(material_id=material.id, requested=1, status="done")
            db.add(generation)
            db.flush()
            draft = ExerciseDraft(
                generation_id=generation.id,
                material_id=material.id,
                title="Draft",
                description="Description",
                concept="loops",
                buggy_code="def f(): return 0",
                solution_code="def f(): return 1",
                tests_json="[]",
                hints_json="{}",
                error_types_json="[]",
            )
            db.add(draft)
            db.commit()
            material_id, generation_id, draft_id = material.id, generation.id, draft.id

        response = self.client.delete(f"/api/materials/{material_id}")

        self.assertEqual(response.status_code, 204)
        with self.session_factory() as db:
            self.assertIsNone(db.get(Material, material_id))
            self.assertIsNone(db.get(Generation, generation_id))
            self.assertIsNone(db.get(ExerciseDraft, draft_id))

    def test_upload_rejects_files_over_two_megabytes(self) -> None:
        response = self.client.post(
            "/api/materials",
            files={"file": ("large.txt", b"a" * (2 * 1024 * 1024 + 1))},
        )

        self.assertEqual(response.status_code, 413)


if __name__ == "__main__":
    unittest.main()