# PROJECT_SPEC.md — HackEPS · JetBrains "No code / Low code"

> Document per als agents de JetBrains Air. Llegeix-lo sencer abans de programar. Treballa **per fases** i espera revisió humana entre fases.

## 1. Context
Eina per ensenyar programació **sense escriure codi des de zero**. L'alumne rep un programa amb un error, el corregeix, i el sistema el valida amb tests. El professor veu un dashboard amb on s'encalla la classe.

**Principis (puntuen al jurat):**
- Ensenyar, no resoldre: **mai** es dona la solució; només pistes per nivells (1-3).
- El professor és al bucle: el dashboard dona dades, no decisions.
- La classe és la unitat: patrons d'error compartits entre alumnes.

## 2. Stack i decisions
- Backend: **Python 3.11+, FastAPI, SQLite (SQLAlchemy)**
- Frontend: **HTML + CSS + JavaScript** (sense framework), servit per FastAPI com a fitxers estàtics
- Exercicis dels alumnes: **Python** (execució amb `subprocess`)
- Validació: **tests per exercici** decideixen si està bé. La IA **no** decideix l'aprovat.
- IA (OpenAI): només per **classificar el tipus d'error d'un intent fallit** i generar un resum per al professor. Les **pistes són predefinides** (escrites a mà als JSON dels exercicis).
- Login: alumnes i professor (token de sessió simple)
- Demo: 1 professor, 5 alumnes, 5 exercicis
- Clau d'OpenAI només a `.env`, mai al repo

## 3. Estructura de fitxers

```
hackeps-codelab/
├── .env                      # NO al repo
├── .env.example
├── .gitignore
├── README.md
├── PROJECT_SPEC.md
├── requirements.txt
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── auth.py
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── auth_router.py
│   │   ├── exercises_router.py
│   │   ├── attempts_router.py
│   │   ├── hints_router.py
│   │   └── dashboard_router.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── runner.py
│   │   ├── ai_service.py
│   │   └── stats_service.py
│   ├── seed.py
│   └── exercises/
│       ├── ex1_bucle_off_by_one.json
│       ├── ex2_assignacio_vs_comparacio.json
│       ├── ex3_condicio_invertida.json
│       ├── ex4_variable_no_inicialitzada.json
│       └── ex5_bucle_infinit.json
├── frontend/
│   ├── index.html            # login
│   ├── student.html          # llista d'exercicis
│   ├── exercise.html         # editor + pistes + resultat
│   ├── teacher.html          # dashboard
│   ├── css/style.css
│   └── js/
│       ├── api.js            # fetch wrapper + token
│       ├── login.js
│       ├── student.js
│       ├── exercise.js
│       └── teacher.js
└── docs/
    └── agents-log.md         # captures i registre d'ús d'agents (puntua)
```

## 4. Fitxer per fitxer (responsabilitat)

**Backend**
- `config.py`: carrega `.env` (`OPENAI_API_KEY`, `DB_URL`, `OPENAI_MODEL`).
- `database.py`: engine SQLite, `SessionLocal`, `get_db()`.
- `models.py`: models SQLAlchemy (secció 5).
- `schemas.py`: models Pydantic d'entrada/sortida.
- `auth.py`: hash de contrasenyes, creació/validació de token, dependències `current_user` i `require_teacher`.
- `main.py`: crea l'app, `create_all`, inclou routers, munta `frontend/` com a estàtic, CORS.
- `seed.py`: crea 1 professor, 5 alumnes, carrega exercicis dels JSON i **genera intents simulats** per al demo (distribució realista: 2-3 exercicis amb error comú).
- `services/runner.py`: executa el codi de l'alumne amb els tests (secció 6).
- `services/ai_service.py`: crida OpenAI per classificar errors (secció 7).
- `services/stats_service.py`: agregacions pel dashboard (secció 8).
- `routers/*`: endpoints de la secció 8.

**Frontend**
- `api.js`: `apiFetch(path, opts)` amb header `Authorization`, gestió de 401 (torna al login).
- `index.html` + `login.js`: formulari login; redirigeix segons rol.
- `student.html` + `student.js`: llista dels 5 exercicis amb estat (pendent / fet / intents).
- `exercise.html` + `exercise.js`: enunciat, `<textarea>` amb el codi a corregir, botó "Executar", resultat (tests passats/fallats, sense revelar la solució), botó "Demanar pista" (mostra el següent nivell, màx. 3).
- `teacher.html` + `teacher.js`: dashboard (secció 9).
- `style.css`: estil net, colors semàfor al dashboard (verd/groc/vermell).

