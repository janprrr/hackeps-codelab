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

## Fase 5 — Dashboard backend

- **Inici i fi:** 2026-11-28 20:45:37–20:47:57 +0100.
- **Fitxers creats/modificats:** creats `backend/services/stats_service.py`, `backend/routers/dashboard_router.py` i `backend/tests/test_dashboard.py`; modificats `backend/main.py` i `docs/junie-log.md`.
- **Decisions de disseny:** les agregacions es fan amb consultes SQL agrupades i totes filtren pel rol `student`; la taxa d’èxit és una fracció entre 0 i 1 i les mitjanes d’intents i pistes són per alumne de tota la classe, incloent-hi els zeros. `done` té prioritat, `stuck` requereix 3 intents fallits i 2 pistes, i `last_error_type` correspon a l’últim intent fallit. Les alertes compten alumnes distints i exclouen `unknown` i `other`; les respostes no carreguen ni exposen codi, tests, `expected` o resums d’IA.
- **Proves i resultat:** `.venv/bin/python -m unittest backend.tests.test_dashboard backend.tests.test_attempts backend.tests.test_exercises_router backend.tests.test_ai_service` passa (29 proves); inclou SQLite en memòria, rols, agregats, duplicats d’error per alumne, privacitat i bases sense dades. `git diff --check` també passa.
- **No verificat:** no s’ha provat contra una base persistent ni sota càrrega/refresc concurrent. No s’ha cridat cap IA, perquè correspon a la Fase 5b.

## Fase 5c — Integració i seed de demo

- **Inici i fi:** 2026-11-28 21:05:33–21:07:47 +0100.
- **Fitxers creats/modificats:** modificats `backend/main.py` i `backend/seed.py`; creats `backend/seed_demo.py`, `backend/tests/test_seed_demo.py` i `backend/tests/test_static_frontend.py`; modificat `docs/junie-log.md`.
- **Decisions de disseny:** el frontend es munta a `/` amb `html=True` només si el directori existeix, després dels routers API i de `/api/health`. `backend.seed_demo` reutilitza el seed existent, crea intents i pistes només per als cinc comptes `student`, i identifica les dades simulades mitjançant un prefix en català a `ai_summary` per evitar duplicacions; les fallades inclouen directament tipus d’error i resums en català, sense cridar OpenAI. `--demo-passwords` és opt-in a les dues ordres seed i aplica `demo1234` als sis usuaris demo, inclosos els ja existents; per defecte continuen generant-se contrasenyes aleatòries.
- **Proves i resultat:** `.venv/bin/python -m unittest backend.tests.test_seed_demo backend.tests.test_static_frontend` passa (5 proves); `.venv/bin/python -m unittest discover -s backend/tests` passa (34 proves). Les dues ordres `python -m backend.seed --help` i `python -m backend.seed_demo --help` funcionen, i `git diff --check` passa.
- **No verificat:** no s’ha executat el seed de demo contra `codelab.db` ni contra una base desplegada per evitar modificar dades persistents; no s’ha cridat OpenAI. Les rutes estàtiques s’han provat amb el frontend local disponible.

## Fase 6 — Integració frontend amb API real

- **Fitxers modificats i línies:** `frontend/js/login.js` (4, 31–37); `frontend/js/student.js` (4, 10–14, 21–22, 38); `frontend/js/exercise.js` (4, 17–33, 60–61, 69–95, 105, 110–114, 134, 140); `frontend/js/teacher.js` (3, 6, 50–55, 83, 86–119); `docs/junie-log.md` (aquesta entrada).
- **Canvis:** mocks desactivats; eliminats els cinc camps de solució `ok`; camps de l’API i estats adaptats; accés de professor comprovat; files planes d’alumnes agrupades; alertes i errors renderitzats. La secció d’errors s’injecta des de `teacher.js`, sense canviar HTML.
- **Proves i resultat:** `python -m unittest discover` no s’ha pogut executar perquè `python` no és al `PATH`; `.venv/bin/python -m unittest discover` ha trobat 0 tests des de l’arrel; `.venv/bin/python -m unittest discover -s backend/tests` passa (34 tests). `git diff --stat` mostra només els quatre JS autoritzats i aquest log.
- **No verificat:** no s’ha executat el navegador, tal com s’ha demanat.
- **Fora d’abast per evitar conflictes:** no s’han modificat `teacher.html`, `api.js`, CSS ni `backend/`; tampoc s’han afegit diagnòstic ni `class-insight`, perquè els endpoints no existeixen.

