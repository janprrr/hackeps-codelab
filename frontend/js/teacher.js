import { apiFetch } from "./api.js";

if (localStorage.getItem("role") !== "teacher") location.href = "index.html";

// Interruptor: true = dades de mentida; false = backend de veritat
const MOCK = false;

// ---------- DADES DE MENTIDA (només es fan servir si MOCK = true) ----------
const MOCK_OVERVIEW = [
  { exercise_id: 1, title: "Suma fins a N",        success_rate: 0.4, avg_attempts: 3.2, avg_hints: 1.8 },
  { exercise_id: 2, title: "= o ==",               success_rate: 0.8, avg_attempts: 1.6, avg_hints: 0.6 },
  { exercise_id: 3, title: "Condició invertida",   success_rate: 0.6, avg_attempts: 2.4, avg_hints: 1.2 },
  { exercise_id: 4, title: "Variable sense valor", success_rate: 0.2, avg_attempts: 4.0, avg_hints: 2.4 },
  { exercise_id: 5, title: "Bucle infinit",        success_rate: 0.6, avg_attempts: 2.0, avg_hints: 1.0 },
];
const MOCK_STUDENTS = [
  { student: "Anna", exercises: [
    { status: "done", attempts: 2, hints: 1 }, { status: "done", attempts: 1, hints: 0 },
    { status: "in_progress", attempts: 2, hints: 1 }, { status: "stuck", attempts: 5, hints: 3 },
    { status: "pending", attempts: 0, hints: 0 } ] },
  { student: "Marc", exercises: [
    { status: "stuck", attempts: 6, hints: 3 }, { status: "done", attempts: 2, hints: 1 },
    { status: "done", attempts: 3, hints: 2 }, { status: "stuck", attempts: 4, hints: 3 },
    { status: "done", attempts: 2, hints: 1 } ] },
  { student: "Laia", exercises: [
    { status: "in_progress", attempts: 3, hints: 2 }, { status: "done", attempts: 1, hints: 0 },
    { status: "done", attempts: 2, hints: 1 }, { status: "stuck", attempts: 5, hints: 2 },
    { status: "in_progress", attempts: 1, hints: 0 } ] },
];
const MOCK_ALERTS = [
  { text: "3 de 5 fallen off_by_one a l'exercici 1" },
  { text: "4 de 5 no inicialitzen la variable a l'exercici 4" },
];

// ---------- AJUDES ----------
// Evita que un text amb símbols rars trenqui la pàgina
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const ETIQUETA = { done: "Fet", in_progress: "En curs", stuck: "Encallat", pending: "Pendent" };
const COLOR    = { done: "verd", in_progress: "groc", stuck: "vermell", pending: "gris" };

// Si MOCK és true torna les dades de mentida; si no, demana al backend
async function carrega(ruta, dadesMock) {
  return MOCK ? dadesMock : apiFetch(ruta);
}

// ---------- PINTAR EL DASHBOARD ----------
function pintaResum(overview, hardestExerciseId) {
  // L'exercici més difícil és el que té la taxa d'èxit més baixa
  const mesDificil = overview.reduce((a, b) => !a || a.success_rate > b.success_rate ? b : a, null);
  const idMesDificil = hardestExerciseId === undefined ? mesDificil?.exercise_id : hardestExerciseId;
  document.getElementById("targetes").innerHTML = overview.map((ex) => {
    const esDificil = ex.exercise_id === idMesDificil;
    return `
      <article class="targeta-ex ${esDificil ? "dificil" : ""}">
        <h3>${esc(ex.title)}</h3>
        <p class="gran">${Math.round(ex.success_rate * 100)}%</p>
        <p>d'èxit · ${ex.avg_attempts.toFixed(1)} intents · ${ex.avg_hints.toFixed(1)} pistes de mitjana</p>
        ${esDificil ? '<span class="etiqueta">Més difícil</span>' : ""}
      </article>`;
  }).join("");
}

function pintaTaula(overview, alumnes) {
  const capcalera = "<tr><th>Alumne</th>" +
    overview.map((ex) => `<th>${esc(ex.title)}</th>`).join("") + "</tr>";
  const files = alumnes.map((a) =>
    "<tr><td>" + esc(a.student) + "</td>" +
    a.exercises.map((c) => `
      <td>
        <span class="estat ${COLOR[c.status]}">${ETIQUETA[c.status]}</span>
        <small>${c.attempts} intents · ${c.hints} pistes</small>
      </td>`).join("") + "</tr>").join("");
  document.getElementById("taula").innerHTML = `<thead>${capcalera}</thead><tbody>${files}</tbody>`;
}

function pintaAlertes(alertes) {
  const llista = document.getElementById("alertes");
  llista.innerHTML = alertes.length === 0
    ? "<li>Cap alerta ara mateix.</li>"
    : alertes.map((a) => `<li>⚠️ ${esc(a.text || `${a.students_affected} de ${a.students_total} fallen ${a.error_type} a l'exercici ${a.exercise_id}`)}</li>`).join("");
}

function pintaErrors(errors) {
  const llista = document.getElementById("errors");
  llista.innerHTML = errors.flatMap((ex) => Object.entries(ex.counts).map(([tipus, total]) =>
    `<li>Exercici ${esc(ex.exercise_id)} · ${esc(tipus)}: ${total}</li>`)).join("") || "<li>Cap error registrat.</li>";
}

// ---------- CARREGAR-HO TOT ----------
const seccioErrors = document.createElement("section");
seccioErrors.innerHTML = '<h2>Errors més comuns</h2><ul id="errors"></ul>';
document.querySelector(".dashboard").append(seccioErrors);

async function carregaTot() {
  try {
    const [overviewResponse, alumnes, alertes, errors] = await Promise.all([
      carrega("/api/dashboard/overview", MOCK_OVERVIEW),
      carrega("/api/dashboard/students", MOCK_STUDENTS),
      carrega("/api/dashboard/alerts", MOCK_ALERTS),
      carrega("/api/dashboard/errors", []),
    ]);
    const overview = MOCK ? overviewResponse : overviewResponse.exercises;
    const hardestExerciseId = MOCK ? undefined : overviewResponse.hardest_exercise_id;
    const alumnesAgrupats = MOCK ? alumnes : alumnes.reduce((acc, fila) => {
      let alumne = acc.find((a) => a.student_id === fila.student_id);
      if (!alumne) {
        alumne = { student_id: fila.student_id, student: fila.full_name, exercises: [] };
        acc.push(alumne);
      }
      alumne.exercises.push({ status: fila.status, attempts: fila.attempts, hints: fila.hints_used });
      return acc;
    }, []);
    pintaResum(overview, hardestExerciseId);
    pintaTaula(overview, alumnesAgrupats);
    pintaAlertes(alertes);
    pintaErrors(errors);
  } catch (error) {
    console.error(error);
    document.getElementById("alertes").innerHTML = "<li>No es poden carregar les dades.</li>";
  }
}

carregaTot();
setInterval(carregaTot, 5000);   // l'spec demana refresc cada 5 segons

document.getElementById("btn-sortir").onclick = () => {
  localStorage.clear();
  location.href = "index.html";
};