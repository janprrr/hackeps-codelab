"""Connexió a SQLite amb SQLAlchemy: engine, sessions i creació de taules."""
from sqlalchemy import create_engine, event, inspect
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import DB_URL


class Base(DeclarativeBase):
    """Classe base de tots els models (veure models.py)."""


# check_same_thread=False: FastAPI pot atendre una petició des de fils diferents
engine = create_engine(DB_URL, connect_args={"check_same_thread": False})


@event.listens_for(engine, "connect")
def _activa_claus_foranes(dbapi_connection, _record):
    # SQLite no comprova les claus foranes si no s'activa a cada connexió
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db():
    """Dependència de FastAPI: una sessió per petició, sempre es tanca."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Crea les taules que no existeixin (el main.py cridarà això)."""
    from . import models  # noqa: F401  (cal importar-los perquè Base els conegui)

    Base.metadata.create_all(bind=engine)


if __name__ == "__main__":
    # Prova ràpida:  python -m backend.database
    # Important: en executar-se com a "__main__" aquest fitxer és una còpia separada del
    # mòdul backend.database que importa models.py. Per això fem servir el mòdul del
    # paquet: així els models i el create_all comparteixen el mateix Base i el mateix engine.
    from backend import database

    database.init_db()
    print("Taules creades:", sorted(inspect(database.engine).get_table_names()))