## Fase 7 — Catàleg de 15 exercicis i mètriques per tema

- **Fitxers creats/modificats:** nous `backend/exercises/ex6_condicio_interval.json`–`ex15_ordre_creixent.json` i `backend/tests/test_exercise_catalog.py`; modificats `backend/seed.py`, `backend/seed_demo.py`, `backend/services/stats_service.py`, `backend/tests/test_attempts.py`, `backend/tests/test_seed_demo.py`, `backend/tests/test_dashboard.py`, `backend/tests/test_exercises_router.py` i aquest log.
- **Exercicis nous (títol — tema):** Dins de l'interval — `condicionals`; Producte fins a N — `bucles`; Afegir una bonificació i Intercanviar dos valors — `variables`; Suma d'una llista, Comptar ocurrències i Filtrar nombres parells — `llistes`; Cerca en una llista, Màxim d'una llista i Ordenar en ordre creixent — `algoritmes`.
- **Canvis:** el seed carrega els 15 exercicis per prefix numèric; el seed demo és idempotent, manté els patrons requerits i completa els primers nou exercicis de l'alumne 5. El dashboard preserva els camps existents i afegeix `by_concept`; `success_rate` és la fracció de complecions sobre el total de parelles alumne-exercici del tema i `students_done` suma les complecions per exercici. `concept` ja era present a cada exercici. No s'ha canviat l'esquema de BD ni els cinc JSON existents.
- **Proves i resultat:** `.venv/bin/python -m unittest discover -s backend/tests` passa (36 proves); valida els 15 JSON, runner, referències privades a les proves, seed/idempotència, privacitat i agregació per tema. `git diff --check` passa; `git status --short` mostra només fitxers dins de `backend/` i aquest log.
- **No verificat:** no s'ha executat el seed contra `codelab.db` ni s'ha provat una base persistent o un servei desplegat; la suite utilitza SQLite en memòria. No s'ha canviat cap dada persistent.
- **Fora d'abast:** no s'han modificat `backend/exercises/ex1_...json`–`ex5_...json`, cap fitxer fora de `backend/` excepte aquest log, ni cap fitxer de `frontend/`.

## Fase 8 — Llista d'exercicis agrupada per tema

- **Fitxers modificats i línies:** `frontend/js/student.js` (34–56); `docs/junie-log.md` (78–83).
- **Canvis:** grups en ordre fix, temes desconeguts al final, progrés `fets/total` per bloc i targetes existents en ordre d'API. Es conserven el progrés general, els clics i la lògica d'estat/intents; els capçals reutilitzen `h2` i `.subtitol` amb `grid-column` en línia, sense editar HTML/CSS.
- **Verificació:** `git diff --stat -- frontend/js/student.js docs/junie-log.md` mostra només aquests dos fitxers; el `git diff --stat` global inclou també canvis previs a `backend/` (9 fitxers versionats en total). El navegador no s'ha executat, tal com s'ha demanat.
- **No verificat:** no s'ha comprovat la presentació al navegador; la llista buida i el tractament d'error de l'API s'han deixat intactes per inspecció del codi.

## Fase 9 — Redisseny visual del dashboard docent

