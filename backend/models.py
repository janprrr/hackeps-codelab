"""Models SQLAlchemy = les 5 taules de la secció 5 de PROJECT_SPEC.md."""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer,
                        String, Text, UniqueConstraint)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def _ara() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role IN ('student','teacher')", name="ck_users_role"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(10), nullable=False)  # 'student' | 'teacher'
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)

    attempts: Mapped[list["Attempt"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class Session(Base):
    """Token de sessió simple (un per login)."""
    __tablename__ = "sessions"

    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_ara, nullable=False)


class Exercise(Base):
    __tablename__ = "exercises"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    concept: Mapped[str] = mapped_column(String(50), nullable=False)
    function_name: Mapped[str] = mapped_column(String(100), nullable=False)  # funció que crida el runner
    buggy_code: Mapped[str] = mapped_column(Text, nullable=False)
    # Els 3 camps següents guarden JSON com a text (json.dumps / json.loads)
    tests_json: Mapped[str] = mapped_column(Text, nullable=False)        # SECRET: mai al client
    hints_json: Mapped[str] = mapped_column(Text, nullable=False)
    error_types_json: Mapped[str] = mapped_column(Text, nullable=False)

    attempts: Mapped[list["Attempt"]] = relationship(back_populates="exercise", cascade="all, delete-orphan")


class Attempt(Base):
    __tablename__ = "attempts"
    __table_args__ = (
        Index("ix_attempts_exercise", "exercise_id"),
        Index("ix_attempts_user_exercise", "user_id", "exercise_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercises.id", ondelete="CASCADE"), nullable=False)
    submitted_code: Mapped[str] = mapped_column(Text, nullable=False)
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    tests_passed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    tests_total: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)   # el posa la IA si falla
    ai_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    hints_used_at_time: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_ara, nullable=False)

    user: Mapped["User"] = relationship(back_populates="attempts")
    exercise: Mapped["Exercise"] = relationship(back_populates="attempts")


class HintUsage(Base):
    """Una fila per cada nivell de pista que ha demanat un alumne en un exercici."""
    __tablename__ = "hint_usage"
    __table_args__ = (
        CheckConstraint("level BETWEEN 1 AND 3", name="ck_hint_level"),
        UniqueConstraint("user_id", "exercise_id", "level", name="uq_hint_user_exercise_level"),
        Index("ix_hint_user_exercise", "user_id", "exercise_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercises.id", ondelete="CASCADE"), nullable=False)
    level: Mapped[int] = mapped_column(Integer, nullable=False)  # 1, 2 o 3
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_ara, nullable=False)
