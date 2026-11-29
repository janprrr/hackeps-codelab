import argparse
import json
import secrets
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.auth import hash_password
from backend.database import Base, SessionLocal, engine
from backend.models import Exercise, User

EXERCISES_DIR = Path(__file__).resolve().parent / "exercises"
DEMO_PASSWORD = "demo1234"
DEMO_USERS = [
    ("teacher", "Professor/a", "teacher"),
    ("student1", "Alumne 1", "student"),
    ("student2", "Alumne 2", "student"),
    ("student3", "Alumne 3", "student"),
    ("student4", "Alumne 4", "student"),
    ("student5", "Alumne 5", "student"),
]


def seed_data(db: Session, demo_passwords: bool = False) -> List[Tuple[str, str]]:
    credentials = []
    for username, full_name, role in DEMO_USERS:
        user = db.scalar(select(User).where(User.username == username))
        if user is None or demo_passwords:
            password = DEMO_PASSWORD if demo_passwords else secrets.token_urlsafe(16)
            password_hash = hash_password(password)
            if user is None:
                db.add(
                    User(
                        username=username,
                        full_name=full_name,
                        role=role,
                        password_hash=password_hash,
                    )
                )
            else:
                user.password_hash = password_hash
            if not demo_passwords:
                credentials.append((username, password))

    for exercise_path in sorted(
        EXERCISES_DIR.glob("*.json"),
        key=lambda path: int(path.stem.split("_", 1)[0][2:]),
    ):
        with exercise_path.open("r", encoding="utf-8") as exercise_file:
            exercise_data: Dict[str, object] = json.load(exercise_file)

        exercise = db.scalar(select(Exercise).where(Exercise.slug == exercise_data["slug"]))
        values = {
            "slug": exercise_data["slug"],
            "title": exercise_data["title"],
            "description": exercise_data["description"],
            "concept": exercise_data["concept"],
            "buggy_code": exercise_data["buggy_code"],
            "tests_json": json.dumps(exercise_data["tests"], ensure_ascii=False),
            "hints_json": json.dumps(exercise_data["hints"], ensure_ascii=False),
            "error_types_json": json.dumps(exercise_data["error_types"], ensure_ascii=False),
        }
        if exercise is None:
            db.add(Exercise(**values))
        else:
            for field, value in values.items():
                setattr(exercise, field, value)

    db.commit()
    return credentials


def main(argv: Optional[List[str]] = None) -> None:
    parser = argparse.ArgumentParser(description="Seed demo users and exercises.")
    parser.add_argument(
        "--demo-passwords",
        action="store_true",
        help="set the demo password for all seeded users",
    )
    args = parser.parse_args(argv)

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        credentials = seed_data(db, demo_passwords=args.demo_passwords)
    if args.demo_passwords:
        print("Demo password configured for all seeded users.")
    elif credentials:
        print("Generated demo credentials (save them now):")
        for username, password in credentials:
            print("{}: {}".format(username, password))
    else:
        print("Demo users and exercises are already seeded.")


if __name__ == "__main__":
    main()