- **Fitxers modificats i línies:** `frontend/teacher.html` (13–133); `frontend/js/teacher.js` (1–696); `frontend/css/style.css` (s'ha retirat la importació remota a la línia 2 i s'han afegit estils de dashboard a 381–583); `docs/junie-log.md` (aquesta entrada).
- **Canvis:** capçalera amb logo existent, metadades en directe, KPI i progrés per tema, bloc destacat de suggeriment IA, segments, mapa de calor interactiu, errors, alertes i panell lateral accessible. Dades d'API es construeixen amb `textContent`/nodi DOM; s'han afegit esquelets, estats buits/error per bloc, refresc de BD cada 10 s sense solapament i càrrega/regeneració IA sota demanda amb timeout de 15 s. Afegida aparença clara/fosca amb `prefers-color-scheme`, estils responsius i fallback de fonts locals per ús offline.
- **Límits verificats en inspecció prèvia:** el backend actual no implementa `/api/dashboard/segments`, `/api/dashboard/class-insight` ni `/api/dashboard/students/{id}/diagnosis`; per tant, els segments es calculen des de `/students` en cas de 404, i IA/diagnòstic mostren el missatge de no disponibilitat. El fallback de diagnòstic presenta només el resum agregat de `/students`, sense fabricar una cronologia d'intents.
- **Verificació:** `git diff --stat` mostra només els quatre fitxers autoritzats (1003 insercions, 137 supressions); `git diff --check` passa. Inspecció/cerques confirmen que `teacher.js` no conté `innerHTML`/`insertAdjacentHTML`/`outerHTML` i que els tres fitxers frontend modificats no contenen URLs `http://` o `https://`. La cerca global només troba URLs de loopback a `frontend/js/api.js` i `frontend/js/exercise.js`, que no s'han modificat. `node --check` no s'ha pogut executar perquè `node` no està instal·lat. No s'ha executat el navegador, tal com s'ha demanat.
- **Fora d'abast:** no s'han modificat `backend/`, `frontend/js/api.js`, cap pàgina/JS d'alumne, ni altres recursos. S'han conservat el logo, les etiquetes de favicon, el control de rol, la gestió 401 de `apiFetch` i el botó de sortida.

## Fase 10 — Pantalla d'exercici i mascota Bit

- **Fitxers creats/modificats:** modificats `frontend/exercise.html` i `frontend/js/exercise.js`; creats `frontend/js/mascot.js`, `frontend/css/mascot.css` i `frontend/css/exercise.css`; modificat aquest log.
- **Canvis:** pantalla d'exercici reorganitzada en targetes responsives amb editor, resultat i pistes; conserva tots els IDs/classes funcionals, logo, favicon, botons, fluxos d'API i rols. Afegida mascota SVG inline amb estats temporals, bafarades pedagògiques curtes, silenci/reducció de moviment, ocultació persistent defensiva, despertador per activitat i llumetes de pistes actualitzades a partir del text visible del botó. `exercise.js` només rep ganxos de mascota per als estats d'enviament, resultat, error de xarxa i petició de pista.
- **Verificació:** `git diff --check` passa. `git diff --stat` mostra els tres fitxers versionats permesos (`docs/junie-log.md`, `frontend/exercise.html` i `frontend/js/exercise.js`; 86 insercions i 12 supressions); `git status --short` confirma que els únics fitxers nous no rastrejats són `frontend/js/mascot.js`, `frontend/css/mascot.css` i `frontend/css/exercise.css`. El diff de `exercise.js` només afegeix quatre ganxos de mascota. La inspecció confirma que `r.message`, `r.hint` i `error.message` passen per `esc()` abans d'inserir-se; HTML i CSS no contenen URLs externes. La cerca JS només troba els loopback preexistents a `api.js` i `exercise.js`; `mascot.js` no en conté.
- **No verificat:** no s'ha executat el navegador, tal com s'ha demanat; tampoc s'ha pogut executar `node --check` perquè `node` no està disponible.
- **Fora d'abast:** no s'han modificat `backend/`, `frontend/js/api.js`, `frontend/css/style.css` ni altres pàgines o scripts.

## Fase 11 — Desplaçaments de la mascota Bit

