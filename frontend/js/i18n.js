// Idiomes de Socra: català (ca), castellà (es) i anglès (en).
// Cada text té 3 versions, en aquest ordre: [català, castellà, anglès].
// Per afegir un text nou: posa'l aquí i fes-lo servir amb t("clau") o data-i18n="clau".
(function () {
  const CLAU = "lang";
  const IDIOMES = { ca: "Català", es: "Español", en: "English" };
  const ORDRE = { ca: 0, es: 1, en: 2 };

  const D = {
    // ---------- Login ----------
    "login.title": ["Socra · Entrar", "Socra · Entrar", "Socra · Sign in"],
    "login.pill": ["Entorn acadèmic · Aula de programació", "Entorno académico · Aula de programación", "Academic environment · Programming classroom"],
    "login.lema": ["Aprèn <em>pensant</em>, no copiant.", "Aprende <em>pensando</em>, no copiando.", "Learn by <em>thinking</em>, not copying."],
    "login.text": [
      "Arregla programes amb pistes graduals, sense rebre mai la solució. El professor veu en temps real on s'encalla la classe.",
      "Arregla programas con pistas graduales, sin recibir nunca la solución. El profesor ve en tiempo real dónde se atasca la clase.",
      "Fix programs with graded hints, without ever being handed the solution. The teacher sees in real time where the class gets stuck."],
    "login.demo": ["Mode demo: escriu «profe» per veure el panell del professor.", "Modo demo: escribe «profe» para ver el panel del profesor.", "Demo mode: type «profe» to see the teacher dashboard."],
    "login.h1": ["Inicia sessió", "Inicia sesión", "Sign in"],
    "login.subtitol": ["Escriu el teu usuari i contrasenya per entrar.", "Escribe tu usuario y contraseña para entrar.", "Enter your username and password to sign in."],
    "login.usuari": ["Usuari", "Usuario", "Username"],
    "login.contrasenya": ["Contrasenya", "Contraseña", "Password"],
    "login.ph.usuari": ["ex. pol o profe", "p. ej. pol o profe", "e.g. pol or profe"],
    "login.ph.pass": ["La teva contrasenya", "Tu contraseña", "Your password"],
    "login.veure": ["Veure", "Ver", "Show"],
    "login.amagar": ["Amagar", "Ocultar", "Hide"],
    "login.entrar": ["Entrar", "Entrar", "Sign in"],
    "login.err.credencials": ["Usuari o contrasenya incorrectes", "Usuario o contraseña incorrectos", "Incorrect username or password"],
    "login.err.servidor": ["No s'ha pogut connectar amb el servidor.", "No se ha podido conectar con el servidor.", "Could not connect to the server."],
    "login.err.generic": ["No s'ha pogut iniciar sessió.", "No se ha podido iniciar sesión.", "Could not sign in."],

    // ---------- Tema (botó del login) ----------
    "tema.clar": ["☀️ Tema clar", "☀️ Tema claro", "☀️ Light theme"],
    "tema.fosc": ["🌙 Tema fosc", "🌙 Tema oscuro", "🌙 Dark theme"],

    // ---------- Alumne: llista d'exercicis ----------
    "student.title": ["Socra · Els meus exercicis", "Socra · Mis ejercicios", "Socra · My exercises"],
    "student.h2": ["Els teus exercicis", "Tus ejercicios", "Your exercises"],
    "student.progres": ["{fets} de {total} exercicis fets", "{fets} de {total} ejercicios hechos", "{fets} of {total} exercises done"],
    "student.intents": ["{n} intents", "{n} intentos", "{n} attempts"],
    "student.err": ["No s'han pogut carregar els exercicis.", "No se han podido cargar los ejercicios.", "Could not load the exercises."],
    "estat.done": ["Fet", "Hecho", "Done"],
    "estat.in_progress": ["En curs", "En curso", "In progress"],
    "estat.stuck": ["Encallat", "Atascado", "Stuck"],
    "estat.pending": ["Pendent", "Pendiente", "Pending"],

    // ---------- Alumne: exercici ----------
    "nav.exercicis": ["← Exercicis", "← Ejercicios", "← Exercises"],
    "exercici.title": ["Socra · Exercici", "Socra · Ejercicio", "Socra · Exercise"],
    "exercici.carregant": ["Carregant...", "Cargando...", "Loading..."],
    "exercici.aria": ["Codi a corregir", "Código a corregir", "Code to fix"],
    "exercici.executar": ["▶ Executar", "▶ Ejecutar", "▶ Run"],
    "exercici.pista": ["💡 Demanar pista ({n} restants)", "💡 Pedir pista ({n} restantes)", "💡 Ask for a hint ({n} left)"],
    "exercici.sensePistes": ["💡 No hi ha més pistes", "💡 No hay más pistas", "💡 No more hints"],
    "exercici.comprovant": ["Comprovant...", "Comprobando...", "Checking..."],
    "exercici.correcte": ["🎉 Correcte!", "🎉 ¡Correcto!", "🎉 Correct!"],
    "exercici.tots": ["Has superat tots els tests.", "Has superado todos los tests.", "You passed all the tests."],
    "exercici.encara": ["Encara no.", "Todavía no.", "Not yet."],
    "exercici.tests": ["{ok} de {total} tests superats.", "{ok} de {total} tests superados.", "{ok} of {total} tests passed."],
    "exercici.prova": ["Prova de nou o demana una pista.", "Prueba de nuevo o pide una pista.", "Try again or ask for a hint."],
    "exercici.errComprovar": ["No s'ha pogut comprovar el codi. Torna-ho a provar.", "No se ha podido comprobar el código. Vuelve a intentarlo.", "Could not check the code. Please try again."],
    "exercici.pistaN": ["Pista {n}:", "Pista {n}:", "Hint {n}:"],
    "exercici.errPista": ["No s'ha pogut obtenir la pista.", "No se ha podido obtener la pista.", "Could not get the hint."],
    "exercici.errCarrega": ["No s'ha pogut carregar l'exercici.", "No se ha podido cargar el ejercicio.", "Could not load the exercise."],

    // ---------- Professor ----------
    "teacher.nom": ["Socra · Professor", "Socra · Profesor", "Socra · Teacher"],
    "teacher.resum": ["Resum per exercici", "Resumen por ejercicio", "Summary by exercise"],
    "teacher.alumnes": ["Alumnes i exercicis", "Alumnos y ejercicios", "Students and exercises"],
    "teacher.alertes": ["Alertes de la classe", "Alertas de la clase", "Class alerts"],
    "teacher.errors": ["Errors més comuns", "Errores más comunes", "Most common errors"],
    "teacher.dificil": ["Més difícil", "Más difícil", "Hardest"],
    "teacher.estadistica": ["d'èxit · {intents} intents · {pistes} pistes de mitjana", "de éxito · {intents} intentos · {pistes} pistas de media", "success · {intents} attempts · {pistes} hints on average"],
    "teacher.alumne": ["Alumne", "Alumno", "Student"],
    "teacher.cella": ["{a} intents · {h} pistes", "{a} intentos · {h} pistas", "{a} attempts · {h} hints"],
    "teacher.capAlerta": ["Cap alerta ara mateix.", "Ninguna alerta por ahora.", "No alerts right now."],
    "teacher.alertaAuto": ["{n} de {total} fallen {tipus} a l'exercici {ex}", "{n} de {total} fallan {tipus} en el ejercicio {ex}", "{n} of {total} hit {tipus} in exercise {ex}"],
    "teacher.errorFila": ["Exercici {ex} · {tipus}: {n}", "Ejercicio {ex} · {tipus}: {n}", "Exercise {ex} · {tipus}: {n}"],
    "teacher.capError": ["Cap error registrat.", "Ningún error registrado.", "No errors recorded."],
    "teacher.errCarrega": ["No es poden carregar les dades.", "No se pueden cargar los datos.", "Could not load the data."],

    // ---------- Interfície estàtica del repte ----------
    "exercici.teuCodi": ["El teu codi", "Tu código", "Your code"],
    "exercici.resultat": ["Com ha anat?", "¿Cómo ha ido?", "How did it go?"],
    "exercici.pistesTeves": ["Les teves pistes", "Tus pistas", "Your hints"],
    "exercici.pistesBuides": ["Quan en demanis una, apareixerà aquí.", "Cuando pidas una, aparecerá aquí.", "When you ask for one, it will appear here."],
    "exercici.pistesDisponibles": ["3 de 3 pistes disponibles", "3 de 3 pistas disponibles", "3 of 3 hints available"],
    "exercici.editor": ["Editor de codi", "Editor de código", "Code editor"],
    "exercici.resultatAria": ["Resultat i pistes", "Resultado y pistas", "Result and hints"],
    "exercici.resultatComprovacio": ["Resultat de la comprovació", "Resultado de la comprobación", "Check result"],
    "exercici.pistesAria": ["Pistes", "Pistas", "Hints"],
    "mascota.aria": ["Mascota ajudant", "Mascota ayudante", "Helper mascot"],
    "mascota.amaga": ["Amaga Bit", "Oculta a Bit", "Hide Bit"],
    "mascota.mostra": ["Mostra Bit", "Muestra a Bit", "Show Bit"],

    // ---------- Interfície estàtica del dashboard ----------
    "teacher.lectura": ["Lectura de classe", "Lectura de clase", "Class overview"],
    "teacher.enDirecte": ["En directe", "En directo", "Live"],
    "teacher.actualitzat": ["Actualitzat", "Actualizado", "Updated"],
    "teacher.visio": ["VISIÓ DE CLASSE", "VISIÓN DE CLASE", "CLASS OVERVIEW"],
    "teacher.copDull": ["Un cop d'ull a la classe", "Un vistazo a la clase", "Class at a glance"],
    "teacher.heroCopy": ["Qui necessita suport, a qui pots empènyer més i què convé reexplicar demà.", "Quién necesita apoyo, a quién puedes impulsar más y qué conviene volver a explicar mañana.", "Who needs support, who is ready for more, and what may be worth revisiting tomorrow."],
    "teacher.heroNote": ["Dades per orientar-te. Les decisions són teves.", "Datos para orientarte. Las decisiones son tuyas.", "Data to guide you. The decisions are yours."],
    "teacher.pols": ["POLS DE L'AULA", "PULSO DEL AULA", "CLASS PULSE"],
    "teacher.classeDades": ["La classe en dades", "La clase en datos", "Class data"],
    "teacher.resumCaption": ["Resum dels exercicis i intents", "Resumen de ejercicios e intentos", "Summary of exercises and attempts"],
    "teacher.progresTema": ["Progrés per tema", "Progreso por tema", "Progress by topic"],
    "teacher.suggerimentBadge": ["✦ Suggeriment IA · tu decideixes", "✦ Sugerencia IA · tú decides", "✦ AI suggestion · you decide"],
    "teacher.regenerar": ["↻ Regenerar", "↻ Regenerar", "↻ Regenerate"],
    "teacher.patrons": ["LECTURA DE PATRONS", "LECTURA DE PATRONES", "PATTERN INSIGHTS"],
    "teacher.suggeriment": ["Suggeriment de la IA", "Sugerencia de la IA", "AI suggestion"],
    "teacher.evidenciesAria": ["Evidències del suggeriment", "Evidencias de la sugerencia", "Suggestion evidence"],
    "teacher.evidencies": ["Evidències", "Evidencias", "Evidence"],
    "teacher.acompanyament": ["ACOMPANYAMENT", "ACOMPAÑAMIENTO", "STUDENT SUPPORT"],
    "teacher.suportAdequat": ["Cada alumne, el suport adequat", "Cada alumno, el apoyo adecuado", "The right support for each student"],
    "teacher.obrirTargeta": ["Obre una targeta per veure'n el diagnòstic", "Abre una tarjeta para ver su diagnóstico", "Open a card to view a student's diagnosis"],
    "teacher.necessitenSuport": ["Necessiten suport", "Necesitan apoyo", "Need support"],
    "teacher.enProgres": ["En progrés", "En progreso", "Making progress"],
    "teacher.preparatsRepte": ["Preparats per més repte", "Preparados para más retos", "Ready for more challenge"],
    "teacher.patronsCompartits": ["PATRONS COMPARTITS", "PATRONES COMPARTIDOS", "SHARED PATTERNS"],
    "teacher.mapaProgres": ["Mapa de progrés", "Mapa de progreso", "Progress map"],
    "teacher.llegendaAria": ["Llegenda d'estats", "Leyenda de estados", "Status legend"],
    "teacher.fet": ["Fet", "Hecho", "Done"],
    "teacher.enCurs": ["En curs", "En curso", "In progress"],
    "teacher.encallat": ["Encallat", "Atascado", "Stuck"],
    "teacher.pendent": ["Pendent", "Pendiente", "Pending"],
    "teacher.mapaCaption": ["Selecciona una cel·la per obrir el diagnòstic de l'alumne.", "Selecciona una celda para abrir el diagnóstico del alumno.", "Select a cell to open the student's diagnosis."],
    "teacher.encallaClasse": ["ON S'ENCALLA LA CLASSE", "DÓNDE SE ATASCA LA CLASE", "WHERE THE CLASS GETS STUCK"],
    "teacher.distribucioErrors": ["Distribució d'errors", "Distribución de errores", "Error distribution"],
    "teacher.perDema": ["PER FER DEMÀ", "PARA MAÑANA", "FOR TOMORROW"],
    "teacher.alertesClasse": ["Alertes de la classe", "Alertas de la clase", "Class alerts"],
    "teacher.tancaDiagnosi": ["Tanca el diagnòstic", "Cerrar el diagnóstico", "Close diagnosis"],
    "teacher.lecturaIndividual": ["LECTURA INDIVIDUAL", "LECTURA INDIVIDUAL", "INDIVIDUAL OVERVIEW"],
    "teacher.diagnosiAlumne": ["Diagnòstic de l'alumne", "Diagnóstico del alumno", "Student diagnosis"],
    "teacher.historialIntents": ["Historial d'intents", "Historial de intentos", "Attempt history"],

    // ---------- Materials docents i generació d'esborranys ----------
    "teacher.material.empty": ["Encara no has pujat cap material docent.", "Aún no has subido ningún material docente.", "You haven't uploaded any teaching materials yet."],
    "teacher.material.unnamed": ["Fitxer sense nom", "Archivo sin nombre", "Unnamed file"],
    "teacher.material.count": ["Nombre d'exercicis", "Número de ejercicios", "Number of exercises"],
    "teacher.material.difficulty": ["Dificultat", "Dificultad", "Difficulty"],
    "teacher.material.difficulty.easy": ["Fàcil", "Fácil", "Easy"],
    "teacher.material.difficulty.medium": ["Mitjana", "Media", "Medium"],
    "teacher.material.difficulty.hard": ["Difícil", "Difícil", "Hard"],
    "teacher.material.topic": ["Tema", "Tema", "Topic"],
    "teacher.material.aiChoice": ["El que decideixi la IA", "Lo que decida la IA", "Let the AI decide"],
    "teacher.material.detail": ["Veure contingut", "Ver contenido", "View content"],
    "teacher.material.hideDetail": ["Amaga contingut", "Ocultar contenido", "Hide content"],
    "teacher.material.loadingDetail": ["Carregant…", "Cargando…", "Loading…"],
    "teacher.material.generate": ["Genera exercicis", "Generar ejercicios", "Generate exercises"],
    "teacher.material.delete": ["Esborra", "Eliminar", "Delete"],
    "teacher.material.generation.starting": ["Iniciant la generació…", "Iniciando la generación…", "Starting generation…"],
    "teacher.material.generation.running": ["Generant exercicis…", "Generando ejercicios…", "Generating exercises…"],
    "teacher.material.generation.complete": ["S'han creat {valid} de {requested} exercicis.", "Se han creado {valid} de {requested} ejercicios.", "Created {valid} of {requested} exercises."],
    "teacher.material.generation.partial": ["S'han creat {valid} de {requested} exercicis.", "Se han creado {valid} de {requested} ejercicios.", "Created {valid} of {requested} exercises."],
    "teacher.material.generation.report": ["Informe: {report}", "Informe: {report}", "Report: {report}"],
    "teacher.material.generation.noReport": ["No hi ha més detalls disponibles.", "No hay más detalles disponibles.", "No further details are available."],
    "teacher.material.generation.failed": ["No s'ha pogut completar la generació. Torna-ho a provar.", "No se pudo completar la generación. Inténtalo de nuevo.", "Generation could not be completed. Please try again."],
    "teacher.material.generation.failedReport": ["La generació no s'ha pogut completar: {report}", "No se pudo completar la generación: {report}", "Generation could not be completed: {report}"],
    "teacher.material.generation.timeout": ["La generació encara no ha acabat. Pots tornar-ho a provar.", "La generación aún no ha terminado. Puedes intentarlo de nuevo.", "Generation hasn't finished yet. You can try again."],
    "teacher.material.generation.notFound": ["No s'ha pogut recuperar l'estat de la generació. Torna-ho a provar.", "No se pudo recuperar el estado de la generación. Inténtalo de nuevo.", "Could not retrieve the generation status. Please try again."],
    "teacher.material.generation.sessionEnded": ["La sessió ha acabat. Torna a iniciar sessió per continuar.", "La sesión ha terminado. Inicia sesión de nuevo para continuar.", "Your session has ended. Sign in again to continue."],
    "teacher.material.generation.retrying": ["No es pot consultar l'estat ara mateix; es tornarà a provar.", "No se puede consultar el estado ahora; se volverá a intentar.", "The status can't be checked right now; it will be retried."],
    "teacher.material.generation.notAvailable": ["La generació d'exercicis encara no està disponible.", "La generación de ejercicios aún no está disponible.", "Exercise generation isn't available yet."],
    "teacher.material.generation.alreadyRunning": ["Ja hi ha una generació en curs per a aquest material.", "Ya hay una generación en curso para este material.", "A generation is already running for this material."],
    "teacher.material.generation.aiUnavailable": ["La generació no està disponible ara mateix. Contacta amb qui administra el sistema.", "La generación no está disponible ahora mismo. Contacta con quien administra el sistema.", "Generation is unavailable right now. Please contact your system administrator."],
    "teacher.material.generation.startError": ["No s'ha pogut iniciar la generació. Torna-ho a provar.", "No se pudo iniciar la generación. Inténtalo de nuevo.", "Could not start generation. Please try again."],
    "teacher.drafts.eyebrow": ["REVISIÓ DOCENT", "REVISIÓN DOCENTE", "TEACHER REVIEW"],
    "teacher.drafts.title": ["Esborranys d'exercicis", "Borradores de ejercicios", "Exercise drafts"],
    "teacher.drafts.caption": ["Revisa, edita i publica els exercicis proposats. Només els publicats seran visibles per als alumnes.", "Revisa, edita y publica los ejercicios propuestos. Solo los publicados serán visibles para el alumnado.", "Review, edit, and publish proposed exercises. Only published exercises are visible to students."],
    "teacher.drafts.refresh": ["↻ Actualitza", "↻ Actualizar", "↻ Refresh"],
    "teacher.drafts.empty": ["No hi ha esborranys pendents de revisar.", "No hay borradores pendientes de revisar.", "There are no drafts waiting for review."],
    "teacher.drafts.error": ["No s'han pogut carregar els esborranys. Torna-ho a provar.", "No se pudieron cargar los borradores. Inténtalo de nuevo.", "Could not load drafts. Please try again."],
    "teacher.drafts.titleLabel": ["Títol", "Título", "Title"],
    "teacher.drafts.concept": ["Tema", "Tema", "Topic"],
    "teacher.drafts.descriptionLabel": ["Enunciat", "Enunciado", "Problem statement"],
    "teacher.drafts.buggyCode": ["Codi amb l'error", "Código con el error", "Code with the bug"],
    "teacher.drafts.hints": ["Pistes", "Pistas", "Hints"],
    "teacher.drafts.hint1": ["Pista 1", "Pista 1", "Hint 1"],
    "teacher.drafts.hint2": ["Pista 2", "Pista 2", "Hint 2"],
    "teacher.drafts.hint3": ["Pista 3", "Pista 3", "Hint 3"],
    "teacher.drafts.edit": ["Edita", "Editar", "Edit"],
    "teacher.drafts.publish": ["Publica", "Publicar", "Publish"],
    "teacher.drafts.discard": ["Descarta", "Descartar", "Discard"],
    "teacher.drafts.save": ["Desa els canvis", "Guardar cambios", "Save changes"],
    "teacher.drafts.cancel": ["Cancel·la", "Cancelar", "Cancel"],
    "teacher.drafts.confirmDiscard": ["Vols descartar l'esborrany «{title}»? Aquesta acció no es pot desfer.", "¿Quieres descartar el borrador «{title}»? Esta acción no se puede deshacer.", "Discard the draft “{title}”? This can't be undone."],
    "teacher.drafts.publishSuccess": ["Exercici publicat correctament.", "Ejercicio publicado correctamente.", "Exercise published successfully."],
    "teacher.drafts.discardSuccess": ["Esborrany descartat.", "Borrador descartado.", "Draft discarded."],
    "teacher.drafts.saveSuccess": ["Canvis desats i esborrany validat.", "Cambios guardados y borrador validado.", "Changes saved and draft validated."],
    "teacher.drafts.validationError": ["Els canvis no superen la validació. Revisa els camps i torna-ho a provar.", "Los cambios no superan la validación. Revisa los campos e inténtalo de nuevo.", "The changes didn't pass validation. Review the fields and try again."],
    "teacher.drafts.actionError": ["No s'ha pogut completar l'acció. Torna a carregar els esborranys i prova-ho de nou.", "No se pudo completar la acción. Recarga los borradores e inténtalo de nuevo.", "The action couldn't be completed. Refresh the drafts and try again."],

    // ---------- Missatges dinàmics ----------
    "student.progress": ["{fets} de {total} exercicis fets", "{fets} de {total} ejercicios hechos", "{fets} of {total} exercises done"],
    "student.groupProgress": ["{fets}/{total} fets", "{fets}/{total} hechos", "{fets}/{total} done"],
    "student.attempts": ["{n} intents", "{n} intentos", "{n} attempts"],
    "student.errorLoad": ["No s'han pogut carregar els exercicis.", "No se han podido cargar los ejercicios.", "Could not load the exercises."],
    "exercise.loading": ["Carregant...", "Cargando...", "Loading..."],
    "exercise.checking": ["Comprovant...", "Comprobando...", "Checking..."],
    "exercise.correct": ["🎉 Correcte!", "🎉 ¡Correcto!", "🎉 Correct!"],
    "exercise.passed": ["Has superat tots els tests.", "Has superado todos los tests.", "You passed all the tests."],
    "exercise.notYet": ["Encara no.", "Todavía no.", "Not yet."],
    "exercise.testsPassed": ["{ok} de {total} tests superats.", "{ok} de {total} tests superados.", "{ok} of {total} tests passed."],
    "exercise.tryAgain": ["Prova de nou o demana una pista.", "Prueba de nuevo o pide una pista.", "Try again or ask for a hint."],
    "exercise.errorCheck": ["No s'ha pogut comprovar el codi. Torna-ho a provar.", "No se ha podido comprobar el código. Vuelve a intentarlo.", "Could not check the code. Please try again."],
    "exercise.hintLabel": ["Pista {n}:", "Pista {n}:", "Hint {n}:"],
    "exercise.askHint": ["💡 Demanar pista", "💡 Pedir pista", "💡 Ask for a hint"],
    "exercise.hintLoading": ["Obtenint pista...", "Obteniendo pista...", "Getting hint..."],
    "exercise.hintsRemaining": ["{n} de 3 pistes disponibles", "{n} de 3 pistas disponibles", "{n} of 3 hints available"],
    "exercise.hintLimit": ["Ja has utilitzat totes les pistes d'aquest exercici.", "Ya has utilizado todas las pistas de este ejercicio.", "You have used all the hints for this exercise."],
    "exercise.errorHint": ["No s'ha pogut obtenir la pista.", "No se ha podido obtener la pista.", "Could not get the hint."],
    "exercise.errorLoad": ["No s'ha pogut carregar l'exercici.", "No se ha podido cargar el ejercicio.", "Could not load the exercise."],
    "student.status.done": ["Fet", "Hecho", "Done"],
    "student.status.in_progress": ["En curs", "En curso", "In progress"],
    "student.status.stuck": ["Encallat", "Atascado", "Stuck"],
    "student.status.pending": ["Pendent", "Pendiente", "Pending"],
    "concept.condicionals": ["Condicionals", "Condicionales", "Conditionals"],
    "concept.condicions": ["Condicions", "Condiciones", "Conditions"],
    "concept.bucles": ["Bucles", "Bucles", "Loops"],
    "concept.variables": ["Variables", "Variables", "Variables"],
    "concept.llistes": ["Llistes", "Listas", "Lists"],
    "concept.algoritmes": ["Algoritmes", "Algoritmos", "Algorithms"],
    "mascot.repos.1": ["Pas a pas, ho tens.", "Paso a paso, lo tienes.", "One step at a time, you've got this."],
    "mascot.repos.2": ["Respira i torna-ho a mirar.", "Respira y vuelve a mirarlo.", "Take a breath and look again."],
    "mascot.repos.3": ["Tu marques el teu ritme.", "Tú marcas tu ritmo.", "You set your own pace."],
    "mascot.pensant.1": ["Dona't un moment.", "Tómate un momento.", "Take a moment."],
    "mascot.pensant.2": ["Cada intent t'ensenya.", "Cada intento te enseña.", "Every attempt teaches you something."],
    "mascot.content.1": ["Ho has aconseguit!", "¡Lo has conseguido!", "You did it!"],
    "mascot.content.2": ["Molt bona feina!", "¡Muy buen trabajo!", "Great work!"],
    "mascot.animant.1": ["Pots provar-ho de nou.", "Puedes intentarlo de nuevo.", "You can try again."],
    "mascot.animant.2": ["Una passa cada vegada.", "Un paso cada vez.", "One step at a time."],
    "mascot.pista.1": ["Una pista canvia la perspectiva.", "Una pista cambia la perspectiva.", "A hint can change your perspective."],
    "mascot.pista.2": ["Mira-ho amb calma.", "Míralo con calma.", "Take your time and look closely."],

    // ---------- Configuració i perfil ----------
    "cfg.title": ["Configuració i perfil", "Configuración y perfil", "Settings and profile"],
    "cfg.close": ["Tanca la configuració", "Cerrar configuración", "Close settings"],
    "cfg.usuari": ["Usuari", "Usuario", "User"],
    "cfg.noName": ["Usuari", "Usuario", "User"],
    "cfg.roleUnknown": ["Sessió iniciada", "Sesión iniciada", "Signed in"],
    "cfg.usuariAria": ["Dades de perfil", "Datos del perfil", "Profile details"],
    "cfg.idiomaAria": ["Selecciona l'idioma de la interfície", "Selecciona el idioma de la interfaz", "Select the interface language"],
    "cfg.sortir": ["Tancar sessió", "Cerrar sesión", "Log out"],

    // ---------- Dashboard dinàmic ----------
    "teacher.loading": ["Carregant dades…", "Cargando datos…", "Loading data…"],
    "teacher.unavailable": ["No disponible", "No disponible", "Unavailable"],
    "teacher.kpiSuccess": ["Èxit de la classe", "Éxito de la clase", "Class success"],
    "teacher.kpiSuccessNote": ["Mitjana de l'èxit per exercici", "Media del éxito por ejercicio", "Average success by exercise"],
    "teacher.kpiStuck": ["Alumnes encallats", "Alumnos atascados", "Students stuck"],
    "teacher.kpiStuckNote": ["Amb algun exercici marcat com a encallat", "Con algún ejercicio marcado como atascado", "With at least one exercise marked as stuck"],
    "teacher.kpiHardest": ["Exercici més difícil", "Ejercicio más difícil", "Hardest exercise"],
    "teacher.kpiNoAttempts": ["Sense intents", "Sin intentos", "No attempts"],
    "teacher.exerciseNumber": ["Exercici {n}", "Ejercicio {n}", "Exercise {n}"],
    "teacher.kpiHardestNote": ["Segons el progrés registrat", "Según el progreso registrado", "Based on recorded progress"],
    "teacher.kpiAttempts": ["Intents totals", "Intentos totales", "Total attempts"],
    "teacher.kpiAttemptsNote": ["Suma d'intents de tots els exercicis", "Suma de intentos de todos los ejercicios", "Total attempts across exercises"],
    "teacher.errorKpis": ["No s'han pogut actualitzar els indicadors.", "No se han podido actualizar los indicadores.", "Could not update the metrics."],
    "teacher.errorConcepts": ["No s'ha pogut carregar el progrés per tema.", "No se ha podido cargar el progreso por tema.", "Could not load progress by topic."],
    "teacher.noConcepts": ["Encara no hi ha dades per tema.", "Todavía no hay datos por tema.", "There is no topic data yet."],
    "teacher.percentComplete": ["{name}: {n}% completat", "{name}: {n}% completado", "{name}: {n}% complete"],
    "teacher.student": ["Alumne", "Alumno", "Student"],
    "teacher.studentNumber": ["Alumne {n}", "Alumno {n}", "Student {n}"],
    "teacher.doneCount": ["{n} exercicis fets", "{n} ejercicios hechos", "{n} exercises done"],
    "teacher.stuckCount": ["{n} exercicis encallats", "{n} ejercicios atascados", "{n} exercises stuck"],
    "teacher.averageAttempts": ["Mitjana de {n} intents", "Media de {n} intentos", "Average of {n} attempts"],
    "teacher.averageHints": ["Mitjana de {n} pistes", "Media de {n} pistas", "Average of {n} hints"],
    "teacher.inProgressCount": ["{n} en curs", "{n} en curso", "{n} in progress"],
    "teacher.errorBlock": ["No s'ha pogut carregar aquest bloc.", "No se ha podido cargar este bloque.", "Could not load this section."],
    "teacher.noStuckStudents": ["Cap alumne encallat ara mateix.", "Ningún alumno atascado por ahora.", "No students are stuck right now."],
    "teacher.noSegmentStudents": ["Encara no hi ha alumnes en aquest grup.", "Todavía no hay alumnos en este grupo.", "There are no students in this group yet."],
    "teacher.everyoneProgress": ["Tothom avança al seu ritme.", "Todos avanzan a su ritmo.", "Everyone is making progress at their own pace."],
    "teacher.studentProgress": ["{done} exercicis fets · {stuck} encallats", "{done} ejercicios hechos · {stuck} atascados", "{done} exercises done · {stuck} stuck"],
    "teacher.exerciseFallback": ["Exercici {n}", "Ejercicio {n}", "Exercise {n}"],
    "teacher.errorHeatmap": ["No s'ha pogut carregar el mapa d'alumnes i exercicis.", "No se ha podido cargar el mapa de alumnos y ejercicios.", "Could not load the student and exercise map."],
    "teacher.noStudents": ["Encara no hi ha alumnes ni dades per mostrar.", "Todavía no hay alumnos ni datos para mostrar.", "There are no students or data to show yet."],
    "teacher.noExercises": ["Encara no hi ha exercicis per mostrar.", "Todavía no hay ejercicios para mostrar.", "There are no exercises to show yet."],
    "teacher.noConceptsFallback": ["Els temes no estan disponibles; es mostren els exercicis per identificador.", "Los temas no están disponibles; se muestran los ejercicios por identificador.", "Topics are unavailable; exercises are shown by ID."],
    "teacher.mapCaption": ["Mapa d'estats dels alumnes per exercici", "Mapa de estados de los alumnos por ejercicio", "Student status map by exercise"],
    "teacher.exercise": ["Exercici", "Ejercicio", "Exercise"],
    "teacher.error": ["error", "error", "error"],
    "teacher.lastError": ["Últim error: {error}", "Último error: {error}", "Last error: {error}"],
    "teacher.cellLabel": ["{student}, {exercise}: {status}, {attempts} intents, {hints} pistes{error}", "{student}, {exercise}: {status}, {attempts} intentos, {hints} pistas{error}", "{student}, {exercise}: {status}, {attempts} attempts, {hints} hints{error}"],
    "teacher.errorDistribution": ["No s'ha pogut carregar la distribució d'errors.", "No se ha podido cargar la distribución de errores.", "Could not load the error distribution."],
    "teacher.noErrors": ["Cap error registrat ara mateix.", "Ningún error registrado por ahora.", "No errors recorded right now."],
    "teacher.errorExercise": ["Exercici {n}", "Ejercicio {n}", "Exercise {n}"],
    "teacher.mostFrequent": ["{error} · més freqüent", "{error} · más frecuente", "{error} · most frequent"],
    "teacher.errorAlerts": ["No s'han pogut carregar les alertes.", "No se han podido cargar las alertas.", "Could not load alerts."],
    "teacher.noAlerts": ["Cap alerta ara mateix.", "Ninguna alerta por ahora.", "No alerts right now."],
    "teacher.alertMessage": ["{affected} de {total} alumnes: {error} a {exercise}", "{affected} de {total} alumnos: {error} en {exercise}", "{affected} of {total} students: {error} in {exercise}"],
    "teacher.errorPrefix": ["Error: {error}", "Error: {error}", "Error: {error}"],
    "teacher.studentsCount": ["{affected} de {total} alumnes", "{affected} de {total} alumnos", "{affected} of {total} students"],
    "teacher.noEvidence": ["Sense evidències addicionals.", "Sin evidencias adicionales.", "No additional evidence."],
    "teacher.noInsight": ["No hi ha cap lectura de classe disponible.", "No hay ninguna lectura de clase disponible.", "No class insight is available."],
    "teacher.suggestedActivity": ["Activitat suggerida", "Actividad sugerida", "Suggested activity"],
    "teacher.basedOnAttempts": ["Basat en {n} intents", "Basado en {n} intentos", "Based on {n} attempts"],
    "teacher.generated": ["Generat {date}", "Generado {date}", "Generated {date}"],
    "teacher.errorAi": ["La IA no està disponible ara mateix", "La IA no está disponible ahora mismo", "AI is not available right now"],
    "teacher.noEvidenceAvailable": ["Evidències no disponibles", "Evidencias no disponibles", "Evidence unavailable"],
    "teacher.dashboardContinues": ["El dashboard continua funcionant amb les dades de classe.", "El panel sigue funcionando con los datos de clase.", "The dashboard continues to work with class data."],
    "teacher.noAttempts": ["Encara no hi ha intents registrats.", "Todavía no hay intentos registrados.", "No attempts have been recorded yet."],
    "teacher.attemptCount": ["{n} intents registrats{complete}", "{n} intentos registrados{complete}", "{n} attempts recorded{complete}"],
    "teacher.exerciseComplete": [" · exercici completat", " · ejercicio completado", " · exercise completed"],
    "teacher.hintsUsed": ["{n} pistes utilitzades", "{n} pistas utilizadas", "{n} hints used"],
    "teacher.attempt": ["Intent {n} · {status}", "Intento {n} · {status}", "Attempt {n} · {status}"],
    "teacher.passed": ["Passa", "Superado", "Passed"],
    "teacher.failed": ["Encara falla", "Todavía falla", "Still failing"],
    "teacher.diagnosisUnavailable": ["Diagnòstic IA no disponible.", "Diagnóstico IA no disponible.", "AI diagnosis unavailable."],
    "teacher.aiSuggestion": ["✦ Suggeriment IA", "✦ Sugerencia IA", "✦ AI suggestion"],
    "teacher.pattern.repeat": ["Repeteix el mateix error", "Repite el mismo error", "Repeats the same error"],
    "teacher.pattern.changes": ["Canvia d'error", "Cambia de error", "Changes error"],
    "teacher.pattern.progress": ["Progressa", "Progresa", "Making progress"],
    "teacher.patternObserved": ["Patró observat", "Patrón observado", "Observed pattern"],
    "teacher.suggestedFocus": ["Focus suggerit: {text}", "Enfoque sugerido: {text}", "Suggested focus: {text}"],
    "teacher.question": ["Pregunta per fer-li: {text}", "Pregunta para hacerle: {text}", "Question to ask: {text}"],
    "teacher.studentSummary": ["Resum d'activitat de l'alumne", "Resumen de actividad del alumno", "Student activity summary"],
    "teacher.invalidOverview": ["Resposta d'overview invàlida", "Respuesta de overview no válida", "Invalid overview response"],
    "teacher.invalidStudents": ["Resposta d'alumnes invàlida", "Respuesta de alumnos no válida", "Invalid students response"],
    "teacher.invalidErrors": ["Resposta d'errors invàlida", "Respuesta de errores no válida", "Invalid errors response"],
    "teacher.invalidAlerts": ["Resposta d'alertes invàlida", "Respuesta de alertas no válida", "Invalid alerts response"],
    "teacher.invalidSegments": ["Resposta de segments invàlida", "Respuesta de segmentos no válida", "Invalid segments response"],
    "teacher.invalidAi": ["Resposta d'IA invàlida", "Respuesta de IA no válida", "Invalid AI response"],
    "teacher.invalidDiagnosis": ["Diagnòstic no disponible", "Diagnóstico no disponible", "Diagnosis unavailable"],

    // ---------- Menú de configuració ----------
    "cfg.boto": ["Configuració", "Configuración", "Settings"],
    "cfg.rol.student": ["Alumne", "Alumno", "Student"],
    "cfg.rol.teacher": ["Professor", "Profesor", "Teacher"],
    "cfg.idioma": ["Idioma", "Idioma", "Language"],
    "cfg.tema": ["Tema visual", "Tema visual", "Visual theme"],
    "cfg.clar": ["☀️ Clar", "☀️ Claro", "☀️ Light"],
    "cfg.fosc": ["🌙 Fosc", "🌙 Oscuro", "🌙 Dark"],
    "cfg.mida": ["Mida de lletra de l'editor", "Tamaño de letra del editor", "Editor font size"],
    "cfg.petita": ["Petita", "Pequeña", "Small"],
    "cfg.normal": ["Normal", "Normal", "Normal"],
    "cfg.gran": ["Gran", "Grande", "Large"],
    "cfg.pistesAuto": ["Mostrar pistes automàticament", "Mostrar pistas automáticamente", "Show hints automatically"],
    "cfg.pistesAjuda": ["Si està activat, després d'un intent fallit es mostra la pista següent.", "Si está activado, tras un intento fallido se muestra la siguiente pista.", "When on, the next hint is shown after a failed attempt."],
    "cfg.refresc": ["Refresc automàtic del panell (5 s)", "Actualización automática del panel (5 s)", "Auto-refresh dashboard (5 s)"],
    "cfg.animacions": ["Reduir animacions", "Reducir animaciones", "Reduce animations"],
    
    // ---------- Gamificació: camí, rànquing, perfil i insígnies ----------
    "gam.nav.exercicis": ["Exercicis", "Ejercicios", "Exercises"],
    "gam.nav.cami": ["Camí", "Camino", "Path"],
    "gam.nav.perfil": ["Perfil", "Perfil", "Profile"],
    "gam.nivell": ["Nivell {n}", "Nivel {n}", "Level {n}"],
    "gam.lvl.1": ["Aprenent", "Aprendiz", "Apprentice"],
    "gam.lvl.2": ["Explorador", "Explorador", "Explorer"],
    "gam.lvl.3": ["Detectiu", "Detective", "Detective"],
    "gam.lvl.4": ["Depurador", "Depurador", "Debugger"],
    "gam.lvl.5": ["Caçador d'errors", "Cazador de errores", "Bug hunter"],
    "gam.lvl.6": ["Arquitecte", "Arquitecto", "Architect"],
    "gam.lvl.7": ["Mestre", "Maestro", "Master"],
    "gam.lvl.8": ["Sòcrates", "Sócrates", "Socrates"],
    "gam.err": ["No s'han pogut carregar les dades.", "No se han podido cargar los datos.", "Could not load the data."],
    "gam.tier.bronze": ["Bronze", "Bronce", "Bronze"],
    "gam.tier.silver": ["Plata", "Plata", "Silver"],
    "gam.tier.gold": ["Or", "Oro", "Gold"],

    "gam.cami.title": ["Socra · El meu camí", "Socra · Mi camino", "Socra · My path"],
    "gam.cami.h2": ["El teu camí", "Tu camino", "Your path"],
    "gam.cami.sub": ["Cada exercici resolt il·lumina un node. Els teus companys apareixen on s'han quedat.", "Cada ejercicio resuelto ilumina un nodo. Tus compañeros aparecen donde se han quedado.", "Every solved exercise lights up a node. Your classmates show up where they stopped."],
    "gam.cami.tu": ["Tu", "Tú", "You"],
    "gam.cami.seguent": ["Següent", "Siguiente", "Next"],
    "gam.cami.leg.seguent": ["El teu següent pas", "Tu siguiente paso", "Your next step"],
    "gam.rank.h3": ["Rànquing de la classe", "Ranking de la clase", "Class ranking"],
    "gam.rank.primer": ["Ets el primer de la classe! 🎉", "¡Eres el primero de la clase! 🎉", "You're first in the class! 🎉"],
    "gam.rank.repte": ["Et falten {xp} XP per superar {nom}.", "Te faltan {xp} XP para superar a {nom}.", "You need {xp} XP to pass {nom}."],
    "gam.rank.tots": ["Veure tots", "Ver todos", "Show everyone"],
    "gam.rank.menys": ["Veure'n menys", "Ver menos", "Show less"],

    "gam.perfil.title": ["Socra · El meu perfil", "Socra · Mi perfil", "Socra · My profile"],
    "gam.perfil.finsNivell": ["per al nivell següent", "para el siguiente nivel", "towards the next level"],
    "gam.perfil.insignies": ["Insígnies", "Insignias", "Badges"],
    "gam.perfil.guanyades": ["{n} de {total} guanyades", "{n} de {total} ganadas", "{n} of {total} earned"],
    "gam.filtre.totes": ["Totes", "Todas", "All"],
    "gam.filtre.guanyades": ["Guanyades", "Ganadas", "Earned"],
    "gam.filtre.pendents": ["Per aconseguir", "Por conseguir", "To earn"],
    "gam.perfil.comparativa": ["Tu vs la classe", "Tú vs la clase", "You vs the class"],
    "gam.perfil.davant": ["Vas un {n}% per davant de la mitjana de la classe.", "Vas un {n}% por delante de la media de la clase.", "You're {n}% ahead of the class average."],
    "gam.perfil.darrere": ["Vas un {n}% per sota de la mitjana: encara hi ets a temps!", "Vas un {n}% por debajo de la media: ¡aún estás a tiempo!", "You're {n}% below the class average: you can still catch up!"],
    "gam.perfil.classe": ["Classe", "Clase", "Class"],
    "gam.perfil.errors": ["Errors que més et costen", "Errores que más te cuestan", "Errors you struggle with most"],
    "gam.perfil.errorsSub": ["Conèixer-los és el primer pas per dominar-los.", "Conocerlos es el primer paso para dominarlos.", "Knowing them is the first step to mastering them."],
    "gam.perfil.capError": ["Cap error encara 🎉", "Ningún error todavía 🎉", "No errors yet 🎉"],
    "gam.stat.resolts": ["Resolts", "Resueltos", "Solved"],
    "gam.stat.intents": ["Intents", "Intentos", "Attempts"],
    "gam.stat.pistes": ["Pistes usades", "Pistas usadas", "Hints used"],
    "gam.stat.primera": ["A la primera", "A la primera", "First try"],
    "gam.stat.sensePistes": ["Sense pistes", "Sin pistas", "No hints"],
    "gam.err.off_by_one": ["Error d'un de més o de menys", "Error de uno de más o de menos", "Off-by-one"],
    "gam.err.assignacio_vs_comparacio": ["= en lloc de ==", "= en lugar de ==", "= instead of =="],
    "gam.err.condicio_invertida": ["Condició invertida", "Condición invertida", "Inverted condition"],
    "gam.err.variable_no_inicialitzada": ["Variable sense inicialitzar", "Variable sin inicializar", "Uninitialised variable"],
    "gam.err.bucle_infinit": ["Bucle infinit", "Bucle infinito", "Infinite loop"],

    "gam.toast.nova": ["Nova insígnia!", "¡Nueva insignia!", "New badge!"],
    "gam.toast.exercici": ["Exercici resolt", "Ejercicio resuelto", "Exercise solved"],
    "gam.toast.xp": ["+{xp} XP", "+{xp} XP", "+{xp} XP"],

    "gam.badge.master.n": ["Mestre de {concept}", "Maestro de {concept}", "{concept} master"],
    "gam.badge.master.d": ["Resol tots els exercicis de {concept}", "Resuelve todos los ejercicios de {concept}", "Solve every {concept} exercise"],
    "gam.badge.first_solve.n": ["Primer pas", "Primer paso", "First step"],
    "gam.badge.first_solve.d": ["Resol el teu primer exercici", "Resuelve tu primer ejercicio", "Solve your first exercise"],
    "gam.badge.solved_5.n": ["En marxa", "En marcha", "On a roll"],
    "gam.badge.solved_5.d": ["Resol 5 exercicis", "Resuelve 5 ejercicios", "Solve 5 exercises"],
    "gam.badge.solved_10.n": ["Imparable", "Imparable", "Unstoppable"],
    "gam.badge.solved_10.d": ["Resol 10 exercicis", "Resuelve 10 ejercicios", "Solve 10 exercises"],
    "gam.badge.solved_15.n": ["Llegenda", "Leyenda", "Legend"],
    "gam.badge.solved_15.d": ["Resol 15 exercicis", "Resuelve 15 ejercicios", "Solve 15 exercises"],
    "gam.badge.error_tamed.n": ["Error domat", "Error domado", "Error tamed"],
    "gam.badge.error_tamed.d": ["Resol un exercici després de fallar-lo per un error concret", "Resuelve un ejercicio tras fallarlo por un error concreto", "Solve an exercise after failing it with a specific error"],
    "gam.badge.error_tamer.n": ["Domador d'errors", "Domador de errores", "Error tamer"],
    "gam.badge.error_tamer.d": ["Domina 5 errors diferents", "Domina 5 errores distintos", "Master 5 different errors"],
    "gam.badge.persistent.n": ["Insistent", "Insistente", "Persistent"],
    "gam.badge.persistent.d": ["Resol un exercici després de 3 o més intents fallits", "Resuelve un ejercicio tras 3 o más intentos fallidos", "Solve an exercise after 3 or more failed attempts"],
    "gam.badge.streak_3.n": ["Ratxa", "Racha", "Streak"],
    "gam.badge.streak_3.d": ["Resol 3 exercicis seguits a la primera", "Resuelve 3 ejercicios seguidos a la primera", "Solve 3 exercises in a row on the first try"],
    "gam.badge.first_try.n": ["A la primera", "A la primera", "First try"],
    "gam.badge.first_try.d": ["Resol un exercici al primer intent", "Resuelve un ejercicio al primer intento", "Solve an exercise on your first attempt"],
    "gam.badge.no_hints.n": ["Sense pistes", "Sin pistas", "No hints"],
    "gam.badge.no_hints.d": ["Resol un exercici sense demanar cap pista", "Resuelve un ejercicio sin pedir ninguna pista", "Solve an exercise without asking for a hint"],
    "gam.badge.autonomous.n": ["Autònom", "Autónomo", "Self-reliant"],
    "gam.badge.autonomous.d": ["Resol 5 exercicis sense pistes", "Resuelve 5 ejercicios sin pistas", "Solve 5 exercises without hints"],
    "gam.badge.good_hint.n": ["Pista ben usada", "Pista bien usada", "Hint well used"],
    "gam.badge.good_hint.d": ["Demana una pista i resol l'exercici just després", "Pide una pista y resuelve el ejercicio justo después", "Ask for a hint and solve the exercise right after"],
    "gam.badge.pioneer.n": ["Pioner", "Pionero", "Pioneer"],
    "gam.badge.pioneer.d": ["Sigues el primer de la classe a resoldre un exercici", "Sé el primero de la clase en resolver un ejercicio", "Be the first in class to solve an exercise"],
    "gam.badge.giant_slayer.n": ["Caçagegants", "Cazagigantes", "Giant slayer"],
    "gam.badge.giant_slayer.d": ["Resol l'exercici més difícil de la classe", "Resuelve el ejercicio más difícil de la clase", "Solve the class's hardest exercise"],
  };

  function llegeix(clau) { try { return localStorage.getItem(clau); } catch (e) { return null; } }
  function desa(valor) { try { localStorage.setItem(CLAU, valor); } catch (e) {} }

  let lang = llegeix(CLAU) || llegeix("idioma");
  if (!Object.prototype.hasOwnProperty.call(ORDRE, lang)) lang = "ca";
  desa(lang);
  document.documentElement.lang = lang;

  // Torna el text en l'idioma actual; {nom} es substitueix pels valors de "params"
  function t(clau, params) {
    const entrada = Object.prototype.hasOwnProperty.call(D, clau) ? D[clau] : null;
    let text = entrada ? (entrada[ORDRE[lang]] || entrada[0]) : clau;
    if (params) text = text.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(params, k) ? params[k] : m));
    return text;
  }

  // Tradueix els elements marcats amb data-i18n i els seus atributs associats.
  function aplica(arrel) {
    arrel = arrel || document;
    const elements = (selector) => [
      ...(arrel.matches && arrel.matches(selector) ? [arrel] : []),
      ...arrel.querySelectorAll(selector),
    ];
    elements("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    elements("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    elements("[data-i18n-placeholder], [data-i18n-ph]").forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder || el.dataset.i18nPh);
    });
    elements("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    elements("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  }

  function canvia(nou) {
    if (!Object.prototype.hasOwnProperty.call(ORDRE, nou) || nou === lang) return;
    lang = nou;
    desa(lang);
    document.documentElement.lang = lang;
    aplica(document);
    document.dispatchEvent(new CustomEvent("idioma-canviat", { detail: { lang: lang } }));
  }

  function creaModalConfiguracio() {
    const fons = document.createElement("div");
    fons.className = "settings-backdrop";
    fons.id = "modal-configuracio";
    fons.hidden = true;
    fons.innerHTML = `
      <section class="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabindex="-1">
        <header class="settings-modal-header">
          <h2 id="settings-title" data-i18n="cfg.title">Configuració i perfil</h2>
          <button class="settings-close" type="button" aria-label="Tanca la configuració" data-i18n-aria="cfg.close">×</button>
        </header>
        <div class="settings-profile" data-i18n-aria="cfg.usuariAria">
          <p class="settings-user-name"></p>
          <span class="settings-user-role"></span>
        </div>
        <div class="settings-language">
          <label for="settings-language" data-i18n="cfg.idioma">Idioma</label>
          <select id="settings-language" class="settings-language-select" aria-label="Selecciona l'idioma de la interfície" data-i18n-aria="cfg.idiomaAria"></select>
        </div>
      </section>`;
    document.body.append(fons);

    const modal = fons.querySelector(".settings-modal");
    const selector = fons.querySelector("#settings-language");
    const perfil = fons.querySelector(".settings-profile");
    const botoTancar = fons.querySelector(".settings-close");
    const botonsSortir = [];
    let focusPrevi = null;

    Object.entries(IDIOMES).forEach(([codi, nom]) => {
      const opcio = document.createElement("option");
      opcio.value = codi;
      opcio.textContent = nom;
      selector.append(opcio);
    });

    function actualitzaPerfil() {
      let role = llegeix("role");
      const ruta = location.pathname.toLowerCase();
      if (!role && ruta.endsWith("teacher.html")) role = "teacher";
      if (!role && (ruta.endsWith("student.html") || ruta.endsWith("exercise.html"))) role = "student";
      const autenticat = Boolean(llegeix("token") || llegeix("role") || role);
      perfil.hidden = !autenticat;
      botonsSortir.forEach((boto) => { boto.hidden = !autenticat; });
      if (!autenticat) return;
      const nom = llegeix("full_name") || llegeix("username") || llegeix("user") || t("cfg.noName");
      fons.querySelector(".settings-user-name").textContent = nom;
      fons.querySelector(".settings-user-role").textContent = t(`cfg.rol.${role}`) === `cfg.rol.${role}`
        ? t("cfg.roleUnknown")
        : t(`cfg.rol.${role}`);
    }

    function tanca() {
      if (fons.hidden) return;
      fons.hidden = true;
      document.body.classList.remove("settings-open");
      if (focusPrevi instanceof HTMLElement) focusPrevi.focus();
    }

    function tancaSessio() {
      const preferencia = llegeix(CLAU);
      try {
        localStorage.clear();
        if (preferencia) localStorage.setItem(CLAU, preferencia);
      } catch (e) {}
      location.href = "index.html";
    }

    document.querySelectorAll(".btn-configuracio").forEach((boto) => {
      boto.addEventListener("click", () => {
        focusPrevi = boto;
        actualitzaPerfil();
        selector.value = lang;
        fons.hidden = false;
        document.body.classList.add("settings-open");
        aplica(fons);
        botoTancar.focus();
      });
      const botoSortir = document.createElement("button");
      botoSortir.className = "btn-configuracio btn-sortir";
      botoSortir.type = "button";
      botoSortir.setAttribute("aria-label", t("cfg.sortir"));
      botoSortir.setAttribute("title", t("cfg.sortir"));
      botoSortir.dataset.i18nAria = "cfg.sortir";
      botoSortir.dataset.i18nTitle = "cfg.sortir";
      botoSortir.hidden = true;
      botoSortir.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 17l5-5-5-5m5 5H3m8-7h8v14h-8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg>';
      boto.insertAdjacentElement("afterend", botoSortir);
      botoSortir.addEventListener("click", tancaSessio);
      botonsSortir.push(botoSortir);
    });
    botoTancar.addEventListener("click", tanca);
    fons.addEventListener("click", (event) => {
      if (event.target === fons) tanca();
    });
    selector.addEventListener("change", () => canvia(selector.value));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !fons.hidden) tanca();
    });
    document.addEventListener("idioma-canviat", () => {
      selector.value = lang;
      actualitzaPerfil();
    });
  }

  window.t = t;
  window.i18n = { t: t, aplica: aplica, canvia: canvia, IDIOMES: IDIOMES, get lang() { return lang; } };

  document.addEventListener("DOMContentLoaded", function () {
    aplica(document);
    creaModalConfiguracio();
    document.dispatchEvent(new CustomEvent("idioma-canviat", { detail: { lang: lang, initial: true } }));
  });
})();