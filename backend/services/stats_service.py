from typing import Any, Dict, List

from sqlalchemy import case, distinct, func, select
from sqlalchemy.orm import Session

from backend.models import Attempt, Exercise, HintUsage, User


def get_overview(db: Session) -> Dict[str, Any]:
    students_total = db.scalar(select(func.count(User.id)).where(User.role == "student")) or 0
    exercises = db.execute(
        select(Exercise.id, Exercise.title, Exercise.concept).order_by(Exercise.id)
    ).all()
    attempt_rows = db.execute(
        select(
            Attempt.exercise_id,
            func.count(Attempt.id).label("attempts"),
            func.count(distinct(case((Attempt.passed.is_(True), Attempt.user_id)))).label("students_done"),
        )
        .join(User, User.id == Attempt.user_id)
        .where(User.role == "student")
        .group_by(Attempt.exercise_id)
    ).all()
    attempts_by_exercise = {row.exercise_id: row for row in attempt_rows}

    hint_rows = db.execute(
        select(HintUsage.exercise_id, func.count(HintUsage.id).label("hints"))
        .join(User, User.id == HintUsage.user_id)
        .where(User.role == "student")
        .group_by(HintUsage.exercise_id)
    ).all()
    hints_by_exercise = {row.exercise_id: row.hints for row in hint_rows}

    overview: List[Dict[str, Any]] = []
    for exercise_id, title, concept in exercises:
        attempt_row = attempts_by_exercise.get(exercise_id)
        attempts = attempt_row.attempts if attempt_row is not None else 0
        students_done = attempt_row.students_done if attempt_row is not None else 0
        success_rate = round(students_done / students_total, 2) if students_total else 0
        overview.append(
            {
                "exercise_id": exercise_id,
                "title": title,
                "concept": concept,
                "students_total": students_total,
                "students_done": students_done,
                "success_rate": success_rate,
                "avg_attempts": round(attempts / students_total, 2) if students_total else 0,
                "avg_hints": round(hints_by_exercise.get(exercise_id, 0) / students_total, 2)
                if students_total
                else 0,
            }
        )

    concepts: Dict[str, Dict[str, int]] = {}
    for exercise in overview:
        concept_stats = concepts.setdefault(
            exercise["concept"], {"exercises_total": 0, "students_done": 0}
        )
        concept_stats["exercises_total"] += 1
        concept_stats["students_done"] += exercise["students_done"]

    by_concept = [
        {
            "concept": concept,
            "exercises_total": concept_stats["exercises_total"],
            "success_rate": round(
                concept_stats["students_done"]
                / (students_total * concept_stats["exercises_total"]),
                2,
            )
            if students_total
            else 0,
            "students_done": concept_stats["students_done"],
        }
        for concept, concept_stats in sorted(concepts.items())
    ]

    attempted_exercises = [
        exercise for exercise in overview if attempts_by_exercise.get(exercise["exercise_id"]) is not None
    ]
    hardest = min(attempted_exercises, key=lambda exercise: (exercise["success_rate"], exercise["exercise_id"]), default=None)
    return {
        "exercises": overview,
        "by_concept": by_concept,
        "hardest_exercise_id": hardest["exercise_id"] if hardest is not None else None,
    }


