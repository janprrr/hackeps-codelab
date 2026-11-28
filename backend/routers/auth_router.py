"""POST /api/auth/login — retorna token + rol."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

from ..auth import create_session, verify_password
from ..database import get_db
from ..models import User
from ..schemas import LoginIn, LoginOut

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=LoginOut)
def login(body: LoginIn, db: DBSession = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == body.username))
    # Mateix missatge si falla l'usuari o la contrasenya (no revelem quin dels dos)
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuari o contrasenya incorrectes")
    token = create_session(db, user)
    return LoginOut(token=token, role=user.role, full_name=user.full_name)
