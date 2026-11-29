// Idiomes de Socra: català (ca), castellà (es) i anglès (en).
// Cada text té 3 versions, en aquest ordre: [català, castellà, anglès].
// Per afegir un text nou: posa'l aquí i fes-lo servir amb t("clau") o data-i18n="clau".
(function () {
  const CLAU = "idioma";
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
    "cfg.sortir": ["⎋ Tancar sessió", "⎋ Cerrar sesión", "⎋ Log out"],
  };

  function llegeix() { try { return localStorage.getItem(CLAU); } catch (e) { return null; } }
  function desa(valor) { try { localStorage.setItem(CLAU, valor); } catch (e) {} }

  let lang = llegeix();
  if (!(lang in ORDRE)) lang = "ca";
  document.documentElement.lang = lang;

  // Torna el text en l'idioma actual; {nom} es substitueix pels valors de "params"
  function t(clau, params) {
    const entrada = D[clau];
    let text = entrada ? (entrada[ORDRE[lang]] || entrada[0]) : clau;
    if (params) text = text.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
    return text;
  }

  // Tradueix els elements marcats amb data-i18n (text), data-i18n-html, data-i18n-ph, data-i18n-aria, data-i18n-title
  function aplica(arrel) {
    arrel = arrel || document;
    arrel.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    arrel.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    arrel.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    arrel.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    arrel.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  }

  function canvia(nou) {
    if (!(nou in ORDRE) || nou === lang) return;
    lang = nou;
    desa(lang);
    document.documentElement.lang = lang;
    aplica(document);
    document.dispatchEvent(new CustomEvent("idioma-canviat", { detail: { lang: lang } }));
  }

  window.t = t;
  window.i18n = { t: t, aplica: aplica, canvia: canvia, IDIOMES: IDIOMES, get lang() { return lang; } };

  document.addEventListener("DOMContentLoaded", function () {
    aplica(document);
    // Selector petit d'idioma per a la pantalla de login (no hi ha menú de configuració)
    const lloc = document.getElementById("idioma-login");
    if (lloc) {
      const sel = document.createElement("select");
      sel.className = "select-idioma";
      sel.setAttribute("aria-label", "Idioma / Language");
      Object.keys(IDIOMES).forEach(function (codi) {
        const o = document.createElement("option");
        o.value = codi; o.textContent = IDIOMES[codi];
        sel.appendChild(o);
      });
      sel.value = lang;
      sel.addEventListener("change", function () { canvia(sel.value); });
      lloc.appendChild(sel);
    }
  });
})();