def get_students(db: Session) -> List[Dict[str, Any]]:
    students = db.execute(
        select(User.id, User.full_name).where(User.role == "student").order_by(User.id)
    ).all()
    exercise_ids = db.scalars(select(Exercise.id).order_by(Exercise.id)).all()
    attempt_rows = db.execute(
        select(
            Attempt.user_id,
            Attempt.exercise_id,
            func.count(Attempt.id).label("attempts"),
            func.sum(case((Attempt.passed.is_(False), 1), else_=0)).label("failed_attempts"),
            func.max(case((Attempt.passed.is_(True), 1), else_=0)).label("has_passed"),
        )
        .join(User, User.id == Attempt.user_id)
        .where(User.role == "student")
        .group_by(Attempt.user_id, Attempt.exercise_id)
    ).all()
    attempts_by_student_exercise = {
        (row.user_id, row.exercise_id): row for row in attempt_rows
    }

    ranked_failed_attempts = (
        select(
            Attempt.user_id.label("user_id"),
            Attempt.exercise_id.label("exercise_id"),
            Attempt.error_type.label("error_type"),
            func.row_number()
            .over(
                partition_by=(Attempt.user_id, Attempt.exercise_id),
                order_by=(Attempt.created_at.desc(), Attempt.id.desc()),
            )
            .label("position"),
        )
        .join(User, User.id == Attempt.user_id)
        .where(User.role == "student", Attempt.passed.is_(False))
        .subquery()
    )
    last_error_rows = db.execute(
        select(
            ranked_failed_attempts.c.user_id,
            ranked_failed_attempts.c.exercise_id,
            ranked_failed_attempts.c.error_type,
        ).where(ranked_failed_attempts.c.position == 1)
    ).all()
    last_errors = {(row.user_id, row.exercise_id): row.error_type for row in last_error_rows}

    hint_rows = db.execute(
        select(HintUsage.user_id, HintUsage.exercise_id, func.count(HintUsage.id).label("hints_used"))
        .join(User, User.id == HintUsage.user_id)
        .where(User.role == "student")
        .group_by(HintUsage.user_id, HintUsage.exercise_id)
    ).all()
    hints_by_student_exercise = {
        (row.user_id, row.exercise_id): row.hints_used for row in hint_rows
    }

    result: List[Dict[str, Any]] = []
    for exercise_id in exercise_ids:
        for student_id, full_name in students:
            key = (student_id, exercise_id)
            attempt_row = attempts_by_student_exercise.get(key)
            attempts = attempt_row.attempts if attempt_row is not None else 0
            hints_used = hints_by_student_exercise.get(key, 0)
            if attempt_row is not None and attempt_row.has_passed:
                student_status = "done"
            elif attempt_row is not None and attempt_row.failed_attempts >= 3 and hints_used >= 2:
                student_status = "stuck"
            elif attempts:
                student_status = "in_progress"
            else:
                student_status = "pending"
            result.append(
                {
                    "student_id": student_id,
                    "full_name": full_name,
                    "exercise_id": exercise_id,
                    "status": student_status,
                    "attempts": attempts,
                    "hints_used": hints_used,
                    "last_error_type": last_errors.get(key),
                }
            )
    return result


def get_errors(db: Session) -> List[Dict[str, Any]]:
    rows = db.execute(
        select(Attempt.exercise_id, Attempt.error_type, func.count(Attempt.id).label("count"))
        .join(User, User.id == Attempt.user_id)
        .where(User.role == "student", Attempt.passed.is_(False), Attempt.error_type.is_not(None))
        .group_by(Attempt.exercise_id, Attempt.error_type)
        .order_by(Attempt.exercise_id, Attempt.error_type)
    ).all()
    counts_by_exercise: Dict[int, Dict[str, int]] = {}
    for exercise_id, error_type, count in rows:
        counts_by_exercise.setdefault(exercise_id, {})[error_type] = count
    return [
        {"exercise_id": exercise_id, "counts": counts_by_exercise[exercise_id]}
        for exercise_id in sorted(counts_by_exercise)
    ]


def get_alerts(db: Session) -> List[Dict[str, Any]]:
    students_total = db.scalar(select(func.count(User.id)).where(User.role == "student")) or 0
    if not students_total:
        return []

    rows = db.execute(
        select(
            Attempt.exercise_id,
            Attempt.error_type,
            func.count(distinct(Attempt.user_id)).label("students_affected"),
        )
        .join(User, User.id == Attempt.user_id)
        .where(
            User.role == "student",
            Attempt.passed.is_(False),
            Attempt.error_type.is_not(None),
            Attempt.error_type.not_in(("unknown", "other")),
        )
        .group_by(Attempt.exercise_id, Attempt.error_type)
        .order_by(Attempt.exercise_id, Attempt.error_type)
    ).all()
    return [
        {
            "exercise_id": row.exercise_id,
            "error_type": row.error_type,
            "students_affected": row.students_affected,
            "students_total": students_total,
        }
        for row in rows
        if row.students_affected >= 2 or row.students_affected * 100 >= students_total * 40
    ]


def get_segments(db: Session) -> List[Dict[str, Any]]:
    students = db.execute(
        select(User.id, User.full_name).where(User.role == "student").order_by(User.id)
    ).all()
    exercises_by_student: Dict[int, List[Dict[str, Any]]] = {student_id: [] for student_id, _ in students}
    for row in get_students(db):
        exercises_by_student.setdefault(row["student_id"], []).append(row)

    segments: List[Dict[str, Any]] = []
    for student_id, full_name in students:
        exercises = exercises_by_student[student_id]
        done = [exercise for exercise in exercises if exercise["status"] == "done"]
        stuck = [exercise for exercise in exercises if exercise["status"] == "stuck"]
        in_progress = sum(exercise["status"] == "in_progress" for exercise in exercises)
        average_attempts = (
            sum(exercise["attempts"] for exercise in done) / len(done) if done else 0
        )
        average_hints = (
            sum(exercise["hints_used"] for exercise in done) / len(done) if done else 0
        )

        if stuck:
            segment = "support"
            count = len(stuck)
            reasons = [
                "{} exercici encallat".format(count)
                if count == 1
                else "{} exercicis encallats".format(count)
            ]
        elif len(done) >= 3 and average_attempts <= 1.5 and average_hints <= 1:
            segment = "challenge"

            def format_average(value: float) -> str:
                return "{:.1f}".format(value).rstrip("0").rstrip(".").replace(".", ",")

            attempts_reason = (
                "Mitjana d'1 intent"
                if average_attempts == 1
                else "Mitjana de {} intents".format(format_average(average_attempts))
            )
            reasons = [
                "{} exercicis fets".format(len(done)),
                attempts_reason,
                "Mitjana de {} pistes".format(format_average(average_hints)),
            ]
        else:
            segment = "progress"
            reasons = ["{} de {} exercicis fets".format(len(done), len(exercises))]
            if in_progress:
                reasons.append("{} en curs".format(in_progress))

        segments.append(
            {
                "student_id": student_id,
                "full_name": full_name,
                "segment": segment,
                "reasons": reasons,
                "exercises_done": len(done),
                "exercises_stuck": len(stuck),
            }
        )
    return segments


