<<<<<<< HEAD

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
=======
import json
import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.auth import require_student
from backend.database import SessionLocal, get_db
from backend.models import Attempt, Exercise, HintUsage, User
from backend.services.ai_service import classify_error
from backend.services.runner import function_name_from_code, run_tests

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/attempts", tags=["attempts"])


class AttemptRequest(BaseModel):
    exercise_id: int = Field(gt=0)
    code: str = Field(max_length=10000)


class AttemptResponse(BaseModel):
    passed: bool
    tests_passed: int
    tests_total: int
    message: str


@router.post("", response_model=AttemptResponse)
def create_attempt(
    payload: AttemptRequest,
    background_tasks: BackgroundTasks,
    user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> AttemptResponse:
    exercise = db.get(Exercise, payload.exercise_id)
    if exercise is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")

    try:
        tests = json.loads(exercise.tests_json)
        error_types = json.loads(exercise.error_types_json)
        function_name = function_name_from_code(exercise.buggy_code)
        if not isinstance(tests, list) or any(
            not isinstance(test, dict) or "args" not in test or "expected" not in test for test in tests
        ):
            raise ValueError("Invalid exercise tests")
        if not isinstance(error_types, list) or any(not isinstance(error_type, str) for error_type in error_types):
            raise ValueError("Invalid exercise error types")
        runner_result = run_tests(payload.code, function_name, tests)
    except (TypeError, ValueError, json.JSONDecodeError):
        logger.exception("Invalid test definition for exercise %s", exercise.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Exercise tests are unavailable",
        )

    hints_used = db.scalar(
        select(func.count(HintUsage.id)).where(
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
            HintUsage.user_id == user.id,
            HintUsage.exercise_id == exercise.id,
        )
    ) or 0
<<<<<<< HEAD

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
=======
    attempt = Attempt(
        user_id=user.id,
        exercise_id=exercise.id,
        submitted_code=payload.code,
        passed=runner_result["passed"],
        tests_passed=runner_result["tests_passed"],
        tests_total=runner_result["tests_total"],
        error_type=None,
        ai_summary=None,
        hints_used_at_time=hints_used,
    )
    db.add(attempt)
    db.commit()

    if not runner_result["passed"]:
        background_tasks.add_task(
            classify_attempt_in_background,
            attempt.id,
            exercise.description,
            exercise.buggy_code,
            payload.code,
            runner_result.get("failed_test_indices", []),
            error_types,
        )

    message = "Has superat tots els tests." if runner_result["passed"] else runner_result["error_message"]
    return AttemptResponse(
        passed=runner_result["passed"],
        tests_passed=runner_result["tests_passed"],
        tests_total=runner_result["tests_total"],
        message=message or "Continua revisant el codi i torna-ho a provar.",
    )


def classify_attempt_in_background(
    attempt_id: int,
    description: str,
    buggy_code: str,
    submitted_code: str,
    failed_test_indices: list[int],
    error_types: list[str],
) -> None:
    try:
        classification = classify_error(
            description,
            buggy_code,
            submitted_code,
            failed_test_indices,
            error_types,
        )
    except Exception as error:
        logger.warning("Error classification failed (%s)", type(error).__name__)
        classification = {"error_type": "unknown", "summary": None}

    try:
        with SessionLocal() as db:
            attempt = db.get(Attempt, attempt_id)
            if attempt is None:
                return
            attempt.error_type = classification["error_type"]
            attempt.ai_summary = classification["summary"]
            db.commit()
    except Exception as error:
        logger.warning("Could not save error classification (%s)", type(error).__name__)
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
