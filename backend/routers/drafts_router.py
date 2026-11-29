"""Generació d'exercicis amb IA i esborranys (pas 13b). NOMÉS per a professor.

Flux: POST .../generate (202) -> consultar GET /api/generations/{id} fins que `status` sigui
'done' o 'failed' -> GET /api/drafts per revisar -> PATCH (editar) -> POST .../publish o DELETE.
Un esborrany NO és visible per als alumnes fins que el professor el publica (pas 13c).
"""
import json
from datetime import datetime
from typing import Any, Literal, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

from backend.auth import require_teacher
from backend.config import OPENAI_API_KEY
from backend.database import get_db
from backend.models import Exercise, ExerciseDraft, Generation, Material, User
from backend.routers.materials_router import _own_material
from backend.services.exercise_generator import check_edited_draft, slugify, validate_draft
from backend.services.generation_service import expire_if_stale, is_stale, run_generation

router = APIRouter(tags=["drafts"], dependencies=[Depends(require_teacher)])


class GenerateIn(BaseModel):
    num_exercises: int = Field(3, ge=1, le=5)
    concept: Optional[str] = Field(None, max_length=50)
    difficulty: Literal["easy", "medium", "hard"] = "medium"


class GenerationOut(BaseModel):
    id: int
    material_id: int
    status: str                # 'running' | 'done' | 'failed'
    requested: int
    valid_count: int           # esborranys que han superat la validació
    report: Optional[str]      # explicació (p. ex. per què s'han descartat alguns)
    created_at: datetime
    finished_at: Optional[datetime]


class DraftTest(BaseModel):
    args: list[Any]
    expected: Any


class DraftOut(BaseModel):
    id: int
    generation_id: int
    material_id: int
    title: str
    description: str
    concept: str
    buggy_code: str
    solution_code: str         # NOMÉS visible per al professor
    tests: list[DraftTest]
    hints: dict[str, str]
    error_types: list[str]
    status: str                # 'draft' | 'published'
    published_exercise_id: Optional[int]   # id de l'exercici creat en publicar
    created_at: datetime


class DraftUpdate(BaseModel):
    """Tots els camps són opcionals: només s'envia el que es vol canviar."""
    title: Optional[str] = None
    description: Optional[str] = None
    concept: Optional[str] = None
    buggy_code: Optional[str] = None
    solution_code: Optional[str] = None
    tests: Optional[list[DraftTest]] = None
    hints: Optional[dict[str, str]] = None
    error_types: Optional[list[str]] = None


class PublishOut(BaseModel):
    exercise_id: int
    slug: str


def _generation_out(g: Generation) -> GenerationOut:
    return GenerationOut(
        id=g.id, material_id=g.material_id, status=g.status, requested=g.requested,
        valid_count=g.valid_count, report=g.report, created_at=g.created_at, finished_at=g.finished_at,
    )


def _draft_out(d: ExerciseDraft) -> DraftOut:
    return DraftOut(
        id=d.id, generation_id=d.generation_id, material_id=d.material_id, title=d.title,
        description=d.description, concept=d.concept, buggy_code=d.buggy_code,
        solution_code=d.solution_code, tests=json.loads(d.tests_json), hints=json.loads(d.hints_json),
        error_types=json.loads(d.error_types_json), status=d.status,
        published_exercise_id=d.published_exercise_id, created_at=d.created_at,
    )


@router.post("/api/materials/{material_id}/generate", response_model=GenerationOut, status_code=202)
def generate_exercises(
    material_id: int,
    body: GenerateIn,
    background_tasks: BackgroundTasks,
    user: User = Depends(require_teacher),
    db: DBSession = Depends(get_db),
):
    """Demana a la IA esborranys d'exercicis a partir del material. Es fa en segon pla."""
    material = _own_material(db, material_id, user)
    if not OPENAI_API_KEY:
        raise HTTPException(status_code=503, detail="La IA no està configurada (falta OPENAI_API_KEY).")

    running = db.scalars(
        select(Generation).where(Generation.material_id == material.id, Generation.status == "running")
    ).all()
    for generation in running:
        expire_if_stale(db, generation)
    if any(g.status == "running" for g in running):
        raise HTTPException(status_code=409, detail="Ja hi ha una generació en curs per a aquest material")

    generation = Generation(material_id=material.id, status="running", requested=body.num_exercises)
    db.add(generation)
    db.commit()
    db.refresh(generation)
    background_tasks.add_task(run_generation, generation.id, body.num_exercises, body.concept, body.difficulty)
    return _generation_out(generation)


@router.get("/api/generations/{generation_id}", response_model=GenerationOut)
def get_generation(generation_id: int, user: User = Depends(require_teacher),
                   db: DBSession = Depends(get_db)):
    generation = db.get(Generation, generation_id)
    if generation is None:
        raise HTTPException(status_code=404, detail="Generació no trobada")
    _own_material(db, generation.material_id, user)   # 404 si no és d'aquest professor
    expire_if_stale(db, generation)
    return _generation_out(generation)