def build_rule_based_insight(stats: Dict[str, Any]) -> Dict[str, Any]:
    stats = stats if isinstance(stats, dict) else {}
    alerts = stats.get("alerts")
    alerts = alerts if isinstance(alerts, list) else []
    overview = stats.get("overview")
    overview = overview if isinstance(overview, dict) else {}
    exercises = overview.get("exercises")
    exercises = exercises if isinstance(exercises, list) else []
    exercise_by_id = {
        str(exercise.get("exercise_id")): exercise
        for exercise in exercises
        if isinstance(exercise, dict)
    }

    if alerts:
        alert = max(
            alerts,
            key=lambda item: (
                item.get("students_affected", 0) / item.get("students_total", 1)
                if isinstance(item, dict) and item.get("students_total", 0)
                else 0,
                item.get("students_affected", 0) if isinstance(item, dict) else 0,
            ),
        )
        if isinstance(alert, dict):
            exercise_id = alert.get("exercise_id")
            exercise = exercise_by_id.get(str(exercise_id), {})
            title = exercise.get("title") or "Exercici {}".format(exercise_id)
            error_type = alert.get("error_type") or "error"
            affected = int(alert.get("students_affected", 0))
            total = int(alert.get("students_total", 0))
            student_word = "alumne" if total == 1 else "alumnes"
            verb = "falla" if affected == 1 else "fallen"
            insight = "{} de {} {} {} {} a {}".format(
                affected, total, student_word, verb, error_type, title
            )
            suggestion = {
                "off_by_one": "Reexplicar què inclou range()",
                "assignacio_vs_comparacio": "Repassar la diferència entre assignar i comparar",
                "condicio_invertida": "Revisar com s'avaluen les condicions",
                "variable_no_inicialitzada": "Repassar quan cal inicialitzar les variables",
                "bucle_infinit": "Revisar com actualitzar l'estat per acabar un bucle",
            }.get(error_type, "Revisar el concepte de l'exercici amb la classe")
            return {
                "insight": insight,
                "suggestion": suggestion,
                "suggested_activity": (
                    "Activitat de 2 minuts: demana a la classe que expliqui què ha observat "
                    "en aquest exercici."
                ),
                "evidence": [
                    {
                        "exercise_id": exercise_id,
                        "exercise_title": title,
                        "error_type": error_type,
                        "students_affected": affected,
                        "students_total": total,
                    }
                ],
            }

    hardest_id = overview.get("hardest_exercise_id")
    hardest = exercise_by_id.get(str(hardest_id))
    if hardest is not None:
        title = hardest.get("title") or "Exercici {}".format(hardest_id)
        success_rate = hardest.get("success_rate", 0)
        try:
            success_percent = round(float(success_rate) * 100)
        except (TypeError, ValueError):
            success_percent = 0
        suggestion = {
            "condicionals": "Revisar com s'avaluen les condicions",
            "bucles": "Repassar els límits i l'actualització dels bucles",
            "variables": "Revisar la inicialització i el canvi de valor de les variables",
            "llistes": "Practicar la lectura i el recorregut d'una llista",
            "algoritmes": "Descompondre el problema en passos petits",
        }.get(hardest.get("concept"), "Revisar el concepte de l'exercici amb la classe")
        return {
            "insight": "L'exercici més difícil és {} ({}% d'èxit)".format(title, success_percent),
            "suggestion": suggestion,
            "suggested_activity": (
                "Activitat de 2 minuts: demana a la classe que expliqui què ha observat "
                "en aquest exercici."
            ),
            "evidence": [{"exercise_id": hardest_id, "exercise_title": title}],
        }

    return {
        "insight": "Encara no hi ha prou dades de classe per detectar un patró.",
        "suggestion": "Espera que hi hagi més intents per trobar un patró comú.",
        "suggested_activity": (
            "Activitat de 2 minuts: demana a la classe què li agradaria repassar."
        ),
        "evidence": [],
    }