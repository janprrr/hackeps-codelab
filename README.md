# HackEPS Codelab

**Aprendre programació llegint i arreglant codi, no escrivint-lo des de zero. Amb el professor al bucle.**

Projecte per al repte *No code / Low code* de JetBrains (HackEPS). L'alumne rep programes petits amb un error i els ha d'arreglar; una IA ajuda **el professor** a veure on s'encalla la classe, sense fer la feina per ningú.

---

## La idea

La majoria d'eines d'IA educativa són un xat 1:1 amb l'alumne, com si el professor no existís. Nosaltres hem partit de la pregunta contrària: **com fem que el professor sigui millor professor?**

| Qui | Què fa | Què fa la IA |
|---|---|---|
| **Alumne** | Rep un programa amb un error i el corregeix. Demana pistes si s'encalla. | No dona mai la solució. Els **tests** decideixen si està bé; les pistes són **predefinides**. |
| **Professor** | Veu a un cop d'ull qui necessita suport, a qui pot empènyer més i què reexplicar demà. | Detecta patrons i **proposa**. El professor decideix. |

### Principis de disseny

- **Ensenyar, no resoldre.** Cap resposta d'alumne conté tests, valors esperats, solucions ni el tipus d'error. Els missatges de la mascota són d'ànim i mai revelen res.
- **La classe és la unitat.** El dashboard agrega: «3 de 5 alumnes confonen el límit del bucle a *Suma fins a N*».
- **La IA suggereix, el professor decideix.** Tot el que ve de la IA va marcat com a *Suggeriment IA · tu decideixes*, amb les evidències que el justifiquen, i hi ha una versió de reserva per regles si la IA no està disponible.
- **El professor revisa abans de publicar.** Els exercicis generats amb IA a partir dels apunts són esborranys fins que el professor els publica.

---

## Funcionalitats

### Alumne
- Login i llista de **15 exercicis agrupats per 5 temes**: condicionals, bucles, variables, llistes i algoritmes.
- Pantalla d'exercici amb editor, resultat i **3 nivells de pista** (cal intentar-ho primer abans de demanar-ne).
- Validació amb **tests executats al servidor**: l'alumne només veu «El test 2 ha fallat», mai què s'esperava.
- **Bit**, una mascota discreta que reacciona (ànim en fallar, celebració en encertar, pista) amb animacions suaus. Respecta `prefers-reduced-motion` i es pot amagar.
- Interfície multi-idioma.

### Professor
- **KPI de classe**: taxa d'èxit, alumnes encallats, exercici més difícil, progrés per tema.
- **Suggeriment de la IA**: patró de classe, suggeriment per a la propera sessió i activitat de 2 minuts, amb **evidències** clicables i hora de generació.
- **Tres perfils d'alumne**: necessiten suport · en progrés · preparats per més repte, amb els motius.
- **Mapa de calor** alumne × exercici, agrupat per tema.
- **Diagnòstic per alumne**: línia de temps d'intents, patró (repeteix l'error / canvia d'error / progressa), causa probable i una **«Pregunta per fer-li»** per fer pensar l'alumne.
- **Distribució d'errors** i alertes de patrons compartits.
- **Pujar apunts** (`.txt`, `.md`, `.py`, `.pdf`, màx. 2 MB) i **generar exercicis amb IA** com a esborranys que el professor revisa, edita, publica o descarta.

---

## Com usem la IA (i com evitem que faci la feina)

| Funció | Entrada | Sortida | Notes |
|---|---|---|---|
| Classificar l'error d'un intent fallit | Enunciat, codi enviat, índexs dels tests fallats | `error_type` + resum d'una frase per al professor | Només quan l'intent falla, en segon pla. Mai arriba a l'alumne. |
| Diagnosticar un alumne | Historial d'intents i pistes | Patró, causa probable, focus i pregunta per al professor | Sota demanda, amb memòria de l'historial. |
| Resumir el patró de classe | **Només dades agregades** | Insight, suggeriment, activitat | Les evidències les calcula el codi, no la IA, perquè no pugui inventar xifres. |
| Generar exercicis dels apunts | Text del material | Esborranys validats | El professor els publica. Un esborrany no és visible per als alumnes. |

Salvaguardes:
- Sortida **JSON estricta** i validada; si falla, es cau a un valor segur (`unknown` / versió per regles). **Mai un 500.**
- El codi d'alumne es tracta com a **dada no fiable** (delimitador aleatori) per resistir injeccions de prompt. Ho hem provat.
- Els prompts prohibeixen donar solucions o codi corregit.
- Cache de 60 s i límit de regeneració per estalviar crides.
- Els endpoints del professor són **només per a professor** (`require_teacher`).

---

## Arquitectura

```
┌────────────────────┐     ┌──────────────────────────┐     ┌─────────────┐
│ Frontend           │     │ Backend (FastAPI)        │     │ OpenAI API  │
│ HTML + CSS + JS    │◄───►│  routers  → services     │◄───►│ (classifica,│
│ (sense framework)  │     │  runner (subprocess)     │     │  resumeix,  │
│ servit per FastAPI │     │  SQLite (SQLAlchemy)     │     │  genera)    │
└────────────────────┘     └──────────────────────────┘     └─────────────┘
```