- **Fitxers modificats:** `frontend/js/mascot.js`, `frontend/css/mascot.css` i aquest log.
- **Canvis:** s'han afegit recorreguts per `content` (arc amb pirueta d'un màxim de 360°), `animant` (aproximació i salt amable) i `pista` (arribada al panell `#pistes`, amb salt curt de reserva). Les coordenades es calculen amb `getBoundingClientRect()`, es limiten al viewport i les destinacions eviten editor, botons, resultat i contingut de pistes. Un únic desplaçament pot estar actiu; un estat nou o el redimensionament retorna Bit al racó, i s'aplica un mínim de 2 s entre inicis. A mòbil es fa només un salt curt; amb `prefers-reduced-motion` no hi ha desplaçament. Es conserven els missatges d'ànim i no es llegeixen dades de l'API.
- **Durades:** celebració 2 s; ànim 1,5 s; viatge a pistes 3 s, amb 1,5 s al punt d'arribada. El retorn suau en una interrupció dura 220 ms; el salt mòbil dura 650 ms i el fallback de pistes 900 ms.
- **Verificació:** `git diff --stat -- frontend/js/mascot.js frontend/css/mascot.css docs/junie-log.md` mostra només aquests tres fitxers (257 insercions, 9 supressions); `git status --short` també els limita a aquests fitxers i `git diff --check` passa. Les cerques a `mascot.js` i `mascot.css` no troben `innerHTML` ni URLs externes; la mascota no consumeix dades de l'API. No s'ha executat el navegador; les trajectòries i el comportament amb resize s'han validat només per inspecció.
- **Fora d'abast:** no s'han modificat `exercise.js`, `exercise.html`, `exercise.css`, `style.css`, `api.js` ni `backend/`.

## Fase 12 — Maquetació d'exercici i mida de Bit

- **Fitxers modificats:** `frontend/css/exercise.css`, `frontend/css/mascot.css` i aquest log.
- **Canvis:** en escriptori (ample mínim 1000 px i alçada mínima 650 px), la pàgina ocupa `100dvh` sota la capçalera, amb enunciat lateral, editor flexible i targetes de resultat/pistes amb scroll intern; editor i botons resten visibles. Per sota de 900 px es manté la disposició d'una columna i el scroll de pàgina. Bit passa a una mida CSS variable de 96–120 px i a marges de repòs de 5vw/6vh; el contenidor reserva espai perquè no cobreixi l'àrea de treball. Els trajectes JS existents parteixen i tornen a la posició mesurada de l'SVG i no han requerit canvis.
- **Verificació:** `git diff --stat` i `git status --short` mostren només els tres fitxers permesos; `git diff --check` passa. No hi ha URLs externes a `exercise.html`, `exercise.css`, `mascot.css` ni `mascot.js`, i no s'ha afegit HTML dinàmic. A `1280×720` i `1366×768` s'aplica el layout `100dvh`; les alçades de l'editor/resultat/pistes són flexibles amb `min-height: 0` i scroll intern, mentre el `min-height` en px de l'editor només s'aplica fora del breakpoint d'escriptori. El `innerHTML` preexistent de `exercise.js` no s'ha modificat: els missatges lliures passen per `esc()` i els comptadors provenen de camps enters de l'API.
- **No verificat:** no s'ha executat el navegador, així que no s'ha confirmat visualment el comportament del scroll als dos viewports.
- **Fora d'abast:** no s'han modificat `exercise.html`, `exercise.js`, `mascot.js`, `style.css`, `api.js`, altres pàgines ni `backend/`.

## Fase 13 — Diagnòstic d'IA del dashboard (parada 1)

- **Fitxers creats/modificats:** creat `docs/dashboard-ai-diagnosis.md` i afegit aquest registre. Cap fitxer de codi modificat.
- **Diagnòstic:** el frontend crida `GET /api/dashboard/class-insight`, absent del router; `apiFetch` rebutja el 404 i `loadInsight()` mostra «La IA no està disponible ara mateix». També falten `/segments` i `/students/{id}/diagnosis`; els formats esperats, els fallbacks i la feina pendent consten a l'informe.
- **Dades/configuració:** `codelab.db` consultada només lectura: 37 intents d'alumnes, 17 amb `error_type` no nul, 17 amb `ai_summary` no nul i 2 alumnes stuck; 33 intents són del seed demo (13 amb cadascun dels dos camps). `OPENAI_API_KEY` és present segons una comprovació booleana; no s'ha llegit ni registrat el valor.
- **Verificació:** `.venv/bin/python -m unittest discover -s backend/tests` passa (36 proves, 13,826 s).
- **No verificat / fora d'abast:** no s'han fet crides HTTP als endpoints absents ni crides reals a OpenAI; no s'ha modificat codi ni s'ha tocat `frontend/`. Aturada en acabar la parada 1, a l'espera de revisió abans de continuar.

