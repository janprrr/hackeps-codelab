import hashlib
import json
import logging
import time
from copy import deepcopy
from datetime import datetime, timezone
from threading import Lock
from typing import Any, Dict, List, Tuple

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.auth import require_teacher
from backend.database import get_db
from backend.models import Attempt, Exercise, User
from backend.services.ai_service import diagnose_student, summarize_class_pattern
from backend.services.stats_service import (
    build_rule_based_insight,
    get_alerts,
    get_errors,
    get_overview,
    get_segments,
    get_students,
)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])
logger = logging.getLogger(__name__)

_CACHE_TTL_SECONDS = 60
_REFRESH_INTERVAL_SECONDS = 10
_CLASS_INSIGHT_CACHE: Dict[str, Dict[str, Any]] = {}
_STUDENT_DIAGNOSIS_CACHE: Dict[str, Dict[str, Any]] = {}
_LAST_CLASS_INSIGHT_REFRESH: Dict[int, float] = {}
_AI_CACHE_LOCK = Lock()


def _cache_key(data: Any) -> str:
    serialized = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def _cached_value(cache: Dict[str, Dict[str, Any]], key: str, now: float) -> Tuple[bool, Any]:
    entry = cache.get(key)
    if entry is None:
        return False, None
    if entry["expires_at"] <= now:
        cache.pop(key, None)
        return False, None
    return True, deepcopy(entry["value"])


def _store_cached_value(cache: Dict[str, Dict[str, Any]], key: str, value: Any, now: float) -> None:
    cache[key] = {"expires_at": now + _CACHE_TTL_SECONDS, "value": deepcopy(value)}


def _prune_cache(cache: Dict[str, Dict[str, Any]], now: float) -> None:
    expired_keys = [key for key, entry in cache.items() if entry["expires_at"] <= now]
    for key in expired_keys:
        cache.pop(key, None)


def _class_evidence(alerts: List[Dict[str, Any]], overview: Dict[str, Any]) -> List[Dict[str, Any]]:
    exercises = {row["exercise_id"]: row for row in overview.get("exercises", [])}
    return [
        {
            "exercise_id": alert["exercise_id"],
            "exercise_title": exercises.get(alert["exercise_id"], {}).get(
                "title", "Exercici {}".format(alert["exercise_id"])
            ),
            "error_type": alert["error_type"],
            "students_affected": alert["students_affected"],
            "students_total": alert["students_total"],
        }
        for alert in alerts
    ]


def _class_pattern_stats(
    overview: Dict[str, Any], errors: List[Dict[str, Any]], students: List[Dict[str, Any]]
) -> Dict[str, Any]:
    exercise_titles = {row["exercise_id"]: row["title"] for row in overview.get("exercises", [])}
    error_distribution = [
        {
            "exercise_id": error["exercise_id"],
            "exercise_title": exercise_titles.get(
                error["exercise_id"], "Exercici {}".format(error["exercise_id"])
            ),
            "counts": error["counts"],
        }
        for error in errors
    ]
    exercises = [
        {
            "exercise_id": exercise["exercise_id"],
            "title": exercise["title"],
            "success_rate": exercise["success_rate"],
            "avg_hints": exercise["avg_hints"],
        }
        for exercise in overview.get("exercises", [])
    ]
    students_stuck = len({row["student_id"] for row in students if row["status"] == "stuck"})
    return {
        "error_distribution": error_distribution,
        "exercises": exercises,
        "students_stuck": students_stuck,
    }


