import { apiFetch } from "./api.js";

// Interruptor: true = dades de mentida; false = backend de veritat
const MOCK = true;

// Si no hi ha sessió d'alumne, tornem al login (només amb backend de veritat)
if (!MOCK && localStorage.getItem("role") !== "student") location.href = "index.html";

const MOCK_EXERCICIS = [
  { id: 1, title: "Suma fins a N",        concept: "Bucles",     status: "done",        attempts: 2 },
  { id: 2, title: "= o ==",               concept: "Condicions", status: "in_progress", attempts: 3 },
  { id: 3, title: "Condició invertida",   concept: "Condicions", status: "pending",     attempts: 0 },
  { id: 4, title: "Variable sense valor", concept: "Variables",  status: "pending",     attempts: 0 },
  { id: 5, title: "Bucle infinit",        concept: "Bucles",     status: "pending",     attempts: 0 },
];

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const ETIQUETA = { done: "Fet", in_progress: "En curs", pending: "Pendent" };
const COLOR    = { done: "verd", in_progress: "groc", pending: "gris" };

function pinta(exercicis) {
  const fets = exercicis.filter((e) => e.status === "done").length;
  const total = exercicis.length || 1;
  document.getElementById("progres-text").textContent =
    `${fets} de ${exercicis.length} exercicis fets`;
  // Petit retard perquè la barra s'ompli amb animació
  setTimeout(() => {
    document.getElementById("progres-barra").style.width = (fets / total) * 100 + "%";
  }, 80);

  document.getElementById("llista").innerHTML = exercicis.map((e, i) => `
    <a class="ex-card" href="exercise.html?id=${encodeURIComponent(e.id)}" style="--i:${i}">
      <span class="estat ${COLOR[e.status] || "gris"}">${ETIQUETA[e.status] || esc(e.status)}</span>
      <h3>${esc(e.title)}</h3>
      <p class="concepte">${esc(e.concept)} · ${e.attempts} intents</p>
    </a>`).join("");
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