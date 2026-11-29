from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.auth import require_student
from backend.database import get_db
from backend.models import User
from backend.services import gamification_service as gam

router = APIRouter(prefix="/api", tags=["gamification"])


@router.get("/me/profile")
def my_profile(user: User = Depends(require_student), db: Session = Depends(get_db)) -> dict:
    return gam.profile_for(gam.load_snapshot(db), user.id)


@router.get("/leaderboard")
def leaderboard(user: User = Depends(require_student), db: Session = Depends(get_db)) -> dict:
    return gam.leaderboard_for(gam.load_snapshot(db), user.id)


@router.get("/path")
def path(user: User = Depends(require_student), db: Session = Depends(get_db)) -> dict:
    return gam.path_for(gam.load_snapshot(db), user.id)
