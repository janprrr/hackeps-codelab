import argparse
import json
from typing import Dict, List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.database import Base, SessionLocal, engine
from backend.models import Attempt, Exercise, HintUsage, User
from backend.seed import DEMO_USERS, seed_data

SIMULATED_SUMMARY_PREFIX = "Intent simulat del seed demo: "
ERROR_SUMMARIES = {
    "off_by_one": "El recompte del bucle queda desplaçat en un pas.",
    "assignacio_vs_comparacio": "La condició no està fent la comparació esperada.",
    "condicio_invertida": "El resultat de la condició queda invertit.",
    "variable_no_inicialitzada": "S'utilitza una variable abans d'inicialitzar-la.",
    "bucle_infinit": "El bucle no modifica prou l'estat per acabar.",
    "other": "L'intent continua fallant en un altre aspecte del concepte.",
}

ATTEMPT_PLAN: Dict[str, Dict[str, List[Tuple[bool, Optional[str]]]]] = {
    "student1": {
        "ex1_bucle_off_by_one": [(False, "off_by_one"), (False, "off_by_one")],
        "ex2_assignacio_vs_comparacio": [(True, None)],
        "ex3_condicio_invertida": [(False, "condicio_invertida")],
        "ex4_variable_no_inicialitzada": [(True, None)],
        "ex5_bucle_infinit": [(True, None)],
    },
    "student2": {
        "ex1_bucle_off_by_one": [(False, "off_by_one")],
        "ex2_assignacio_vs_comparacio": [(False, "assignacio_vs_comparacio"), (True, None)],
        "ex3_condicio_invertida": [(True, None)],
        "ex4_variable_no_inicialitzada": [(True, None)],
        "ex5_bucle_infinit": [(False, "bucle_infinit")],
    },
    "student3": {
        "ex1_bucle_off_by_one": [(False, "off_by_one"), (False, "off_by_one")],
        "ex2_assignacio_vs_comparacio": [(True, None)],
        "ex3_condicio_invertida": [(False, "condicio_invertida")],
        "ex4_variable_no_inicialitzada": [(True, None)],
        "ex5_bucle_infinit": [(True, None)],
    },
    "student4": {
        "ex1_bucle_off_by_one": [(True, None)],
        "ex2_assignacio_vs_comparacio": [(False, "assignacio_vs_comparacio")],
        "ex3_condicio_invertida": [(True, None)],
        "ex5_bucle_infinit": [(False, "bucle_infinit"), (False, "bucle_infinit"), (False, "bucle_infinit")],
    },
    "student5": {
        "ex1_bucle_off_by_one": [(True, None)],
        "ex2_assignacio_vs_comparacio": [(True, None)],
        "ex3_condicio_invertida": [(True, None)],
        "ex4_variable_no_inicialitzada": [(True, None)],
        "ex5_bucle_infinit": [(True, None)],
    },
}

HINT_PLAN: Dict[Tuple[str, str], Tuple[int, ...]] = {
    ("student1", "ex1_bucle_off_by_one"): (1,),
    ("student2", "ex1_bucle_off_by_one"): (1,),
    ("student2", "ex2_assignacio_vs_comparacio"): (1,),
    ("student3", "ex1_bucle_off_by_one"): (1, 2),
    ("student4", "ex2_assignacio_vs_comparacio"): (1,),
    ("student4", "ex5_bucle_infinit"): (1, 2),
}


def seed_demo_data(db: Session) -> int:
    existing_seed_attempt = db.scalar(
        select(Attempt.id).where(Attempt.ai_summary.startswith(SIMULATED_SUMMARY_PREFIX)).limit(1)
    )
    if existing_seed_attempt is not None:
        return 0

    student_usernames = [username for username, _, role in DEMO_USERS if role == "student"]
    students = db.scalars(
        select(User).where(User.role == "student", User.username.in_(student_usernames))
    ).all()
    students_by_username = {student.username: student for student in students}
    if set(students_by_username) != set(student_usernames):
        raise ValueError("Seed demo students are missing; run backend.seed first.")

    exercises = db.scalars(select(Exercise).order_by(Exercise.slug)).all()
    exercises_by_slug = {exercise.slug: exercise for exercise in exercises}
    requested_slugs = {slug for plan in ATTEMPT_PLAN.values() for slug in plan}
    if not requested_slugs.issubset(exercises_by_slug):
        raise ValueError("Seed demo exercises are missing; run backend.seed first.")

    hint_counts = {key: len(levels) for key, levels in HINT_PLAN.items()}
    db.add_all(
        [
            HintUsage(
                user_id=students_by_username[username].id,
                exercise_id=exercises_by_slug[slug].id,
                level=level,
            )
            for (username, slug), levels in HINT_PLAN.items()
            for level in levels
        ]
    )

    attempts = []
    for username, exercise_plan in ATTEMPT_PLAN.items():
        for slug, outcomes in exercise_plan.items():
            exercise = exercises_by_slug[slug]
            tests_total = len(json.loads(exercise.tests_json))
            for passed, error_type in outcomes:
                attempts.append(
                    Attempt(
                        user_id=students_by_username[username].id,
                        exercise_id=exercise.id,
                        submitted_code=(
                            "# Intent simulat pel seed demo; no s'executa.\n"
                            if passed
                            else exercise.buggy_code
                        ),
                        passed=passed,
                        tests_passed=tests_total if passed else max(0, tests_total - 1),
                        tests_total=tests_total,
                        error_type=error_type,
                        ai_summary=(
                            SIMULATED_SUMMARY_PREFIX + ERROR_SUMMARIES[error_type]
                            if error_type is not None
                            else None
                        ),
                        hints_used_at_time=hint_counts.get((username, slug), 0),
                    )
                )
    db.add_all(attempts)
    db.commit()
    return len(attempts)


def main(argv: Optional[List[str]] = None) -> None:
    parser = argparse.ArgumentParser(description="Seed simulated student attempts for the demo.")
    parser.add_argument(
        "--demo-passwords",
        action="store_true",
        help="set the demo password for all seeded users",
    )
    args = parser.parse_args(argv)

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        credentials = seed_data(db, demo_passwords=args.demo_passwords)
        attempts_created = seed_demo_data(db)
    if args.demo_passwords:
        print("Demo password configured for all seeded users.")
    elif credentials:
        print("Generated demo credentials (save them now):")
        for username, password in credentials:
            print("{}: {}".format(username, password))
    if attempts_created:
        print("Added {} simulated student attempts.".format(attempts_created))
    else:
        print("Simulated attempts are already seeded.")


if __name__ == "__main__":
    main()