# CodeLab — Aprendre programació, entendre els errors

**Projecte de HackEPS 2026 · Repte JetBrains «No Code / Low Code»**

<p align="center">
  <strong>HACKEN'T</strong>
</p>

Una plataforma educativa que transforma els errors de programació en oportunitats d'aprenentatge. CodeLab permet als estudiants identificar i corregir errors en programes existents, mentre que el professor obté una visió global del progrés de la classe i de les dificultats més habituals.

---

## 👥 Equip — HACKEN'T

| Membre | |
|---|---|
| Jan Pros | Desenvolupament |
| Joel Balagué | Desenvolupament |
| Aram Gabarró | Desenvolupament |
| Pol Farreras | Desenvolupament |

**HackEPS 2026 · Universitat de Lleida**

---

## 💡 El problema

Aprendre a programar no consisteix simplement a aconseguir que un programa funcioni. Implica entendre la lògica, identificar errors, interpretar instruccions i desenvolupar la capacitat de resoldre problemes.

Les eines educatives basades en IA sovint se centren en respondre preguntes o generar solucions individuals, deixant en segon pla el paper del professor i les necessitats del conjunt de la classe.

CodeLab parteix d'una idea diferent:

> No volem que la IA resolgui els exercicis. Volem que ajudi els estudiants a entendre per què s'equivoquen i que permeti als professors descobrir què necessita aprendre la classe.

## 🎯 La nostra solució

CodeLab és una plataforma d'aprenentatge de programació basada en la correcció d'errors (*debugging*).

Els estudiants reben programes amb errors intencionats i han d'analitzar-los, modificar-los i comprovar si la seva correcció és correcta mitjançant tests automàtics.

La plataforma incorpora tres pilars principals:

### 1. Aprenentatge actiu per a l'estudiant

- Exercicis de programació amb errors intencionats.
- Editor per modificar el codi existent.
- Execució automàtica de tests per validar els intents.
- Resultats que indiquen quines proves s'han superat, sense revelar la solució.
- Sistema de tres nivells de pistes progressives.
- Catàleg d'exercicis organitzat per conceptes de programació.

### 2. Intel·ligència artificial amb finalitat educativa

La IA no corregeix directament el codi ni proporciona la solució.

S'utilitza per classificar els errors dels intents fallits i generar resums en llenguatge natural orientats al professor.

Això permet convertir els errors individuals en informació útil per entendre les dificultats d'aprenentatge.

### 3. Dashboard per al professor

El professor disposa d'una vista global de l'activitat de la classe:

- Taxa d'èxit per exercici.
- Identificació dels exercicis més difícils.
- Progrés individual de cada estudiant.
- Distribució dels errors més habituals.
- Alertes sobre errors compartits entre diversos alumnes.
- Progrés agrupat per conceptes de programació.
- Suggeriments i informació per facilitar la intervenció docent.

**El professor continua tenint l'última paraula:** CodeLab proporciona dades i informació, però no pren decisions pedagògiques per ell.

---

## 🧠 Com funciona?

El flux d'aprenentatge es divideix en cinc passos:

1. **Assignació:** el professor prepara l'activitat i els estudiants accedeixen a la plataforma.
2. **Anàlisi:** cada estudiant rep un programa amb un error i n'ha d'identificar el problema.
3. **Correcció:** l'estudiant modifica el codi existent i envia el seu intent.
4. **Validació i orientació:** el sistema executa els tests i, si hi ha errors, ofereix pistes progressives.
5. **Anàlisi docent:** el professor consulta els resultats i detecta patrons de dificultats individuals i col·lectives.

---

## 🛠️ Tecnologies utilitzades

| Àrea | Tecnologia |
|---|---|
| Backend | Python 3.11+ |
| API | FastAPI |
| Base de dades | SQLite |
| ORM | SQLAlchemy |
| Validació de dades | Pydantic |
| Frontend | HTML5, CSS3 i JavaScript |
| Execució de codi | Python `subprocess` |
| Intel·ligència artificial | OpenAI API |
| Desenvolupament assistit | JetBrains Air i agents d'IA |
| Control de versions | Git i GitHub |

### Arquitectura

El projecte segueix una arquitectura client-servidor:

- **Frontend:** interfície web per a estudiants i professors.
- **Backend:** API REST desenvolupada amb FastAPI.
- **Base de dades:** emmagatzematge d'usuaris, exercicis, sessions, intents i pistes.
- **Servei d'execució:** executa el codi enviat i comprova els resultats mitjançant tests.
- **Servei d'IA:** analitza i classifica els errors dels estudiants.

---

## 🤖 El paper de la IA

Un dels principis fonamentals de CodeLab és separar la validació objectiva de l'anàlisi intel·ligent.

**La validació no depèn de la IA.**

Quan un estudiant envia una correcció, el backend executa els tests definits per a l'exercici. Aquests tests determinen si la solució és correcta.

La IA intervé quan un intent falla, amb l'objectiu de classificar el tipus d'error i generar un resum útil per al professor.

Aquesta separació permet:

- Evitar que un model d'IA decideixi arbitràriament si un exercici està ben resolt.
- Proporcionar informació pedagògica a partir dels errors.
- Mantenir les solucions i els resultats esperats ocults als estudiants.
- Fer que la IA tingui un paper d'acompanyament, no de substitució de l'aprenentatge.

Les pistes que rep l'estudiant són predefinides i progressives, de manera que el sistema orienta sense revelar directament la resposta.

