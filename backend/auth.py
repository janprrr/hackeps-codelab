<<<<<<< HEAD
"""Contrasenyes, tokens de sessió i dependències d'autenticació.

Hash amb scrypt (de la biblioteca estàndard): no cal instal·lar res i evita llibreries
compilades (bcrypt) que la política d'aplicacions de Windows podria bloquejar.
"""
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session as DBSession

from .database import get_db
from .models import Session, User

SESSION_TTL = timedelta(hours=12)       # una sessió caduca als 12 h
bearer = HTTPBearer(auto_error=False)   # així /docs mostra el botó "Authorize"


# ---------- Contrasenyes ----------
def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    h = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}${h.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, h_hex = stored.split("$")
        h = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1)
        return hmac.compare_digest(h.hex(), h_hex)
    except ValueError:
        return False


# ---------- Tokens de sessió (taula `sessions`) ----------
def create_session(db: DBSession, user: User) -> str:
    token = secrets.token_urlsafe(32)   # ~43 caràcters, impossible d'endevinar
    db.add(Session(token=token, user_id=user.id))
    db.commit()
    return token


def _no_autoritzat(detalls: str = "Token invàlid o caducat") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detalls,
        headers={"WWW-Authenticate": "Bearer"},
    )


# ---------- Dependències ----------
def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: DBSession = Depends(get_db),
) -> User:
    """Retorna l'usuari del header `Authorization: Bearer <token>` o dona 401."""
    if credentials is None:
        raise _no_autoritzat("Falta el token")
    sessio = db.get(Session, credentials.credentials)
    if sessio is None:
        raise _no_autoritzat()
    # created_at es desa en UTC sense zona horària
    ara = datetime.now(timezone.utc).replace(tzinfo=None)
    if ara - sessio.created_at > SESSION_TTL:
        db.delete(sessio)
        db.commit()
        raise _no_autoritzat()
    user = db.get(User, sessio.user_id)
    if user is None:
        raise _no_autoritzat()
    return user


def require_student(user: User = Depends(current_user)) -> User:
    if user.role != "student":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Només per a alumnes")
    return user


def require_teacher(user: User = Depends(current_user)) -> User:
    if user.role != "teacher":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Només per al professor")
    return user
=======
"""Contrasenyes, tokens de sessió i dependències d'autenticació.

Hash amb scrypt (de la biblioteca estàndard): no cal instal·lar res i evita llibreries
compilades (bcrypt) que la política d'aplicacions de Windows podria bloquejar.
"""
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session as DBSession

from .database import get_db
from .models import Session, User

SESSION_TTL = timedelta(hours=12)       # una sessió caduca als 12 h
bearer = HTTPBearer(auto_error=False)   # així /docs mostra el botó "Authorize"


# ---------- Contrasenyes ----------
def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    h = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}${h.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, h_hex = stored.split("$")
        h = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1)
        return hmac.compare_digest(h.hex(), h_hex)
    except ValueError:
        return False


# ---------- Tokens de sessió (taula `sessions`) ----------
def create_session(db: DBSession, user: User) -> str:
    token = secrets.token_urlsafe(32)   # ~43 caràcters, impossible d'endevinar
    db.add(Session(token=token, user_id=user.id))
    db.commit()
    return token


def _no_autoritzat(detalls: str = "Token invàlid o caducat") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detalls,
        headers={"WWW-Authenticate": "Bearer"},
    )


# ---------- Dependències ----------
def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: DBSession = Depends(get_db),
) -> User:
    """Retorna l'usuari del header `Authorization: Bearer <token>` o dona 401."""
    if credentials is None:
        raise _no_autoritzat("Falta el token")
    sessio = db.get(Session, credentials.credentials)
    if sessio is None:
        raise _no_autoritzat()
    # created_at es desa en UTC sense zona horària
    ara = datetime.now(timezone.utc).replace(tzinfo=None)
    if ara - sessio.created_at > SESSION_TTL:
        db.delete(sessio)
        db.commit()
        raise _no_autoritzat()
    user = db.get(User, sessio.user_id)
    if user is None:
        raise _no_autoritzat()
    return user


def require_student(user: User = Depends(current_user)) -> User:
    if user.role != "student":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Només per a alumnes")
    return user


def require_teacher(user: User = Depends(current_user)) -> User:
    if user.role != "teacher":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Només per al professor")
    return user
>>>>>>> 53f84ea98b35cef31ff01b520314e41fbbaf1633
