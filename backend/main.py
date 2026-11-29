from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from backend import models
from backend.database import Base, engine
from backend.routers import (
    attempts_router,
    auth_router,
    dashboard_router,
    drafts_router,
    exercises_router,
    gamification_router,
    hints_router,
    materials_router,
)

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="HackEPS Codelab", lifespan=lifespan)
app.include_router(auth_router.router)
app.include_router(exercises_router.router)
app.include_router(attempts_router.router)
app.include_router(hints_router.router)
app.include_router(dashboard_router.router)
app.include_router(materials_router.router)
app.include_router(gamification_router.router)
app.include_router(drafts_router.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def mount_frontend(application: FastAPI, frontend_dir: Path) -> None:
    if frontend_dir.is_dir():
        application.mount("/", StaticFiles(directory=str(frontend_dir), html=True), name="frontend")


mount_frontend(app, FRONTEND_DIR)
