from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.auth import require_student
from backend.database import get_db
from backend.models import Attempt, Exercise, User
from backend.schemas import ExerciseDetail, ExerciseListItem

router = APIRouter(prefix="/api/exercises", tags=["exercises"])


@router.get("", response_model=List[ExerciseListItem])
def list_exercises(
    user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> List[ExerciseListItem]:
    exercises = db.scalars(select(Exercise).order_by(Exercise.id)).all()
    attempt_rows = db.execute(
        select(Attempt.exercise_id, Attempt.passed).where(Attempt.user_id == user.id)
    ).all()
    attempts_by_exercise: Dict[int, int] = {}
    completed_exercises = set()
    for exercise_id, passed in attempt_rows:
        attempts_by_exercise[exercise_id] = attempts_by_exercise.get(exercise_id, 0) + 1
        if passed:
            completed_exercises.add(exercise_id)

    response = []
    for exercise in exercises:
        attempts_count = attempts_by_exercise.get(exercise.id, 0)
        if exercise.id in completed_exercises:
            exercise_status = "completed"
        elif attempts_count:
            exercise_status = "in_progress"
        else:
            exercise_status = "pending"
        response.append(
            ExerciseListItem(
                id=exercise.id,
                title=exercise.title,
                concept=exercise.concept,
                status=exercise_status,
                attempts_count=attempts_count,
            )
        )
    return response


@router.get("/{exercise_id}", response_model=ExerciseDetail)
def get_exercise(
    exercise_id: int,
    user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> ExerciseDetail:
    exercise = db.get(Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found")
    return ExerciseDetail(
        id=exercise.id,
        title=exercise.title,
        description=exercise.description,
        concept=exercise.concept,
        buggy_code=exercise.buggy_code,
    )