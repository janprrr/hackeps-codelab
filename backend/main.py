"""Punt d'entrada de l'API.  Arrencar:  python -m uvicorn backend.main:app --reload"""
from contextlib import asynccontextmanager
from pathlib import Path

<<<<<<< HEAD
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import get_db, init_db
from .routers import auth_router, exercises_router, attempts_router
=======
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from backend import models
from backend.database import Base, engine
from backend.routers import attempts_router, auth_router, dashboard_router, exercises_router, hints_router
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()  # crea les taules si no existeixen (create_all)
    yield


<<<<<<< HEAD
app = FastAPI(title="CodeLab API", version="0.1.0", lifespan=lifespan)

# CORS: només fa falta si el frontend s'obre des d'un altre port (p. ex. Live Server).
# Si el serveix FastAPI mateix (http://localhost:8000) és el mateix origen.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8000", "http://127.0.0.1:8000",
        "http://localhost:5500", "http://127.0.0.1:5500",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    """Comprova que l'API funciona i que té connexió amb la SQLite."""
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(status_code=503, detail="No hi ha connexió amb la base de dades")
    return {"status": "ok", "db": "ok"}


# --- Routers (a cada fase n'afegim més: exercises, attempts, hints, dashboard) ---
app.include_router(auth_router.router)
app.include_router(exercises_router.router)

app.include_router(attempts_router.router)

# --- Frontend estàtic: ha d'anar SEMPRE l'últim, perquè "/" captura tot el que no sigui /api ---
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
=======
app = FastAPI(title="HackEPS Codelab", lifespan=lifespan)
app.include_router(auth_router.router)
app.include_router(exercises_router.router)
app.include_router(attempts_router.router)
app.include_router(hints_router.router)
app.include_router(dashboard_router.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def mount_frontend(application: FastAPI, frontend_dir: Path) -> None:
    if frontend_dir.is_dir():
        application.mount("/", StaticFiles(directory=str(frontend_dir), html=True), name="frontend")


mount_frontend(app, FRONTEND_DIR)
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
