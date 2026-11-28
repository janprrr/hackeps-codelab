<<<<<<< HEAD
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
=======
import base64
import hashlib
import hmac
import secrets
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import User, UserSession

_HASH_NAME = "pbkdf2_sha256"
_HASH_ITERATIONS = 310000
_HASH_SALT_BYTES = 16
_bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(_HASH_SALT_BYTES)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, _HASH_ITERATIONS)
    salt_text = base64.urlsafe_b64encode(salt).decode("ascii")
    digest_text = base64.urlsafe_b64encode(digest).decode("ascii")
    return "$".join((_HASH_NAME, str(_HASH_ITERATIONS), salt_text, digest_text))


def verify_password(password: str, password_hash: str) -> bool:
    try:
        algorithm, iterations_text, salt_text, digest_text = password_hash.split("$", 3)
        iterations = int(iterations_text)
        if algorithm != _HASH_NAME or not 1 <= iterations <= 1000000:
            return False
        salt = base64.urlsafe_b64decode(salt_text.encode("ascii"))
        expected_digest = base64.urlsafe_b64decode(digest_text.encode("ascii"))
    except (AttributeError, ValueError, UnicodeError):
        return False

    actual_digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(actual_digest, expected_digest)


def create_session(db: Session, user: User) -> str:
    token = secrets.token_urlsafe(32)
    db.add(UserSession(token=token, user_id=user.id))
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
    db.commit()
    return token


<<<<<<< HEAD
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
=======
def current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or missing session token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized

    session = db.get(UserSession, credentials.credentials)
    if session is None:
        raise unauthorized

    user = db.get(User, session.user_id)
    if user is None:
        raise unauthorized
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
    return user


def require_student(user: User = Depends(current_user)) -> User:
    if user.role != "student":
<<<<<<< HEAD
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Només per a alumnes")
=======
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Student access required")
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
    return user


def require_teacher(user: User = Depends(current_user)) -> User:
    if user.role != "teacher":
<<<<<<< HEAD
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
=======
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Teacher access required")
    return user
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
