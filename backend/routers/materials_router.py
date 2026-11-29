"""Materials del professor (teoria o exemples). Tots els endpoints són NOMÉS per a professor.

Pas 13a: pujar, llistar, veure i esborrar. La generació amb IA és a drafts_router.py (pas 13b).
"""
from datetime import datetime
from pathlib import PureWindowsPath

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.orm import Session as DBSession

from backend.auth import require_teacher
from backend.database import get_db
from backend.models import ExerciseDraft, Generation, Material, User
from backend.services.material_service import MAX_UPLOAD_BYTES, MaterialError, extract_text

router = APIRouter(
    prefix="/api/materials",
    tags=["materials"],
    dependencies=[Depends(require_teacher)],   # aplica el rol professor a tot el router
)


class MaterialOut(BaseModel):
    id: int
    filename: str
    size_bytes: int
    characters: int            # longitud del text extret
    created_at: datetime


class MaterialDetail(MaterialOut):
    text: str                  # text extret complet (el que veurà la IA)


def _to_out(material: Material) -> MaterialOut:
    return MaterialOut(
        id=material.id,
        filename=material.filename,
        size_bytes=material.size_bytes,
        characters=len(material.text),
        created_at=material.created_at,
    )


def _own_material(db: DBSession, material_id: int, user: User) -> Material:
    """Un professor només pot veure i tocar els seus materials."""
    material = db.get(Material, material_id)
    if material is None or material.teacher_id != user.id:
        raise HTTPException(status_code=404, detail="Material no trobat")
    return material


@router.post("", response_model=MaterialOut, status_code=201)
def upload_material(
    file: UploadFile = File(...),
    user: User = Depends(require_teacher),
    db: DBSession = Depends(get_db),
):
    """Puja un fitxer (.txt, .md, .py o .pdf, màxim 2 MB) i en desa el text extret."""
    # Només el nom, sense ruta (el navegador pot enviar una ruta a Windows)
    filename = PureWindowsPath(file.filename or "").name
    if not filename:
        raise HTTPException(status_code=400, detail="Falta el nom del fitxer")

    data = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="El fitxer supera el màxim de 2 MB")

    try:
        text = extract_text(filename, data)
    except MaterialError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)

    material = Material(teacher_id=user.id, filename=filename[:255], size_bytes=len(data), text=text)
    db.add(material)
    db.commit()
    db.refresh(material)
    return _to_out(material)


@router.get("", response_model=list[MaterialOut])
def list_materials(user: User = Depends(require_teacher), db: DBSession = Depends(get_db)):
    """Materials del professor, del més recent al més antic."""
    materials = db.scalars(
        select(Material).where(Material.teacher_id == user.id).order_by(Material.id.desc())
    )
    return [_to_out(m) for m in materials]


@router.get("/{material_id}", response_model=MaterialDetail)
def get_material(material_id: int, user: User = Depends(require_teacher),
                 db: DBSession = Depends(get_db)):
    material = _own_material(db, material_id, user)
    return MaterialDetail(**_to_out(material).model_dump(), text=material.text)


@router.delete("/{material_id}", status_code=204)
def delete_material(material_id: int, user: User = Depends(require_teacher),
                    db: DBSession = Depends(get_db)):
    material = _own_material(db, material_id, user)
    # Esborrem primer els esborranys i generacions del material (els exercicis ja publicats es queden)
    db.execute(delete(ExerciseDraft).where(ExerciseDraft.material_id == material.id))
    db.execute(delete(Generation).where(Generation.material_id == material.id))
    db.delete(material)
    db.commit()
    return Response(status_code=204)
