import json

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.auth import require_student
from backend.database import get_db
from backend.models import Attempt, Exercise, HintUsage, User

router = APIRouter(prefix="/api/hints", tags=["hints"])


class HintRequest(BaseModel):
    exercise_id: int = Field(gt=0)


class HintResponse(BaseModel):
    level: int
    hint: str
    hints_remaining: int


@router.post("", response_model=HintResponse)
def request_hint(
    payload: HintRequest,
    user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> HintResponse:
    exercise = db.get(Exercise, payload.exercise_id)
    if exercise is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")

    attempts_count = db.scalar(
        select(func.count(Attempt.id)).where(
            Attempt.user_id == user.id,
            Attempt.exercise_id == exercise.id,
        )
    ) or 0
    if not attempts_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Prova-ho primer i torna a demanar una pista.",
        )

    try:
        hints = json.loads(exercise.hints_json)
        if not isinstance(hints, dict):
            raise ValueError("Invalid exercise hints")
        used_count = db.scalar(
            select(func.count(HintUsage.id)).where(
                HintUsage.user_id == user.id,
                HintUsage.exercise_id == exercise.id,
            )
        ) or 0
        level = min(used_count + 1, 3)
        hint = hints[str(level)]
        if not isinstance(hint, str):
            raise ValueError("Invalid exercise hint")
    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Exercise hints are unavailable",
        )

    if used_count < 3:
        db.add(HintUsage(user_id=user.id, exercise_id=exercise.id, level=level))
        db.commit()

    return HintResponse(
        level=level,
        hint=hint,
        hints_remaining=max(0, 3 - level) if used_count < 3 else 0,
    )