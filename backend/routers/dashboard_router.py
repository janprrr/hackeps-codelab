from typing import Any, Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.auth import require_teacher
from backend.database import get_db
from backend.models import User
from backend.services.stats_service import get_alerts, get_errors, get_overview, get_students

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/overview")
def dashboard_overview(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return get_overview(db)


@router.get("/students")
def dashboard_students(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return get_students(db)


@router.get("/errors")
def dashboard_errors(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return get_errors(db)


@router.get("/alerts")
def dashboard_alerts(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return get_alerts(db)