---

## 📚 Catàleg d'exercicis

CodeLab incorpora 15 exercicis de Python amb errors intencionats, distribuïts en diferents conceptes fonamentals:

| Concepte | Exemples |
|---|---|
| Bucles | Suma fins a N, producte fins a N |
| Condicionals | Condicions invertides, intervals |
| Variables | Assignacions i intercanvi de valors |
| Llistes | Sumes, filtres i recompte d'elements |
| Algoritmes | Cerca, màxim i ordenació |

Cada exercici disposa del seu propi conjunt de tests i de tres nivells de pistes.

---

## 🚀 Instal·lació i execució

### Requisits previs

- Python 3.11 o superior.
- Git.
- Una clau d'API d'OpenAI per habilitar les funcionalitats d'IA.

### 1. Clonar el repositori

```bash
git clone <REPOSITORY_URL>
cd hackeps-codelab
```

### 2. Crear i activar l'entorn virtual

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

**Windows**

```bash
python -m venv .venv
.venv\Scripts\activate
```

### 3. Instal·lar les dependències

```bash
pip install -r requirements.txt
```

### 4. Configurar les variables d'entorn

Crear un fitxer `.env` a l'arrel del projecte:

```env
OPENAI_API_KEY=la_teva_clau_api
OPENAI_MODEL=gpt-4o-mini
DB_URL=sqlite:///./codelab.db
```

També es proporciona un fitxer `.env.example` com a plantilla.

**Important:** no comparteixis ni pugis mai el fitxer `.env` al repositori.

### 5. Inicialitzar les dades de demostració

```bash
python -m backend.seed_demo --demo-passwords
```

Aquesta ordre prepara les dades de demostració i els comptes de prova.

### 6. Iniciar l'aplicació

```bash
uvicorn backend.main:app --reload
```

Obre el navegador a:

**http://localhost:8000**

La documentació interactiva de l'API està disponible a:

**http://localhost:8000/docs**

---

## 📁 Estructura del projecte

```text
hackeps-codelab/
│
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── auth.py
│   │
│   ├── routers/
│   │   ├── auth_router.py
│   │   ├── exercises_router.py
│   │   ├── attempts_router.py
│   │   ├── hints_router.py
│   │   └── dashboard_router.py
│   │
│   ├── services/
│   │   ├── runner.py
│   │   ├── ai_service.py
│   │   └── stats_service.py
│   │
│   ├── exercises/
│   └── tests/
│
├── frontend/
│   ├── index.html
│   ├── student.html
│   ├── exercise.html
│   ├── teacher.html
│   │
│   ├── css/
│   └── js/
│
├── docs/
│   ├── agents-log.md
│   └── junie-log.md
│
├── .env.example
├── .gitignore
├── requirements.txt
├── PROJECT_SPEC.md
└── README.md
```

---

## 🧪 Proves i qualitat del codi

El projecte incorpora proves automatitzades per verificar el funcionament de les diferents parts del sistema.

Les proves cobreixen, entre altres aspectes:

- Autenticació i autorització per rols.
- Càrrega i persistència dels exercicis.
- Execució i validació dels intents.
- Gestió de temps d'espera i errors d'execució.
- Sistema de pistes.
- Classificació d'errors amb IA (mitjançant proves mockejades).
- Càlcul de mètriques i estadístiques del dashboard.
- Privacitat de les dades retornades als estudiants.

Per executar les proves del backend:

```bash
.venv/bin/python -m unittest discover -s backend/tests
```

---

## 🧑‍🏫 Desenvolupament amb agents d'IA

El projecte s'ha desenvolupat amb JetBrains Air, utilitzant agents d'IA com a assistents de programació.

Hem organitzat el desenvolupament per fases, amb revisió humana entre cadascuna:

- Definició de l'arquitectura i l'estructura del projecte.
- Implementació de l'autenticació i els exercicis.
- Desenvolupament del sistema d'execució i validació.
- Integració de les pistes i la IA.
- Implementació del backend del dashboard.
- Integració del frontend amb l'API.
- Ampliació del catàleg d'exercicis.
- Millores de la interfície i de l'experiència d'usuari.

El treball dels agents, les decisions tècniques, les proves i les correccions realitzades per l'equip es documenten a `docs/agents-log.md` i `docs/junie-log.md`.

**La IA ens ajuda a desenvolupar CodeLab, de la mateixa manera que CodeLab ajuda els estudiants a aprendre programació: sempre amb supervisió i criteri humà.**

---

## 🔒 Consideracions de seguretat

CodeLab és un prototip desenvolupat en el context d'una hackató.

L'execució de codi mitjançant `subprocess` incorpora límits de temps i gestió d'errors, però no equival a un sandbox de seguretat complet. Per tant, no s'ha d'exposar públicament ni utilitzar amb codi no fiable en un entorn de producció sense implementar aïllament addicional.

---

## 🏆 HackEPS 2026

**Repte JetBrains — No Code / Low Code**

CodeLab neix amb una idea clara: aprendre a programar no hauria de consistir a copiar solucions, sinó a entendre els problemes, equivocar-se, investigar i trobar la manera de corregir-los.

Volem que els estudiants aprenguin dels seus errors i que els professors puguin veure allò que sovint queda ocult darrere d'una nota: com està aprenent realment la seva classe.

<p align="center">
  <strong>HACKEN'T · HackEPS 2026</strong><br>
  <em>Don't just fix the code. Understand it.</em>
</p>
