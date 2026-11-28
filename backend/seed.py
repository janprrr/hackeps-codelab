"""Dades de demo. Executar:  python -m backend.seed
Es pot repetir sense duplicar res: salta els usuaris i exercicis que ja existeixen."""
import json
from pathlib import Path

from sqlalchemy import select

from .auth import hash_password
from .database import SessionLocal, init_db
from .models import Exercise, User

EXERCISES_DIR = Path(__file__).resolve().parent / "exercises"

# (username, contrasenya, rol, nom complet) — contrasenyes NOMÉS per al demo
USERS = [
    ("professor", "prof1234", "teacher", "Professor Demo"),
    ("alumne1", "alumne1234", "student", "Alumne 1"),
    ("alumne2", "alumne1234", "student", "Alumne 2"),
    ("alumne3", "alumne1234", "student", "Alumne 3"),
    ("alumne4", "alumne1234", "student", "Alumne 4"),
    ("alumne5", "alumne1234", "student", "Alumne 5"),
]


def seed_users(db) -> int:
    creats = 0
    for username, password, role, full_name in USERS:
        if db.scalar(select(User).where(User.username == username)) is None:
            db.add(User(username=username, password_hash=hash_password(password),
                        role=role, full_name=full_name))
            creats += 1
    db.commit()
    return creats


def seed_exercises(db) -> int:
    """Carrega backend/exercises/*.json (en ordre alfabètic: ex1, ex2...)."""
    creats = 0
    for path in sorted(EXERCISES_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        if db.scalar(select(Exercise).where(Exercise.slug == data["slug"])) is not None:
            continue
        db.add(Exercise(
            slug=data["slug"],
            title=data["title"],
            description=data["description"],
            concept=data["concept"],
            function_name=data["function_name"],
            buggy_code=data["buggy_code"],
            # Els 3 camps JSON es desen com a text
            tests_json=json.dumps(data["tests"], ensure_ascii=False),
            hints_json=json.dumps(data["hints"], ensure_ascii=False),
            error_types_json=json.dumps(data["error_types"], ensure_ascii=False),
        ))
        creats += 1
    db.commit()
    return creats


if __name__ == "__main__":
    init_db()
    with SessionLocal() as db:
        print(f"Usuaris creats: {seed_users(db)}")
        print(f"Exercicis creats: {seed_exercises(db)}")