@router.get("/overview")
def dashboard_overview(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return get_overview(db)


@router.get("/students")
def dashboard_students(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return get_students(db)


@router.get("/segments")
def dashboard_segments(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return get_segments(db)


@router.get("/errors")
def dashboard_errors(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return get_errors(db)


@router.get("/alerts")
def dashboard_alerts(
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return get_alerts(db)


@router.get("/class-insight")
def dashboard_class_insight(
    refresh: int = Query(default=0, ge=0, le=1),
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    overview = get_overview(db)
    students = get_students(db)
    errors = get_errors(db)
    alerts = get_alerts(db)
    evidence = _class_evidence(alerts, overview)
    pattern_stats = _class_pattern_stats(overview, errors, students)
    based_on_attempts = sum(row["attempts"] for row in students)
    rule_insight = build_rule_based_insight({"alerts": alerts, "overview": overview})
    cache_key = _cache_key(
        {
            "stats": pattern_stats,
            "evidence": evidence,
            "based_on_attempts": based_on_attempts,
            "rule_insight": rule_insight,
        }
    )
    now = time.monotonic()

    with _AI_CACHE_LOCK:
        _prune_cache(_CLASS_INSIGHT_CACHE, now)
        if refresh:
            last_refresh = _LAST_CLASS_INSIGHT_REFRESH.get(user.id)
            if last_refresh is not None and now - last_refresh < _REFRESH_INTERVAL_SECONDS:
                raise HTTPException(status_code=429, detail="Espera uns segons abans de regenerar el suggeriment.")
            _LAST_CLASS_INSIGHT_REFRESH[user.id] = now
        else:
            cached, response = _cached_value(_CLASS_INSIGHT_CACHE, cache_key, now)
            if cached:
                response["cached"] = True
                return response

        try:
            ai_insight = summarize_class_pattern(pattern_stats) if based_on_attempts else None
        except Exception as error:
            logger.warning("Dashboard class insight failed (%s)", type(error).__name__)
            ai_insight = None
        source = "ai" if ai_insight is not None else "rules"
        content = ai_insight if ai_insight is not None else rule_insight
        response = {
            "insight": content["insight"],
            "suggestion": content["suggestion"],
            "suggested_activity": content["suggested_activity"],
            "evidence": evidence,
            "based_on_attempts": based_on_attempts,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "cached": False,
            "source": source,
        }
        _store_cached_value(_CLASS_INSIGHT_CACHE, cache_key, response, now)
        return response


@router.get("/students/{student_id}/diagnosis")
def dashboard_student_diagnosis(
    student_id: int,
    exercise_id: int = Query(..., gt=0),
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    student = db.get(User, student_id)
    exercise = db.get(Exercise, exercise_id)
    if student is None or student.role != "student" or exercise is None:
        raise HTTPException(status_code=404, detail="L'alumne o l'exercici no existeix.")

    attempts = db.scalars(
        select(Attempt)
        .where(Attempt.user_id == student_id, Attempt.exercise_id == exercise_id)
        .order_by(Attempt.created_at, Attempt.id)
    ).all()
    attempt_timeline = [
        {
            "n": index,
            "passed": attempt.passed,
            "error_type": attempt.error_type,
            "hints_used_at_time": attempt.hints_used_at_time,
            "created_at": attempt.created_at.isoformat(),
        }
        for index, attempt in enumerate(attempts, 1)
    ]
    history = [
        {
            **timeline,
            "submitted_code": attempt.submitted_code,
        }
        for timeline, attempt in zip(attempt_timeline, attempts)
    ]
    cache_key = _cache_key(
        {
            "student_id": student_id,
            "exercise_id": exercise_id,
            "history": history[-3:],
        }
    )
    now = time.monotonic()

    with _AI_CACHE_LOCK:
        _prune_cache(_STUDENT_DIAGNOSIS_CACHE, now)
        cached, diagnosis = _cached_value(_STUDENT_DIAGNOSIS_CACHE, cache_key, now)
        if not cached:
            try:
                diagnosis = diagnose_student(history) if history else None
            except Exception as error:
                logger.warning("Dashboard student diagnosis failed (%s)", type(error).__name__)
                diagnosis = None
            _store_cached_value(_STUDENT_DIAGNOSIS_CACHE, cache_key, diagnosis, now)

    return {
        "student_id": student.id,
        "full_name": student.full_name,
        "exercise_id": exercise.id,
        "exercise_title": exercise.title,
        "attempts": attempt_timeline,
        "diagnosis": diagnosis,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "ai" if diagnosis is not None else "rules",
    }