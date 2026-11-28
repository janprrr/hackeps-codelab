import { apiFetch } from "./api.js";

// true = dades de mentida; false = backend de veritat
const MOCK = false;

// Si no hi ha sessió d'alumne, tornem al login
if (!MOCK && localStorage.getItem("role") !== "student") location.href = "index.html";

const MOCK_EXERCICIS = [
  { id: 1, title: "Suma fins a N",        concept: "Bucles",     status: "done",    attempts_count: 2 },
  { id: 2, title: "= o ==",               concept: "Condicions", status: "pending", attempts_count: 3 },
  { id: 3, title: "Condició invertida",   concept: "Condicions", status: "pending", attempts_count: 0 },
  { id: 4, title: "Variable sense valor", concept: "Variables",  status: "pending", attempts_count: 0 },
  { id: 5, title: "Bucle infinit",        concept: "Bucles",     status: "pending", attempts_count: 0 },
];

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const ETIQUETA = { done: "Fet", in_progress: "En curs", pending: "Pendent" };
const COLOR    = { done: "verd", in_progress: "groc", pending: "gris" };

// El backend només diu done/pending. Si no està fet però ja hi ha intents, és "En curs".
function estatReal(e) {
  if (e.status === "done") return "done";
  return (e.attempts_count || 0) > 0 ? "in_progress" : "pending";
}

function pinta(exercicis) {
  const fets = exercicis.filter((e) => e.status === "done").length;
  const total = exercicis.length || 1;
  document.getElementById("progres-text").textContent =
    `${fets} de ${exercicis.length} exercicis fets`;
  setTimeout(() => {
    document.getElementById("progres-barra").style.width = (fets / total) * 100 + "%";
  }, 80);

  document.getElementById("llista").innerHTML = exercicis.map((e, i) => {
    const estat = estatReal(e);
    return `
      <a class="ex-card" href="exercise.html?id=${encodeURIComponent(e.id)}" style="--i:${i}">
        <span class="estat ${COLOR[estat]}">${ETIQUETA[estat]}</span>
        <h3>${esc(e.title)}</h3>
        <p class="concepte">${esc(e.concept)} · ${e.attempts_count || 0} intents</p>
      </a>`;
  }).join("");
}

async function iniciar() {
  try {
    const exercicis = MOCK ? MOCK_EXERCICIS : await apiFetch("/api/exercises");
    pinta(exercicis);
  } catch (error) {
    console.error(error);
    document.getElementById("llista").textContent = "No s'han pogut carregar els exercicis.";
  }
}

document.getElementById("btn-sortir").onclick = () => {
  localStorage.clear();
  location.href = "index.html";
};

iniciar();