**Stack:** Python 3.9+, FastAPI, SQLAlchemy + SQLite, OpenAI, pypdf · HTML/CSS/JavaScript pur.

```
backend/
  main.py              # app, routers i frontend estàtic
  auth.py              # contrasenyes amb hash, tokens de sessió, rols
  models.py            # users, sessions, exercises, attempts, hint_usage, materials, drafts...
  routers/             # auth, exercises, attempts, hints, dashboard, materials, drafts
  services/            # runner, ai_service, stats_service, exercise_generator, ...
  exercises/           # 15 exercicis en JSON (codi amb error, tests, pistes)
  seed.py, seed_demo.py
  tests/               # 85 proves (amb OpenAI simulat)
frontend/
  index.html, student.html, exercise.html, teacher.html
  js/, css/, img/
docs/
  agents-log.md        # registre d'ús dels agents
```

---

## Posar-ho en marxa

**Requisits:** Python 3.9+ i una clau d'OpenAI.

```bash
git clone https://github.com/janprrr/hackeps-codelab.git
cd hackeps-codelab

python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env               # i posa-hi OPENAI_API_KEY
```

`.env`:
```
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
DB_URL=sqlite:///./codelab.db
```
> Sense clau, l'app funciona igualment: la classificació queda a `unknown`, el suggeriment del professor passa a versió per regles i la generació d'exercicis no està disponible.

**Dades de demo i arrencada**
```bash
python -m backend.seed --demo-passwords     # 1 professor + 5 alumnes (contrasenya: demo1234)
python -m backend.seed_demo                 # intents simulats perquè el dashboard es vegi ple
uvicorn backend.main:app --reload
```
Obre **http://127.0.0.1:8000/** (important: serveix el frontend des d'aquí, no obrint els HTML directament).

| Usuari | Contrasenya | Rol |
|---|---|---|
| `teacher` | `demo1234` | Professor |
| `student1` … `student5` | `demo1234` | Alumne |

> Sense `--demo-passwords`, les contrasenyes són aleatòries i s'imprimeixen un sol cop en executar el seed.

**Proves**
```bash
python -m unittest discover -s backend/tests
```

**Documentació interactiva de l'API:** http://127.0.0.1:8000/docs

---

## Escenari de la demo

La BD de demo ja porta aquest guió:
1. Els alumnes 1–3 fallen el **mateix error** a *Suma fins a N*.
2. L'alumne 4 està **encallat** a *Suma enrere* (bucle infinit).
3. L'alumne 5 ho resol tot a la primera.

Així, el professor veu el patró de classe, a qui ajudar i a qui empènyer, i la pregunta que pot fer a l'alumne encallat.

---

## API (resum)

| Mètode | Ruta | Rol |
|---|---|---|
| POST | `/api/auth/login` | tots |
| GET | `/api/exercises`, `/api/exercises/{id}` | alumne |
| POST | `/api/attempts`, `/api/hints` | alumne |
| GET | `/api/dashboard/overview`, `/students`, `/errors`, `/alerts`, `/segments` | professor |
| GET | `/api/dashboard/class-insight`, `/api/dashboard/students/{id}/diagnosis` | professor |
| POST/GET | `/api/materials`, `/api/materials/{id}/generate`, `/api/generations/{id}` | professor |
| GET/PATCH/POST/DELETE | `/api/drafts…` (revisar, editar, publicar, descartar) | professor |

---

## Seguretat, privacitat i limitacions

Ho diem clar perquè és una prova de concepte:

- **No és un sandbox real.** El codi de l'alumne s'executa en un subprocés amb *timeout* de 5 s, directori temporal i entorn mínim (sense la clau d'OpenAI), però al mateix servidor. En producció caldria un contenidor aïllat.
- **Privacitat.** El resum de classe només envia dades agregades a OpenAI. El **diagnòstic d'un alumne** n'envia el codi dels últims intents; en un entorn real caldria anonimitzar-lo o demanar consentiment.
- **Cache i límits en memòria** del procés: no estan pensats per a diversos *workers*.
- Dades de demo simulades: els suggeriments són coherents però poc sorprenents amb els pocs tipus d'error actuals. Ampliar `error_types` dels exercicis és el pas natural següent.

---

## Procés de desenvolupament amb agents

Hem desenvolupat el projecte amb **JetBrains Air** i **Junie** (nivell Lite), treballant per fases amb parada i revisió humana a cada una, i documentant-ho a [`docs/agents-log.md`](docs/agents-log.md):

- Aturar-se després de cada fase i **revisar el diff** abans d'acceptar res.
- **Proves manuals pròpies** de tot allò que l'agent no podia verificar (navegador, clau real d'OpenAI).
- Correccions nostres que l'agent no havia detectat, com ara una **fuita pedagògica** (el camp `slug` revelava l'error a l'alumne), les solucions que quedaven al JavaScript, o una declaració d'estat perduda en un *merge*.
- **Comparació multi-agent:** una mateixa part del backend feta per una persona i per Junie, comparada amb criteris (funciona, seguretat, pistes, claredat).

---

## Equip

Jan Pros
Aram Gabarró
Pol Farreras
Joel Balagué

## Llicència

