from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend import models
from backend.database import Base, engine
from backend.routers import attempts_router, auth_router, exercises_router, hints_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="HackEPS Codelab", lifespan=lifespan)
app.include_router(auth_router.router)
app.include_router(exercises_router.router)
app.include_router(attempts_router.router)
app.include_router(hints_router.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}