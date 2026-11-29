"""Gamificació de Socra: XP, nivells, insígnies, rànquing i camí.

Tot es calcula a partir dels intents (Attempt) que ja es guarden a la base de
dades. No cal cap taula nova. La part de càlcul treballa amb diccionaris
simples (és fàcil de provar); només `load_snapshot` toca la base de dades.
"""
from collections import Counter
from typing import Any, Optional

XP_PER_EXERCISE = 100
XP_NO_HINTS = 20      # bonus: resolt sense cap pista
XP_FIRST_TRY = 10     # bonus: resolt a la primera
XP_PER_LEVEL = 250
LEVEL_NAMES = [
    "Aprenent", "Explorador", "Detectiu", "Depurador",
    "Caçador d'errors", "Arquitecte", "Mestre", "Sòcrates",
]
ZONE_ORDER = ["condicionals", "bucles", "variables", "llistes", "algoritmes"]
CONCEPT_ICONS = {
    "condicionals": "🔀", "bucles": "🔁", "variables": "📦",
    "llistes": "📋", "algoritmes": "🧮",
}
# Tipus d'error que no diuen res a l'alumne
IGNORED_ERRORS = {None, "", "unknown", "other"}


# ---------------------------------------------------------------- dades base

def load_snapshot(db) -> dict[str, Any]:
    """Llegeix la base de dades i ho prepara tot per calcular."""
    from sqlalchemy import select
    from backend.models import Attempt, Exercise, User

    exercises = [
        {"id": e.id, "title": e.title, "concept": e.concept}
        for e in db.scalars(select(Exercise).order_by(Exercise.id)).all()
    ]
    students = [
        {"id": u.id, "name": u.full_name}
        for u in db.scalars(select(User).where(User.role == "student").order_by(User.id)).all()
    ]
    attempts = [
        {
            "user_id": a.user_id,
            "exercise_id": a.exercise_id,
            "passed": a.passed,
            "error_type": a.error_type,
            "hints": a.hints_used_at_time or 0,
        }
        for a in db.scalars(select(Attempt).order_by(Attempt.created_at, Attempt.id)).all()
    ]
    return compute_snapshot(exercises, students, attempts)


def _per_exercise(attempts: list[dict]) -> dict[int, dict]:
    """Resum d'un alumne per exercici (intents en ordre cronològic)."""
    result: dict[int, dict] = {}
    for a in attempts:
        d = result.setdefault(a["exercise_id"], {
            "attempts": 0, "fails": 0, "errors": [], "solved": False,
            "hints": 0, "pass_idx": None, "hint_helped": False,
        })
        if not d["solved"]:
            if a["passed"]:
                d["solved"] = True
                d["pass_idx"] = a["idx"]
                d["hints"] = a["hints"]
                # va demanar una pista entre l'últim fallo i l'encert
                d["hint_helped"] = d["attempts"] > 0 and a["hints"] > d["last_hints"]
            else:
                d["fails"] += 1
                d["errors"].append(a["error_type"])
        d["last_hints"] = a["hints"]
        d["attempts"] += 1
    return result


def compute_snapshot(exercises: list[dict], students: list[dict], attempts: list[dict]) -> dict[str, Any]:
    by_user: dict[int, list[dict]] = {s["id"]: [] for s in students}
    for idx, a in enumerate(attempts):
        if a["user_id"] in by_user:
            by_user[a["user_id"]].append({**a, "idx": idx})

    per_student = {uid: _per_exercise(items) for uid, items in by_user.items()}
    ex_ids = [e["id"] for e in exercises]

    # --- context de classe
    first_solver: dict[int, tuple[int, int]] = {}    # ex_id -> (pass_idx, user_id)
    attempters: Counter = Counter()
    solvers: Counter = Counter()
    for uid, per in per_student.items():
        for ex_id, d in per.items():
            attempters[ex_id] += 1
            if d["solved"]:
                solvers[ex_id] += 1
                if ex_id not in first_solver or d["pass_idx"] < first_solver[ex_id][0]:
                    first_solver[ex_id] = (d["pass_idx"], uid)
    candidates = [e for e in ex_ids if attempters[e] >= 3]
    hardest = min(candidates, key=lambda e: (solvers[e] / attempters[e], -attempters[e])) if candidates else None

    snap = {
        "exercises": exercises, "students": students, "per_student": per_student,
        "attempts_by_user": by_user, "first_solver": first_solver, "hardest": hardest,
        "n_students": len(students),
    }
    snap["profiles"] = {s["id"]: _profile(snap, s["id"]) for s in students}
    return snap