## Fase 14 — Segments i insight per regles (parada 2)

- **Fitxers modificats:** `backend/services/stats_service.py`, `backend/routers/dashboard_router.py`, `backend/tests/test_dashboard.py` i aquest log.
- **Canvis:** afegits `get_segments()` i `GET /api/dashboard/segments`, limitat a `require_teacher`, ordenat per `student_id` i basat en exercicis fets/encallats, intents i pistes. `support` té prioritat; `challenge` aplica ≥3 fets, mitjana d'intents ≤1,5 i mitjana de pistes ≤1; els altres són `progress`. Les raons són frases breus en català.
- **Insight de reserva:** `build_rule_based_insight(stats)` prioritza les alertes, deriva `evidence` de la mateixa alerta i el títol d'overview, i suggereix una activitat de 2 minuts; sense alertes usa l'exercici més difícil i, sense dades, informa que encara no n'hi ha prou. Inclou el suggeriment de `range()` per `off_by_one`.
- **Verificació:** les proves dirigides van reproduir primer el 404 i la manca de funció; després `.venv/bin/python -m unittest discover -s backend/tests` passa (40 proves, 13,842 s), incloent-hi 403 d'alumne, ordenació, classificació, dades buides, privacitat i evidència.
- **No verificat / fora d'abast:** no s'han fet crides reals a OpenAI. Encara no s'han creat `class-insight`, `diagnosis`, la cache ni els seus límits (parada 3); `teacher.js` continua intacte (parada 4). Aturada en acabar la parada 2, pendent de revisió.

## Fase 15 — Serveis d'IA i endpoints del dashboard (parada 3)

- **Fitxers modificats:** `backend/services/ai_service.py`, `backend/routers/dashboard_router.py`, `backend/tests/test_ai_service.py`, `backend/tests/test_dashboard_ai.py` i aquest log.
- **Canvis:** afegits `summarize_class_pattern(stats)` amb entrada filtrada a agregats, JSON estricte en català, prohibició de solucions, timeout de 10 s i validació; `diagnose_student(history)` limita el codi als tres últims intents amb delimitadors aleatoris i valida el patró i els camps de sortida. Sense clau, resposta invàlida o error, els serveis retornen reserva segura.
- **Endpoints:** creats `GET /api/dashboard/class-insight` i `GET /api/dashboard/students/{id}/diagnosis`, protegits per `require_teacher`; inclouen les formes sol·licitades, evidence calculada des d'`/alerts`, `based_on_attempts`, source, 404 i fallback sense 500. Cache per hash de dades durant 60 s; `?refresh=1` s'accepta com a màxim cada 10 s per docent (429 si se supera). La diagnosi retorna cronologia sense codi.
- **Verificació:** `.venv/bin/python -m unittest discover -s backend/tests` passa (51 proves, 13,901 s). Les proves mockegen OpenAI i validen esquemes, cache/TTL, límit de refresh, fallbacks, evidència, permisos, 404 i privacitat.
- **No verificat / fora d'abast:** no s'ha fet cap crida real a OpenAI; el cache i el límit són locals al procés i no se n'ha verificat el comportament amb múltiples workers. `frontend/js/teacher.js` no s'ha modificat: el distintiu per `source` queda per a la parada 4.

## Fase 16 — Distintiu de font al dashboard docent (parada 4)

- **Fitxers modificats en aquesta parada:** `frontend/js/teacher.js` i aquest log.
- **Canvis:** a `renderInsight()`, `source === "rules"` mostra «Suggeriment (regles) · tu decideixes» i afegeix discretament «IA no connectada» a les metadades; la resta manté «Suggeriment IA · tu decideixes». Els literals s'escriuen amb `textContent`.
- **Verificació:** `.venv/bin/python -m unittest discover -s backend/tests` passa (51 proves, 13,909 s); `git diff --check` passa. El diff de `teacher.js` afegeix només cinc línies a `renderInsight()`.
- **No verificat / fora d'abast:** no s'ha executat el navegador; no s'han canviat HTML, CSS, `api.js` ni cap altre fitxer de frontend.