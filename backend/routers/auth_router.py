<<<<<<< HEAD
"""POST /api/auth/login — retorna token + rol."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

from ..auth import create_session, verify_password
from ..database import get_db
from ..models import User
from ..schemas import LoginIn, LoginOut
=======
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.auth import create_session, verify_password
from backend.database import get_db
from backend.models import User
from backend.schemas import LoginRequest, LoginResponse, UserSummary
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a

router = APIRouter(prefix="/api/auth", tags=["auth"])


<<<<<<< HEAD
@router.post("/login", response_model=LoginOut)
def login(body: LoginIn, db: DBSession = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == body.username))
    # Mateix missatge si falla l'usuari o la contrasenya (no revelem quin dels dos)
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuari o contrasenya incorrectes")
    token = create_session(db, user)
    return LoginOut(token=token, role=user.role, full_name=user.full_name)
=======
@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    user = db.scalar(select(User).where(User.username == payload.username))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_session(db, user)
    return LoginResponse(
        token=token,
        role=user.role,
        user=UserSummary(id=user.id, username=user.username, full_name=user.full_name, role=user.role),
    )
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
