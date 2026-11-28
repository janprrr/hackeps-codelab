# Registre de fases

## Fase 2 — Auth + exercicis

- **Inici i fi:** inici aproximat 2026-11-28 18:19:21 +0100 (inici de la sessió); finalització registrada aproximadament a les 18:25 +0100. L’historial no conserva les hores exactes d’inici i fi de la fase.
- **Fitxers creats/modificats:** `backend/schemas.py`, `backend/auth.py`, `backend/routers/auth_router.py`, `backend/routers/exercises_router.py`, `backend/seed.py` i `backend/main.py`.
- **Decisions de disseny:** hash de contrasenya amb PBKDF2 i sal aleatòria; tokens de sessió aleatoris desats a la base de dades; dependències per al rol d’alumne/professor; esquemes de resposta separats per no exposar tests ni resultats esperats; seed idempotent que llegeix els cinc JSON validats i genera contrasenyes aleatòries per als sis usuaris demo.
- **Proves i resultat:** comprovacions d’integració amb SQLite en memòria i `TestClient` passades per hash/verificació de contrasenya, seed de sis usuaris i cinc exercicis, idempotència del seed, login correcte/incorrecte, autorització per rol i filtratge de respostes. AST de Python 3.9 i `git diff --check` també passats. La primera execució amb `python` no va trobar l’executable, i `python3` global no tenia `fastapi`; les proves es van executar amb `.venv/bin/python`.
- **No verificat:** no es va provar el servei arrencat contra la base de dades persistent ni es va executar una suite completa del projecte; les comprovacions d’integració van fer servir una base SQLite en memòria.

### Correcció posterior — retirada del `slug` de les respostes d’alumne

- **Inici i fi:** 2026-11-28 18:45:45–18:46:36 +0100.
- **Fitxers creats/modificats:** `backend/schemas.py`, `backend/routers/exercises_router.py`, `backend/tests/test_exercises_router.py` i `docs/junie-log.md`.
- **Decisions de disseny:** retirat `slug` dels esquemes de resposta `ExerciseListItem` i `ExerciseDetail` i de la construcció de les respostes; es conserva al model de base de dades i al seed, tal com ha demanat l’usuari, perquè no es reveli el tipus d’error a l’alumne.
- **Proves i resultat:** afegides dues proves HTTP de regressió, una per la llista i una pel detall. Abans del canvi totes dues fallaven perquè la resposta contenia `slug`; després del canvi, `.venv/bin/python -m unittest backend.tests.test_exercises_router` passa (2/2). `git diff --check` també passa.
- **No verificat:** no hi havia proves prèvies al repositori; no s’ha executat una suite completa ni s’ha provat el servei contra la base de dades persistent.

Les entrades de les fases següents s’afegiran quan cada fase s’hagi executat i verificat, d’acord amb el procés de revisió entre fases.