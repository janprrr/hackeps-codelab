import contextlib
import io
import unittest

from sqlalchemy import create_engine, delete, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.auth import verify_password
from backend.database import Base
from backend.models import Attempt, Exercise, HintUsage, User
from backend.seed import DEMO_PASSWORD, DEMO_USERS, seed_data
from backend.seed_demo import SIMULATED_SUMMARY_PREFIX, seed_demo_data


class SeedDemoTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=cls.engine)
        cls.session_factory = sessionmaker(bind=cls.engine, expire_on_commit=False)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.engine.dispose()

    def setUp(self) -> None:
        with self.session_factory() as db:
            db.execute(delete(HintUsage))
            db.execute(delete(Attempt))
            db.execute(delete(Exercise))
            db.execute(delete(User))
            db.commit()

    def test_seed_demo_patterns_are_student_only_and_idempotent(self) -> None:
        with self.session_factory() as db:
            seed_data(db)
            exercises = db.scalars(select(Exercise).order_by(Exercise.id)).all()
            self.assertEqual(len(exercises), 15)
            self.assertEqual(
                [exercise.slug for exercise in exercises],
                [
                    "ex1_bucle_off_by_one",
                    "ex2_assignacio_vs_comparacio",
                    "ex3_condicio_invertida",
                    "ex4_variable_no_inicialitzada",
                    "ex5_bucle_infinit",
                    "ex6_condicio_interval",
                    "ex7_producte_fins",
                    "ex8_afegir_bonus",
                    "ex9_intercanviar_valors",
                    "ex10_suma_llista",
                    "ex11_compta_ocurrencies",
                    "ex12_filtra_parells",
                    "ex13_cerca_lineal",
                    "ex14_maxim_llista",
                    "ex15_ordre_creixent",
                ],
            )
            attempts_created = seed_demo_data(db)
            self.assertGreater(attempts_created, 0)
            attempts_before = db.scalar(select(func.count(Attempt.id)))
            hints_before = db.scalar(select(func.count(HintUsage.id)))

            self.assertEqual(seed_demo_data(db), 0)
            self.assertEqual(db.scalar(select(func.count(Attempt.id))), attempts_before)
            self.assertEqual(db.scalar(select(func.count(HintUsage.id))), hints_before)

            teacher = db.scalar(select(User).where(User.role == "teacher"))
            self.assertEqual(
                db.scalar(select(func.count(Attempt.id)).where(Attempt.user_id == teacher.id)),
                0,
            )
            self.assertEqual(
                db.scalar(select(func.count(HintUsage.id)).where(HintUsage.user_id == teacher.id)),
                0,
            )

            exercise_one = db.scalar(select(Exercise).where(Exercise.slug == "ex1_bucle_off_by_one"))
            for username in ("student1", "student2", "student3"):
                student = db.scalar(select(User).where(User.username == username))
                failed_attempts = db.scalars(
                    select(Attempt).where(
                        Attempt.user_id == student.id,
                        Attempt.exercise_id == exercise_one.id,
                        Attempt.passed.is_(False),
                    )
                ).all()
                self.assertTrue(failed_attempts)
                self.assertTrue(all(attempt.error_type == "off_by_one" for attempt in failed_attempts))
                self.assertTrue(
                    all(
                        attempt.ai_summary.startswith(SIMULATED_SUMMARY_PREFIX)
                        and "El recompte" in attempt.ai_summary
                        for attempt in failed_attempts
                    )
                )

            exercise_five = db.scalar(select(Exercise).where(Exercise.slug == "ex5_bucle_infinit"))
            student_four = db.scalar(select(User).where(User.username == "student4"))
            student_four_attempts = db.scalars(
                select(Attempt).where(
                    Attempt.user_id == student_four.id,
                    Attempt.exercise_id == exercise_five.id,
                    Attempt.passed.is_(False),
                )
            ).all()
            student_four_hints = db.scalar(
                select(func.count(HintUsage.id)).where(
                    HintUsage.user_id == student_four.id,
                    HintUsage.exercise_id == exercise_five.id,
                )
            )
            self.assertEqual(len(student_four_attempts), 3)
            self.assertEqual(student_four_hints, 2)
            self.assertTrue(all(attempt.hints_used_at_time == 2 for attempt in student_four_attempts))

            student_five = db.scalar(select(User).where(User.username == "student5"))
            student_five_attempts = db.scalars(
                select(Attempt).where(Attempt.user_id == student_five.id)
            ).all()
            self.assertEqual(len(student_five_attempts), 9)
            self.assertTrue(all(attempt.passed for attempt in student_five_attempts))
            self.assertEqual(len({attempt.exercise_id for attempt in student_five_attempts}), 9)
            self.assertEqual(
                {
                    exercise.concept
                    for exercise in db.scalars(
                        select(Exercise).join(Attempt, Attempt.exercise_id == Exercise.id).where(
                            Attempt.user_id == student_five.id
                        )
                    ).all()
                },
                {"bucles", "condicionals", "variables"},
            )

            student_ids = set(
                db.scalars(select(User.id).where(User.role == "student")).all()
            )
            self.assertTrue(
                all(attempt.user_id in student_ids for attempt in db.scalars(select(Attempt)).all())
            )
            self.assertTrue(
                all(hint.user_id in student_ids for hint in db.scalars(select(HintUsage)).all())
            )

    def test_demo_passwords_are_opt_in_and_apply_to_all_seed_users(self) -> None:
        with self.session_factory() as db:
            seed_data(db)
            users = db.scalars(select(User)).all()
            old_hashes = {user.username: user.password_hash for user in users}

            seed_data(db)
            for user in users:
                self.assertEqual(user.password_hash, old_hashes[user.username])
                self.assertFalse(verify_password(DEMO_PASSWORD, user.password_hash))

            seed_data(db, demo_passwords=True)
            for username, _, _ in DEMO_USERS:
                user = db.scalar(select(User).where(User.username == username))
                self.assertTrue(verify_password(DEMO_PASSWORD, user.password_hash))

    def test_seed_cli_exposes_explicit_demo_password_option(self) -> None:
        from backend.seed import main

        output = io.StringIO()
        with contextlib.redirect_stdout(output), self.assertRaises(SystemExit) as raised:
            main(["--help"])

        self.assertEqual(raised.exception.code, 0)
        self.assertIn("--demo-passwords", output.getvalue())


if __name__ == "__main__":
    unittest.main()