## 5. Base de dades (SQLite)

| Taula | Camps |
|---|---|
| `users` | id, username (únic), password_hash, role (`student`/`teacher`), full_name |
| `sessions` | token, user_id, created_at |
| `exercises` | id, slug, title, description, concept, buggy_code, tests_json, hints_json, error_types_json |
| `attempts` | id, user_id, exercise_id, submitted_code, passed (bool), tests_passed, tests_total, error_type (nullable), ai_summary (nullable), hints_used_at_time, created_at |
| `hint_usage` | id, user_id, exercise_id, level (1-3), created_at |

## 6. Format d'un exercici (JSON)

```json
{
  "slug": "ex1_bucle_off_by_one",
  "title": "Suma fins a N",
  "concept": "bucles",
  "description": "Aquesta funció hauria de sumar els números de 1 a n, però no ho fa bé. Troba l'error.",
  "buggy_code": "def suma(n):\n    total = 0\n    for i in range(1, n):\n        total += i\n    return total\n",
  "function_name": "suma",
  "tests": [
    {"args": [3], "expected": 6},
    {"args": [5], "expected": 15},
    {"args": [1], "expected": 1}
  ],
  "hints": {
    "1": "Mira què passa amb l'últim valor del bucle.",
    "2": "Comprova fins on arriba `range(1, n)`.",
    "3": "`range` no inclou el valor final. Què hauries de posar-hi?"
  },
  "error_types": ["off_by_one", "other"]
}
```
(Els agents generen els 5 exercicis; **l'equip els revisa** i valida les pistes.)

`runner.py`:
- Escriu el codi + un harness en un fitxer temporal, executa amb `subprocess.run([sys.executable, file], timeout=5, capture_output=True)`.
- Compara resultat amb `expected` per cada test. Retorna `{passed, tests_passed, tests_total, error_message}`.
- Gestiona timeout (bucle infinit) i excepcions sense petar el servidor.
- No exposar mai el codi correcte ni els `expected` al client.

## 7. Servei d'IA (`ai_service.py`)
Tres funcions. L'IA **mai** dona la solució ni codi corregit (ho ha de prohibir el prompt). Si OpenAI falla, l'intent es desa igualment amb `error_type = "unknown"`.

1. `classify_error(...)` — es crida **només quan l'intent falla** (assumpció: confirmar amb l'equip).
   - Entrada: enunciat, `buggy_code`, codi enviat, tests fallats, llista `error_types` de l'exercici.
   - Sortida JSON estricte: `{"error_type": "...", "summary": "1 frase per al professor"}`.
2. `diagnose_student(...)` — **diagnòstic multi-pas amb memòria**.
   - Entrada: **historial d'intents** de l'alumne en aquell exercici (codi, error_type, hora) + pistes ja usades.
   - Sortida JSON: `{"pattern": "repeteix el mateix error / canvia d'error / progressa", "likely_cause": "...", "suggested_focus": "..."}`.
   - Es calcula **sota demanda** (cache en memòria 60 s), **no** es desa a BD. `attempts.ai_summary` només guarda el resum de `classify_error`. **No** es mostra a l'alumne.
3. `summarize_class_pattern(...)` — **patró de classe**.
   - Entrada: dades agregades per exercici (distribució d'`error_type`, taxa d'èxit, pistes mitjanes), mai codi complet d'alumnes.
   - Sortida JSON: `{"insight": "7 de 10 confonen = i ==", "suggestion": "reexplicar X demà"}`. És un **suggeriment**: el professor decideix.
   - Cache de 60 s per no cridar l'API a cada refresc del dashboard.

## 8. API

