
import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session as DBSession

from ..auth import require_student
from ..database import get_db
from ..models import Attempt, Exercise, HintUsage, User
from ..schemas import AttemptCreate, AttemptOut
from ..services.runner import run_code

router = APIRouter(prefix="/api/attempts", tags=["attempts"])


@router.post("", response_model=AttemptOut)
def create_attempt(
    body: AttemptCreate,
    user: User = Depends(require_student),
    db: DBSession = Depends(get_db),
):
    # 1. Comprovar que existeix l'exercici
    exercise = db.get(Exercise, body.exercise_id)

    if exercise is None:
        raise HTTPException(
            status_code=404,
            detail="Exercici no trobat",
        )

    # 2. Recuperar els tests privats de la base de dades
    try:
        tests = json.loads(exercise.tests_json)

    except (json.JSONDecodeError, TypeError):
        raise HTTPException(
            status_code=500,
            detail="Error en les dades de l'exercici",
        )

    # 3. Preparar les dades per al runner
    exercise_data = {
        "function_name": exercise.function_name,
        "tests": tests,
    }

    # 4. Executar i corregir el codi
    try:
        result = run_code(body.code, exercise_data)

    except ValueError:
        raise HTTPException(
            status_code=500,
            detail="Configuració de l'exercici invàlida",
        )

    # 5. Comptar les pistes utilitzades per l'alumne
    hints_used = db.scalar(
        select(func.count())
        .select_from(HintUsage)
        .where(
            HintUsage.user_id == user.id,
            HintUsage.exercise_id == exercise.id,
        )
    ) or 0

    # 6. Guardar l'intent a la base de dades
    attempt = Attempt(
        user_id=user.id,
        exercise_id=exercise.id,
        submitted_code=body.code,
        passed=result["passed"],
        tests_passed=result["tests_passed"],
        tests_total=result["tests_total"],
        error_type=result["error_type"],
        hints_used_at_time=hints_used,
    )

    try:
        db.add(attempt)
        db.commit()
        db.refresh(attempt)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="No s'ha pogut guardar l'intent",
        )

    # 7. Retornar només informació pública
    return AttemptOut(
        attempt_id=attempt.id,
        passed=attempt.passed,
        status=result["status"],
        tests_passed=attempt.tests_passed,
        tests_total=attempt.tests_total,
        error_type=attempt.error_type,
    )
