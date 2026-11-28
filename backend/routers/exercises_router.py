"""GET /api/exercises i GET /api/exercises/{id} — només per a alumnes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session as DBSession

from ..auth import require_student
from ..database import get_db
from ..models import Attempt, Exercise, HintUsage, User
from ..schemas import ExerciseDetail, ExerciseListItem

router = APIRouter(prefix="/api/exercises", tags=["exercises"])


@router.get("", response_model=list[ExerciseListItem])
def list_exercises(user: User = Depends(require_student), db: DBSession = Depends(get_db)):
    """Llista dels exercicis amb l'estat de l'alumne que fa la petició."""
    # Intents i intents aprovats de l'alumne, agrupats per exercici
    intents = {
        r.exercise_id: (r.total, r.aprovats)
        for r in db.execute(
            select(
                Attempt.exercise_id,
                func.count().label("total"),
                func.sum(case((Attempt.passed.is_(True), 1), else_=0)).label("aprovats"),
            )
            .where(Attempt.user_id == user.id)
            .group_by(Attempt.exercise_id)
        )
    }
    # Pistes demanades per l'alumne, per exercici
    pistes = dict(
        db.execute(
            select(HintUsage.exercise_id, func.count())
            .where(HintUsage.user_id == user.id)
            .group_by(HintUsage.exercise_id)
        ).all()
    )

    llista = []
    for ex in db.scalars(select(Exercise).order_by(Exercise.id)):
        total, aprovats = intents.get(ex.id, (0, 0))
        if aprovats:
            estat = "done"
        elif total:
            estat = "in_progress"
        else:
            estat = "pending"
        llista.append(ExerciseListItem(
            id=ex.id, slug=ex.slug, title=ex.title, concept=ex.concept,
            status=estat, attempts=total, hints_used=pistes.get(ex.id, 0),
        ))
    return llista


@router.get("/{exercise_id}", response_model=ExerciseDetail)
def get_exercise(exercise_id: int, user: User = Depends(require_student),
                 db: DBSession = Depends(get_db)):
    """Enunciat + codi amb error. El response_model filtra tests, pistes i solució."""
    ex = db.get(Exercise, exercise_id)
    if ex is None:
        raise HTTPException(status_code=404, detail="Exercici no trobat")
    return ex
