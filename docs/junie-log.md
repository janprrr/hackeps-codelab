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

## Fase 3 — Intents

- **Inici i fi:** 2026-11-28 aproximadament 19:01–19:06 +0100.
- **Fitxers creats/modificats:** creats `backend/services/runner.py`, `backend/routers/attempts_router.py` i `backend/tests/test_attempts.py`; modificats `backend/main.py`, `backend/schemas.py`, `backend/routers/exercises_router.py` i `docs/junie-log.md`.
- **Decisions de disseny:** el runner escriu codi i harness a `TemporaryDirectory`, executa `subprocess.run` amb timeout de 5 s i només `PYTHONIOENCODING` a l’entorn; el harness limita stdout/stderr i el runner compara els resultats sense incloure `expected` al missatge. Com que el model `Exercise` no desa el camp JSON `function_name`, s’extreu el primer nom de funció de `buggy_code`; la prova confirma que coincideix amb el camp dels cinc JSON validats. Els intents guarden codi, resultat, recompte de proves i pistes usades; `error_type` i `ai_summary` queden a `None`. L’estat d’exercici superat s’ha canviat a `done`, tal com demana aquesta fase.
- **Proves i resultat:** `.venv/bin/python -m unittest backend.tests.test_attempts backend.tests.test_exercises_router` passa (13 proves), cobrint codi correcte/incorrecte, timeout, sintaxi, variable d’entorn absent, sortida excessiva, resposta sense `expected`, 404, límit de mida, persistència de l’intent i estat `done`. `git diff --check` passa.
- **No verificat:** les proves d’API fan servir `TestClient` i SQLite en memòria; no s’ha provat una base persistent ni el servei desplegat. El runner aplica l’aïllament d’entorn i directori sol·licitat, però no s’ha verificat un sandbox de sistema operatiu complet contra accés a fitxers o xarxa.

Les entrades de les fases següents s’afegiran quan cada fase s’hagi executat i verificat, d’acord amb el procés de revisió entre fases.

## Fase 4 — Pistes i IA

- **Inici i fi:** 2026-11-28 aproximadament 19:39–19:42:34 +0100.
- **Fitxers creats/modificats:** creats `backend/routers/hints_router.py`, `backend/services/ai_service.py` i `backend/tests/test_ai_service.py`; modificats `backend/routers/attempts_router.py`, `backend/services/runner.py`, `backend/main.py`, `backend/tests/test_attempts.py` i `docs/junie-log.md`.
- **Decisions de disseny:** `POST /api/hints` requereix almenys un intent, retorna les pistes predefinides en ordre i deixa de registrar-ne quan ja s’han usat les tres. `classify_error` fa servir la clau i el model de `config.py`, schema JSON estricte, timeout de 10 s i prompt que prohibeix explícitament revelar la solució; el codi de l’alumne es delimita amb marcadors aleatoris i es tracta com a dada no fiable. En intents fallits, `BackgroundTasks` classifica amb una sessió pròpia i actualitza l’intent; l’índex dels tests fallits es transporta internament pel runner i no s’exposa a la resposta.
- **Proves i resultat:** `.venv/bin/python -m unittest backend.tests.test_ai_service backend.tests.test_attempts backend.tests.test_exercises_router` passa (21 proves); OpenAI s’ha mockejat. `git diff --check` també passa.
- **No verificat:** no s’ha cridat l’API real d’OpenAI ni s’ha provat el servei contra una base persistent o desplegada; no s’han verificat límits de xarxa o sandbox del procés extern.

### Retocs posteriors — prompt i schema de `classify_error`

- **Inici i fi:** inici aproximat 2026-11-28 19:53 +0100; finalització 2026-11-28 19:54:21 +0100.
- **Fitxers modificats:** `backend/services/ai_service.py`, `backend/tests/test_ai_service.py` i `docs/junie-log.md`.
- **Decisions de disseny:** el prompt de sistema exigeix un resum en català i limita `error_type` a la llista de l’exercici; l’esquema JSON estricte es construeix a cada crida amb aquesta llista com a `enum`. Les proves mockejades verifiquen el contingut del prompt i els valors de l’enum dinàmic.
- **Proves i resultat:** `.venv/bin/python -m unittest backend.tests.test_ai_service` passa (5 proves).
- **No verificat:** no s’ha cridat l’API real d’OpenAI; el compliment real de l’idioma i de l’esquema s’ha comprovat només a través del prompt, schema enviat i proves amb mock.