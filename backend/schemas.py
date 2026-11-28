<<<<<<< HEAD
"""Models Pydantic d'entrada/sortida de l'API (s'aniran afegint a cada fase)."""
from pydantic import BaseModel, ConfigDict


# ---------- Auth ----------
class LoginIn(BaseModel):
    username: str
    password: str


class LoginOut(BaseModel):
    token: str
    role: str          # 'student' | 'teacher'
    full_name: str


# ---------- Exercicis ----------
class ExerciseListItem(BaseModel):
    """Una fila de la llista de l'alumne (GET /api/exercises)."""
    id: int
    slug: str
    title: str
    concept: str
    status: str        # 'pending' (cap intent) | 'in_progress' | 'done' (algun intent aprovat)
    attempts: int      # intents fets
    hints_used: int    # pistes demanades (0-3)


class ExerciseDetail(BaseModel):
    """Detall d'un exercici (GET /api/exercises/{id}).
    NOMÉS camps públics: mai tests, expected, pistes ni solució."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    title: str
    concept: str
    description: str
    buggy_code: str

# ---------- Intents ----------
class AttemptCreate(BaseModel):
    exercise_id: int
    code: str


class AttemptOut(BaseModel):
    attempt_id: int
    passed: bool
    status: str
    tests_passed: int
    tests_total: int
    error_type: str | None = None

# ---------- Pistes ----------
class HintOut(BaseModel):
    exercise_id: int
    level: int
    hint: str
=======
from typing import Literal

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)


class UserSummary(BaseModel):
    id: int
    username: str
    full_name: str
    role: Literal["student", "teacher"]


class LoginResponse(BaseModel):
    token: str
    role: Literal["student", "teacher"]
    user: UserSummary


class ExerciseListItem(BaseModel):
    id: int
    title: str
    concept: str
    status: Literal["pending", "in_progress", "done"]
    attempts_count: int


class ExerciseDetail(BaseModel):
    id: int
    title: str
    description: str
    concept: str
    buggy_code: str
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
