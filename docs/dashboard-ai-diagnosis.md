# Diagnòstic del suggeriment d'IA al dashboard

## Abast i mètode

Diagnòstic estàtic de `frontend/js/teacher.js`, `backend/routers/dashboard_router.py`, `backend/services/stats_service.py`, `backend/services/ai_service.py`, `backend/config.py` i `backend/models.py`, contrastat amb `PROJECT_SPEC.md` (seccions 7–9) i `docs/integration-report.md`. Els recomptes de la base local `codelab.db` s'han consultat en mode només lectura. De la configuració d'OpenAI només s'ha comprovat si la clau és present; el seu valor no s'ha llegit ni registrat.

## Rutes del dashboard cridades per `teacher.js`

Totes les crides són `GET` mitjançant `apiFetch`. Les quatre rutes implementades depenen de `require_teacher`; les tres absents no tenen ara cap comprovació de rol perquè no hi ha cap endpoint registrat.

| Ruta | Estat al backend i resposta actual | Ús al frontend |
|---|---|---|
| `/api/dashboard/overview` | Existeix a `dashboard_router.py` (`dashboard_overview`, `require_teacher`). Retorna un objecte `{exercises, by_concept, hardest_exercise_id}`. `exercises` conté files amb `exercise_id`, `title`, `concept`, `students_total`, `students_done`, `success_rate`, `avg_attempts`, `avg_hints`; `by_concept` agrega `concept`, `exercises_total`, `success_rate` i `students_done`. | `loadDashboard()` valida que `exercises` sigui una llista; KPI, progrés per tema i mapa de calor consumeixen aquestes dades. |
| `/api/dashboard/students` | Existeix (`dashboard_students`, `require_teacher`). Retorna una llista plana per parella alumne–exercici: `student_id`, `full_name`, `exercise_id`, `status`, `attempts`, `hints_used`, `last_error_type`. Els estats són `pending`, `in_progress`, `stuck` i `done`. | Valida una llista; alimenta el mapa, els KPI, el fallback de segments i la cronologia agregada de reserva. |
| `/api/dashboard/errors` | Existeix (`dashboard_errors`, `require_teacher`). Retorna una llista `{exercise_id, counts: {error_type: count}}`, comptant intents fallits amb `error_type` no nul d'alumnes. | Valida una llista i construeix el gràfic d'errors. |
| `/api/dashboard/alerts` | Existeix (`dashboard_alerts`, `require_teacher`). Retorna una llista `{exercise_id, error_type, students_affected, students_total}`; exclou `unknown` i `other` i aplica el llindar de cobertura configurat al servei. | Valida una llista i construeix les frases de les alertes amb aquestes dades i el títol de l'exercici de `/overview`. |
| `/api/dashboard/segments` | **No existeix** al router actual. La crida actual rep 404. | Si hi ha 404 i `/students` ha funcionat, calcula els grups al client; altres errors mostren l'estat d'error dels tres blocs. |
| `/api/dashboard/class-insight` (opcionalment `?refresh=1`) | **No existeix** al router actual. La crida actual rep 404. | Es carrega en obrir el dashboard; el botó «Regenerar» afegeix `?refresh=1`. Qualsevol rebuig de `apiFetch` arriba al `catch` i mostra «La IA no està disponible ara mateix». |
| `/api/dashboard/students/{id}/diagnosis?exercise_id=N` | **No existeix** al router actual. | Es crida en obrir el panell lateral d'un alumne. El `catch` conserva la cronologia agregada local i mostra «Diagnòstic IA no disponible». |

L'estat HTTP 401 és especial a `apiFetch`: elimina el token i redirigeix a `index.html` en lloc de llançar un error ordinari. Els 403, 404 i 5xx sí que es rebutgen com a `Error NNN`.

## Contractes que espera la UI per als tres endpoints absents

### `class-insight`

La resposta que s'ha de construir per al contracte de la tasca és `{insight, suggestion, suggested_activity, evidence, based_on_attempts, generated_at, cached, source}`; cada element d'`evidence` pot contenir `exercise_id`, `exercise_title`, `error_type`, `students_affected` i `students_total`. El codi actual renderitza `insight` (o un text neutre si és falsy), `suggestion`, `suggested_activity` (text o objecte amb `title`/`description`), `evidence`, `based_on_attempts` i `generated_at` (amb alternatives `created_at`/`updated_at`). Les evidències poden ser etiquetes textuals o objectes amb `exercise_id`/`exerciseId`, `error_type`, `students_affected` i `students_total`; el títol es resol des de `/overview`. `source` i `cached` encara no es llegeixen al frontend.

La UI mostra «La IA no està disponible ara mateix» si la petició falla (incloent-hi 404, 403, 5xx i error de xarxa), si `apiFetch` no retorna un objecte, si el JSON no es pot parsejar o si passen 15 segons. **No** valida camps obligatoris dins d'un objecte: un objecte amb propietats absents no activa l'error; mostra el text neutre d'insight i/o evidències buides. En cas de 401, `apiFetch` inicia la redirecció a login.

