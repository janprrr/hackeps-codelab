# Registre d'ús d'agents (JetBrains Air)

## Fase 1: Esquelet del backend
- **Agent:** Junie (model Lite) a JetBrains Air
- **Durada:** 3 min 28 s
- **Tasca:** crear l'estructura del projecte i implementar `config.py`, `database.py`, `models.py` i `main.py` amb `GET /api/health`
- **Context donat:** `AGENTS.md` i `PROJECT_SPEC.md`

### Què ha fet l'agent
- Ha llegit `PROJECT_SPEC.md` i `AGENTS.md` abans de començar
- Ha creat l'esquelet de `backend/` (routers, serveis, JSON d'exercicis) i `docs/`
- Ha implementat la configuració `.env`, SQLite amb `get_db`, els 5 models i la creació de taules a l'inici
- Ha detectat i corregit ell mateix un error de tipus a `Attempt` (anotacions de `datetime` i camps opcionals)
- Ha verificat `/api/health` i la creació de taules, i s'ha aturat sense començar la Fase 2

### Què hem corregit nosaltres
- **Ha creat `frontend/`** (10 fitxers), que és responsabilitat d'un altre equip: l'hem eliminat abans del commit per evitar conflictes
- **`.gitignore` malformat** (`.idea/.idea/`): corregit a mà
- **`.env.example` modificat:** revisat que no contingués cap clau
- **Prompt massa ampli:** hem afegit a `AGENTS.md` la regla de tocar només `backend/`

### Verificació humana
- Revisió del diff abans del commit
- Prova manual: `uvicorn backend.main:app --reload` i `GET /api/health` → `{"status": "ok"}`
- Commit a la branca `feat/skeleton` i Pull Request a `main`

Codi original i corregit de l'ex. 1: fallava / passava
GET /api/exercises: ex. 1 done
Ex. 5 amb bucle infinit: "El codi ha trigat massa" (~5 s), servidor operatiu
Cap resposta exposa expected

### Lliçó apresa
Cal delimitar l'abast de cada prompt als fitxers que li toquen; l'agent tendeix a omplir tot el que veu a l'especificació.