| Mètode | Ruta | Rol | Funció |
|---|---|---|---|
| POST | `/api/auth/login` | tots | retorna token + rol |
| GET | `/api/exercises` | alumne | llista amb estat de l'alumne |
| GET | `/api/exercises/{id}` | alumne | enunciat + buggy_code (sense tests ni solució) |
| POST | `/api/attempts` | alumne | `{exercise_id, code}` → executa, desa, classifica si falla |
| POST | `/api/hints` | alumne | `{exercise_id}` → següent nivell (1-3), ho registra |
| GET | `/api/dashboard/overview` | professor | taxa d'èxit per exercici, intents mitjans, pistes mitjanes |
| GET | `/api/dashboard/students` | professor | per alumne i exercici: estat, intents, pistes |
| GET | `/api/dashboard/errors` | professor | distribució de `error_type` per exercici |
| GET | `/api/dashboard/alerts` | professor | patrons: "X de N alumnes fallen el mateix error" (càlcul directe a BD) |
| GET | `/api/dashboard/students/{id}/diagnosis?exercise_id=` | professor | diagnòstic multi-pas d'un alumne (`diagnose_student`) |
| GET | `/api/dashboard/class-insight` | professor | resum IA del patró de classe (`summarize_class_pattern`) |

## 9. Dashboard del professor
- Targetes: **taxa d'èxit per exercici**, **exercici més difícil**.
- Taula alumne × exercici amb colors semàfor (fet / en curs / encallat).
- Gràfic de barres d'errors més comuns per exercici (pot ser CSS pur o Chart.js via CDN).
- Bloc **"Suggeriment de la IA"** (de `class-insight`), clarament marcat com a suggeriment.
- Clic en un alumne → **diagnòstic** (`pattern`, `likely_cause`) i historial d'intents.
- Bloc d'alertes: "11 de 24 fallen `off_by_one` a l'exercici 1". Dona **dades**, no decisions.
- Auto-refresc cada 5 s.

## 10. Guia de setup (Jan, PyCharm Pro)

1. **Actualitza PyCharm** a l'última versió.
2. `Settings → Plugins → Marketplace` → instal·la **JetBrains Air** i reinicia.
3. Obre Air i connecta un agent (**Claude** o **Junie Lite**, gratis). Si en vols dos per comparar, connecta'n dos.
4. Crea el repo a GitHub, clona'l i obre'l a PyCharm.
5. Terminal:
   ```
   python -m venv .venv
   source .venv/bin/activate        # Windows: .venv\Scripts\activate
   pip install fastapi "uvicorn[standard]" sqlalchemy openai python-dotenv pydantic
   pip freeze > requirements.txt
   ```
6. Crea `.env.example` (i copia a `.env`):
   ```
   OPENAI_API_KEY=
   OPENAI_MODEL=gpt-4o-mini
   DB_URL=sqlite:///./codelab.db
   ```
7. `.gitignore`: `.env`, `.venv/`, `*.db`, `__pycache__/`
8. Arrencar: `uvicorn backend.main:app --reload` → `http://localhost:8000`
9. Carregar dades de demo: `python -m backend.seed`
10. Git: una branca per persona; PRs petites.

## 11. Pla de treball per als agents (fases, amb revisió humana entre cada una)

1. **Fase 1 — Esquelet**: estructura de carpetes, `config`, `database`, `models`, `main.py` amb `/api/health`.
2. **Fase 2 — Auth + exercicis**: `auth.py`, login, `exercises_router`, `seed.py` amb usuaris i els 5 JSON.
3. **Fase 3 — Intents**: `runner.py` + `attempts_router` (sense IA encara) + tests unitaris del runner.
4. **Fase 4 — Pistes i IA**: `hints_router`, `ai_service.py`, integració a `attempts_router`.
5. **Fase 5 — Dashboard backend**: `stats_service.py` + `dashboard_router`.
5b. **Fase 5b — IA avançada**: `diagnose_student` i `summarize_class_pattern` + endpoints corresponents.
6. **Fase 6 — Frontend** (l'equip de frontend, amb agents): pantalles alumne i dashboard consumint l'API.
7. **Fase 7 — Dades simulades al seed + polit UX.**

**Multi-agent (punt extra al jurat):** agent A → backend (fases 1-5); agent B → frontend (fase 6) contra l'API de la secció 8. Pots també fer que 2 agents resolguin la mateixa fase i comparar-ne el resultat. Guarda captures i apunta a `docs/agents-log.md` què ha fet cada agent i **què heu corregit vosaltres**.

## 12. Regles per a l'agent
- Segueix l'estructura i l'API d'aquest document; no canviïs noms sense avisar.
- Codi simple i comentat; res de sobre-enginyeria.
- Mai hardcodejar la clau d'OpenAI.
- Mai retornar tests, solucions o `expected` al client.
- En acabar cada fase: llista què has fet i què cal revisar. **No passis a la següent fase fins que s'aprovi.**