### `segments`

La UI només valida que la resposta sigui una llista. Cada element s'espera amb `student_id`, `full_name`, `segment` (`support`, `progress` o `challenge`), `reasons` (llista), `exercises_done` i `exercises_stuck`; es fan servir per construir targetes i obrir el diagnòstic. Si `/segments` retorna 404 i `/students` ha funcionat, el frontend agrupa les files planes i aplica aquestes regles: `support` si hi ha algun `status === "stuck"`; `challenge` amb almenys 3 exercicis fets, mitjana d'intents per exercici fet ≤ 1,5 i mitjana de pistes ≤ 1; la resta són `progress`. Un 403, 5xx, resposta no llista o error de xarxa no activa aquest fallback i deixa els blocs en estat d'error.

### `students/{id}/diagnosis`

El contracte sol·licitat és `{student_id, full_name, exercise_id, exercise_title, attempts, diagnosis, generated_at, source}`; `attempts` és una llista de `{n, passed, error_type, hints_used_at_time, created_at}` i `diagnosis` és `null` o `{pattern, likely_cause, suggested_focus, teacher_question}`, amb `pattern` entre `repeteix_error`, `canvia_error` i `progressa`. La UI només comprova que la resposta sigui un objecte. Si `diagnosis` és truthy, renderitza `attempts` i els quatre camps del diagnòstic; si és absent o nul, mostra la cronologia agregada de `/students` i «Diagnòstic IA no disponible». Un 404, 403, 5xx, error de xarxa o resposta no objecte també acaba en aquesta cronologia agregada i missatge. `source` i les metadades de l'objecte no s'utilitzen encara.

## Dades de demo i configuració d'IA

`Attempt` desa `submitted_code`, `passed`, `error_type` nullable, `ai_summary` nullable, `hints_used_at_time` i `created_at`; `HintUsage` desa cada pista. `seed_demo.py` defineix 5 alumnes i un pla de 33 intents: 13 fallits amb `error_type` i `ai_summary` no nuls i 20 superats. El pla deixa l'alumne 4 amb tres fallades i dues pistes a l'exercici 5; segons `get_students()`, això el marca `stuck`.

La consulta només lectura a la base local actual `codelab.db` dona 37 intents d'alumnes, 17 amb `error_type` no nul i 17 amb `ai_summary` no nul; 33 intents estan identificats com a seed demo (13 amb cadascun d'aquests camps). Aplicant exactament la regla de `get_students()` —almenys tres fallades, dues pistes o més i cap intent superat en aquell exercici— hi ha 2 alumnes stuck. La diferència respecte al pla seed correspon a intents addicionals presents a la base local; no s'han inspeccionat ni mostrat els codis enviats.

La configuració efectiva té `OPENAI_API_KEY` **presenta** (s'ha consultat únicament `bool(OPENAI_API_KEY)`, sense revelar-ne el valor). `ai_service.py` només implementa `classify_error`: sense clau retorna `{error_type: "unknown", summary: null}`; davant d'una excepció d'OpenAI també retorna aquesta classificació de reserva. Fa servir timeout de 10 s i validació JSON. No existeixen encara `summarize_class_pattern()` ni `diagnose_student()`; tenir clau no pot evitar el 404 actual de `class-insight`.

## Verificació i límits d'aquesta parada

- La lectura del router i les crides del frontend confirma quines rutes estan registrades; la base de dades s'ha consultat en mode només lectura.
- No s'han fet peticions HTTP als endpoints absents ni crides reals a OpenAI.
- `.venv/bin/python -m unittest discover -s backend/tests`: 36 proves passades (13,826 s).

## Causa arrel i feina pendent

**Causa arrel:** `teacher.js` demana `GET /api/dashboard/class-insight`, però `dashboard_router.py` no registra aquesta ruta; `apiFetch` rep 404 i `loadInsight()` captura l'error i mostra el missatge de no disponibilitat. La clau d'OpenAI és present, però només s'utilitza pel classificador d'intents; no hi ha servei ni endpoint de resum de classe. També falten els endpoints de segments i diagnòstic.

**Cal construir:** `GET /api/dashboard/segments` amb regles i ordenació per `student_id`; `build_rule_based_insight(stats)` i l'evidència consistent amb `/alerts`; `summarize_class_pattern(stats)` amb entrada agregada sense codi d'alumnes, timeout/schema/validació i fallback a regles; `diagnose_student(history)` amb entrada limitada a l'historial requerit, delimitadors aleatoris per al codi no fiable i sortida pedagògica validada; els endpoints `class-insight` i `students/{id}/diagnosis` amb autorització de professor, 404 per recursos absents, cache per hash durant 60 s, límit de refresh, fallades IA sense 500 i respostes sense dades prohibides; proves mockejades per formes, cache, permisos, fallback, evidència i privacitat. L'únic canvi de frontend previst queda per a la parada 4: distintiu diferent per `source === "rules"`, conservant l'escapament.