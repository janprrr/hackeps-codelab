<<<<<<< HEAD
"""GET /api/exercises i GET /api/exercises/{id} — només per a alumnes."""
import json

from fastapi import Path
from sqlalchemy.exc import IntegrityError
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session as DBSession

from ..auth import require_student
from ..database import get_db
from ..models import Attempt, Exercise, HintUsage, User
from ..schemas import ExerciseDetail, ExerciseListItem, HintOut
=======
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.auth import require_student
from backend.database import get_db
from backend.models import Attempt, Exercise, User
from backend.schemas import ExerciseDetail, ExerciseListItem
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a

router = APIRouter(prefix="/api/exercises", tags=["exercises"])


<<<<<<< HEAD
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

@router.get("/{exercise_id}/hints/{level}", response_model=HintOut)
def get_hint(
    exercise_id: int,
    level: int = Path(ge=1, le=3),
    user: User = Depends(require_student),
    db: DBSession = Depends(get_db),
):
    """Retorna una pista progressiva i registra que l'alumne l'ha utilitzada."""

    # 1. Comprovar que existeix l'exercici
    exercise = db.get(Exercise, exercise_id)

    if exercise is None:
        raise HTTPException(
            status_code=404,
            detail="Exercici no trobat",
        )

    # 2. Comprovar si ja s'ha demanat aquesta pista
    existent = db.scalar(
        select(HintUsage).where(
            HintUsage.user_id == user.id,
            HintUsage.exercise_id == exercise_id,
            HintUsage.level == level,
        )
    )

    if existent is not None:
        raise HTTPException(
            status_code=409,
            detail="Aquesta pista ja ha estat utilitzada",
        )

    # 3. Comprovar que s'han demanat les pistes anteriors
    if level > 1:
        anterior = db.scalar(
            select(HintUsage).where(
                HintUsage.user_id == user.id,
                HintUsage.exercise_id == exercise_id,
                HintUsage.level == level - 1,
            )
        )

        if anterior is None:
            raise HTTPException(
                status_code=403,
                detail="Primer has de demanar les pistes anteriors",
            )

    # 4. Llegir les pistes privades
    try:
        hints = json.loads(exercise.hints_json)
        hint_text = hints.get(str(level))

    except (json.JSONDecodeError, AttributeError, TypeError):
        raise HTTPException(
            status_code=500,
            detail="Error en les dades de les pistes",
        )

    if not isinstance(hint_text, str) or not hint_text.strip():
        raise HTTPException(
            status_code=500,
            detail="Pista no disponible",
        )

    # 5. Registrar la utilització de la pista
    usage = HintUsage(
        user_id=user.id,
        exercise_id=exercise_id,
        level=level,
    )

    try:
        db.add(usage)
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Aquesta pista ja ha estat utilitzada",
        )

    # 6. Retornar només la pista sol·licitada
    return HintOut(
        exercise_id=exercise_id,
        level=level,
        hint=hint_text,
    )
=======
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
            exercise_status = "done"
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
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