@router.get("/api/drafts", response_model=list[DraftOut])
def list_drafts(
    material_id: Optional[int] = None,
    generation_id: Optional[int] = None,
    user: User = Depends(require_teacher),
    db: DBSession = Depends(get_db),
):
    """Esborranys dels materials del professor (opcionalment filtrats), del més recent al més antic."""
    query = (
        select(ExerciseDraft)
        .join(Material, Material.id == ExerciseDraft.material_id)
        .where(Material.teacher_id == user.id, ExerciseDraft.status != "discarded")
        .order_by(ExerciseDraft.id.desc())
    )
    if material_id is not None:
        query = query.where(ExerciseDraft.material_id == material_id)
    if generation_id is not None:
        query = query.where(ExerciseDraft.generation_id == generation_id)
    return [_draft_out(d) for d in db.scalars(query)]


@router.get("/api/drafts/{draft_id}", response_model=DraftOut)
def get_draft(draft_id: int, user: User = Depends(require_teacher), db: DBSession = Depends(get_db)):
    draft = db.get(ExerciseDraft, draft_id)
    if draft is None or draft.status == "discarded":
        raise HTTPException(status_code=404, detail="Esborrany no trobat")
    _own_material(db, draft.material_id, user)
    return _draft_out(draft)


# ---------- Pas 13c: editar, publicar i descartar ----------
def _own_draft(db: DBSession, draft_id: int, user: User, editable: bool = False) -> ExerciseDraft:
    draft = db.get(ExerciseDraft, draft_id)
    if draft is None or draft.status == "discarded":
        raise HTTPException(status_code=404, detail="Esborrany no trobat")
    _own_material(db, draft.material_id, user)          # 404 si no és d'aquest professor
    if editable and draft.status == "published":
        raise HTTPException(status_code=409, detail="Aquest esborrany ja s'ha publicat")
    return draft


def _draft_dict(d: ExerciseDraft) -> dict:
    """L'esborrany en el format que entenen check_edited_draft i validate_draft."""
    return {
        "title": d.title, "description": d.description, "concept": d.concept,
        "buggy_code": d.buggy_code, "solution_code": d.solution_code,
        "tests": json.loads(d.tests_json), "hints": json.loads(d.hints_json),
        "error_types": json.loads(d.error_types_json),
    }


def _unique_slug(db: DBSession, title: str) -> str:
    base = "ia_" + slugify(title)
    slug, number = base, 2
    while db.scalar(select(Exercise.id).where(Exercise.slug == slug)) is not None:
        slug, number = f"{base}_{number}", number + 1
    return slug


@router.patch("/api/drafts/{draft_id}", response_model=DraftOut)
def update_draft(draft_id: int, body: DraftUpdate, user: User = Depends(require_teacher),
                 db: DBSession = Depends(get_db)):
    """Edita un esborrany. Es torna a validar executant-lo: si no és vàlid, no es desa res (422)."""
    draft = _own_draft(db, draft_id, user, editable=True)
    data = _draft_dict(draft)
    data.update(body.model_dump(exclude_unset=True))
    try:
        clean = check_edited_draft(data)
        validate_draft(clean)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=f"L'esborrany no és vàlid: {error}")

    draft.title, draft.description, draft.concept = clean["title"], clean["description"], clean["concept"]
    draft.buggy_code, draft.solution_code = clean["buggy_code"], clean["solution_code"]
    draft.tests_json = json.dumps(clean["tests"], ensure_ascii=False)
    draft.hints_json = json.dumps(clean["hints"], ensure_ascii=False)
    draft.error_types_json = json.dumps(clean["error_types"], ensure_ascii=False)
    db.commit()
    db.refresh(draft)
    return _draft_out(draft)


@router.post("/api/drafts/{draft_id}/publish", response_model=PublishOut, status_code=201)
def publish_draft(draft_id: int, user: User = Depends(require_teacher), db: DBSession = Depends(get_db)):
    """Converteix l'esborrany en un exercici REAL, visible per a tots els alumnes.
    Es valida un cop més abans de publicar. La solució NO es copia a l'exercici."""
    draft = _own_draft(db, draft_id, user, editable=True)
    try:
        validate_draft(_draft_dict(draft))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=f"L'esborrany no és vàlid: {error}")

    exercise = Exercise(
        slug=_unique_slug(db, draft.title),
        title=draft.title,
        description=draft.description,
        concept=draft.concept,
        buggy_code=draft.buggy_code,
        tests_json=draft.tests_json,
        hints_json=draft.hints_json,
        error_types_json=draft.error_types_json,
    )
    db.add(exercise)
    db.flush()                                   # perquè exercise.id ja existeixi
    draft.status = "published"
    draft.published_exercise_id = exercise.id
    db.commit()
    return PublishOut(exercise_id=exercise.id, slug=exercise.slug)


@router.delete("/api/drafts/{draft_id}", status_code=204)
def discard_draft(draft_id: int, user: User = Depends(require_teacher), db: DBSession = Depends(get_db)):
    """Descarta un esborrany (deixa de sortir a la llista). Un de ja publicat no es pot descartar."""
    draft = _own_draft(db, draft_id, user, editable=True)
    draft.status = "discarded"
    db.commit()
    return Response(status_code=204)