# ------------------------------------------------------------------- perfil

def _level(xp: int) -> dict:
    number = min(xp // XP_PER_LEVEL + 1, len(LEVEL_NAMES))
    in_level = min(xp - (number - 1) * XP_PER_LEVEL, XP_PER_LEVEL)
    return {"number": number, "name": LEVEL_NAMES[number - 1],
            "xp_in_level": in_level, "xp_for_next": XP_PER_LEVEL}


def _badges(snap: dict, uid: int, solved: dict[int, dict]) -> list[dict]:
    exercises = snap["exercises"]
    n_solved = len(solved)
    ordered = sorted(solved.values(), key=lambda d: d["pass_idx"])
    run = best = 0
    for d in ordered:
        run = run + 1 if d["fails"] == 0 else 0
        best = max(best, run)

    tamed = sum(1 for d in solved.values() if any(e not in IGNORED_ERRORS for e in d["errors"]))
    persistent = sum(1 for d in solved.values() if d["fails"] >= 3)
    no_hints = sum(1 for d in solved.values() if d["hints"] == 0)
    first_try = sum(1 for d in solved.values() if d["fails"] == 0)
    good_hint = sum(1 for d in solved.values() if d["hint_helped"])
    pioneer = sum(1 for ex_id in solved
                  if snap["n_students"] >= 2 and snap["first_solver"].get(ex_id, (0, None))[1] == uid)
    giant = 1 if snap["hardest"] in solved else 0

    # (id, nom, descripció, icona, nivell, objectiu, progrés)
    defs = [
        ("first_solve", "Primer pas", "Resol el teu primer exercici", "🌱", "bronze", 1, n_solved),
        ("solved_5", "En marxa", "Resol 5 exercicis", "🚀", "bronze", 5, n_solved),
        ("solved_10", "Imparable", "Resol 10 exercicis", "⚡", "silver", 10, n_solved),
        ("solved_15", "Llegenda", "Resol 15 exercicis", "👑", "gold", 15, n_solved),
        ("error_tamed", "Error domat", "Resol un exercici després de fallar-lo per un error concret", "🐞", "bronze", 1, tamed),
        ("error_tamer", "Domador d'errors", "Domina 5 errors diferents", "🦁", "silver", 5, tamed),
        ("persistent", "Insistent", "Resol un exercici després de 3 o més intents fallits", "🧗", "silver", 1, persistent),
        ("streak_3", "Ratxa", "Resol 3 exercicis seguits a la primera", "🔥", "gold", 3, best),
        ("first_try", "A la primera", "Resol un exercici al primer intent", "🎯", "bronze", 1, first_try),
        ("no_hints", "Sense pistes", "Resol un exercici sense demanar cap pista", "🧠", "bronze", 1, no_hints),
        ("autonomous", "Autònom", "Resol 5 exercicis sense pistes", "🦅", "silver", 5, no_hints),
        ("good_hint", "Pista ben usada", "Demana una pista i resol l'exercici just després", "💡", "bronze", 1, good_hint),
        ("pioneer", "Pioner", "Sigues el primer de la classe a resoldre un exercici", "🏁", "silver", 1, pioneer),
        ("giant_slayer", "Caçagegants", "Resol l'exercici més difícil de la classe", "🗡️", "gold", 1, giant),
    ]
    # Una insígnia de mestre per cada zona (concepte)
    totals: Counter = Counter(e["concept"] for e in exercises)
    done: Counter = Counter(e["concept"] for e in exercises if e["id"] in solved)
    for concept in _ordered_concepts(totals):
        defs.append((
            f"master_{concept}", f"Mestre de {concept}", f"Resol tots els exercicis de {concept}",
            CONCEPT_ICONS.get(concept, "🏅"), "gold", totals[concept], done[concept],
        ))

    return [
        {"id": i, "name": n, "description": d, "icon": ic, "tier": t,
         "target": target, "progress": min(prog, target), "earned": prog >= target}
        for i, n, d, ic, t, target, prog in defs
    ]


def _ordered_concepts(concepts) -> list[str]:
    known = [c for c in ZONE_ORDER if c in concepts]
    return known + sorted(c for c in concepts if c not in ZONE_ORDER)


def _profile(snap: dict, uid: int) -> dict:
    per = snap["per_student"][uid]
    solved = {ex_id: d for ex_id, d in per.items() if d["solved"]}
    xp = sum(
        XP_PER_EXERCISE
        + (XP_NO_HINTS if d["hints"] == 0 else 0)
        + (XP_FIRST_TRY if d["fails"] == 0 else 0)
        for d in solved.values()
    )
    badges = _badges(snap, uid, solved)
    my_attempts = snap["attempts_by_user"][uid]

    totals: Counter = Counter(e["concept"] for e in snap["exercises"])
    by_concept = []
    for concept in _ordered_concepts(totals):
        ids = [e["id"] for e in snap["exercises"] if e["concept"] == concept]
        pcts = [
            sum(1 for i in ids if snap["per_student"][s["id"]].get(i, {}).get("solved")) / len(ids) * 100
            for s in snap["students"]
        ]
        by_concept.append({
            "concept": concept,
            "done": sum(1 for i in ids if i in solved),
            "total": len(ids),
            "class_avg_pct": round(sum(pcts) / len(pcts)) if pcts else 0,
        })

    errors = Counter(a["error_type"] for a in my_attempts
                     if not a["passed"] and a["error_type"] not in IGNORED_ERRORS)
    return {
        "xp": xp,
        "level": _level(xp),
        "stats": {
            "solved": len(solved),
            "total": len(snap["exercises"]),
            "attempts": len(my_attempts),
            "hints": sum(d["hints"] for d in per.values()),
            "first_try": sum(1 for d in solved.values() if d["fails"] == 0),
            "no_hints": sum(1 for d in solved.values() if d["hints"] == 0),
        },
        "badges": badges,
        "earned_count": sum(1 for b in badges if b["earned"]),
        "by_concept": by_concept,
        "top_errors": [{"error_type": k, "count": v} for k, v in errors.most_common(3)],
    }


def profile_for(snap: dict, user_id: int) -> Optional[dict]:
    me = next((s for s in snap["students"] if s["id"] == user_id), None)
    if me is None:
        return None
    return {"user": {"id": me["id"], "name": me["name"]}, **snap["profiles"][user_id]}


def earned_badge_ids(snap: dict, user_id: int) -> set[str]:
    profile = snap["profiles"].get(user_id)
    return {b["id"] for b in profile["badges"] if b["earned"]} if profile else set()


# ------------------------------------------------------------------ rànquing

def leaderboard_for(snap: dict, user_id: int) -> dict:
    rows = []
    for s in snap["students"]:
        p = snap["profiles"][s["id"]]
        rows.append({
            "student_id": s["id"], "name": s["name"], "xp": p["xp"],
            "level": p["level"]["number"], "level_name": p["level"]["name"],
            "solved": p["stats"]["solved"], "badges": p["earned_count"],
            "is_me": s["id"] == user_id,
        })
    rows.sort(key=lambda r: (-r["xp"], -r["solved"], r["name"]))
    for position, row in enumerate(rows, start=1):
        row["rank"] = position
    mine = next((r for r in rows if r["is_me"]), None)
    return {"entries": rows, "my_rank": mine["rank"] if mine else None, "total_students": len(rows)}


# ---------------------------------------------------------------------- camí

def path_for(snap: dict, user_id: int) -> dict:
    per = snap["per_student"].get(user_id, {})
    # Cada company es mostra a l'últim exercici que ha resolt
    last_solved: dict[int, list[dict]] = {}
    for s in snap["students"]:
        if s["id"] == user_id:
            continue
        mine = [(d["pass_idx"], ex_id) for ex_id, d in snap["per_student"][s["id"]].items() if d["solved"]]
        if mine:
            last_solved.setdefault(max(mine)[1], []).append({"id": s["id"], "name": s["name"]})

    concepts = _ordered_concepts({e["concept"] for e in snap["exercises"]})
    zones, current = [], None
    for concept in concepts:
        nodes = []
        for e in snap["exercises"]:
            if e["concept"] != concept:
                continue
            d = per.get(e["id"])
            status = "done" if d and d["solved"] else ("in_progress" if d else "pending")
            if status != "done" and current is None:
                current = e["id"]
            nodes.append({
                "exercise_id": e["id"], "title": e["title"], "status": status,
                "solved_by": sum(1 for s in snap["students"]
                                 if snap["per_student"][s["id"]].get(e["id"], {}).get("solved")),
                "classmates": last_solved.get(e["id"], []),
            })
        zones.append({"concept": concept, "icon": CONCEPT_ICONS.get(concept, "🏅"), "nodes": nodes,
                      "done": sum(1 for n in nodes if n["status"] == "done"), "total": len(nodes)})
    return {"zones": zones, "current_exercise_id": current}
