import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.auth import require_student
from backend.database import get_db
from backend.models import Attempt, Exercise, HintUsage, User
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
    user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> AttemptResponse:
    exercise = db.get(Exercise, payload.exercise_id)
    if exercise is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")

    try:
        tests = json.loads(exercise.tests_json)
        function_name = function_name_from_code(exercise.buggy_code)
        if not isinstance(tests, list) or any(
            not isinstance(test, dict) or "args" not in test or "expected" not in test for test in tests
        ):
            raise ValueError("Invalid exercise tests")
        runner_result = run_tests(payload.code, function_name, tests)
    except (TypeError, ValueError, json.JSONDecodeError):
        logger.exception("Invalid test definition for exercise %s", exercise.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Exercise tests are unavailable",
        )

    hints_used = db.scalar(
        select(func.count(HintUsage.id)).where(
            HintUsage.user_id == user.id,
            HintUsage.exercise_id == exercise.id,
        )
    ) or 0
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

    message = "Has superat tots els tests." if runner_result["passed"] else runner_result["error_message"]
    return AttemptResponse(
        passed=runner_result["passed"],
        tests_passed=runner_result["tests_passed"],
        tests_total=runner_result["tests_total"],
        message=message or "Continua revisant el codi i torna-ho a provar.",
    )