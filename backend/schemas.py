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
