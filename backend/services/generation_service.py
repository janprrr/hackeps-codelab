"""Tasca en segon pla que genera esborranys d'exercicis i els desa a la BD (pas 13b)."""
import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

from backend.database import SessionLocal
from backend.models import ExerciseDraft, Generation, Material
from backend.services.exercise_generator import GenerationError, generate_drafts

logger = logging.getLogger(__name__)

STALE_AFTER = timedelta(minutes=5)   # una generació "en curs" més antiga es considera morta


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def is_stale(generation: Generation) -> bool:
    created = generation.created_at
    if created.tzinfo is not None:
        created = created.astimezone(timezone.utc).replace(tzinfo=None)
    return generation.status == "running" and _now() - created > STALE_AFTER


def expire_if_stale(db, generation: Generation) -> None:
    """Si el servidor es va reiniciar a mitja generació, no deixem la tasca "en curs" per sempre."""
    if is_stale(generation):
        generation.status = "failed"
        generation.report = "La generació ha trigat massa i s'ha cancel·lat."
        generation.finished_at = _now()
        db.commit()


def _finish(db, generation: Generation, status: str, report: str) -> None:
    generation.status = status
    generation.report = report
    generation.finished_at = _now()
    db.commit()


def run_generation(generation_id: int, count: int, concept: Optional[str], difficulty: str) -> None:
    """S'executa en segon pla amb una sessió pròpia (la de la petició ja s'ha tancat)."""
    db = SessionLocal()
    try:
        generation = db.get(Generation, generation_id)
        if generation is None:
            return
        material = db.get(Material, generation.material_id)
        if material is None:
            _finish(db, generation, "failed", "El material ja no existeix.")
            return
        try:
            drafts, report = generate_drafts(material.text, count, concept, difficulty)
        except GenerationError as error:
            _finish(db, generation, "failed", error.message)
            return
        except Exception:
            logger.exception("Error inesperat generant exercicis")
            _finish(db, generation, "failed", "Error inesperat generant els exercicis.")
            return

        for draft in drafts:
            db.add(ExerciseDraft(
                generation_id=generation.id,
                material_id=material.id,
                title=draft["title"],
                description=draft["description"],
                concept=draft["concept"],
                buggy_code=draft["buggy_code"],
                solution_code=draft["solution_code"],
                tests_json=json.dumps(draft["tests"], ensure_ascii=False),
                hints_json=json.dumps(draft["hints"], ensure_ascii=False),
                error_types_json=json.dumps(draft["error_types"], ensure_ascii=False),
            ))
        generation.valid_count = len(drafts)
        _finish(db, generation, "done", report)
    except Exception:
        logger.exception("Error desant la generació")
        db.rollback()
    finally:
        db.close()
