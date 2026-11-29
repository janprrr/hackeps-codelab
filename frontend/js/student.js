import { apiFetch } from "./api.js";

// Interruptor: true = dades de mentida; false = backend de veritat
const MOCK = false;

// Si no hi ha sessió d'alumne, tornem al login (només amb backend de veritat)
if (!MOCK && localStorage.getItem("role") !== "student") location.href = "index.html";

const MOCK_EXERCICIS = [
  { id: 1, title: "Suma fins a N",        concept: "Bucles",     status: "done",        attempts_count: 2 },
  { id: 2, title: "= o ==",               concept: "Condicions", status: "in_progress", attempts_count: 3 },
  { id: 3, title: "Condició invertida",   concept: "Condicions", status: "pending",     attempts_count: 0 },
  { id: 4, title: "Variable sense valor", concept: "Variables",  status: "pending",     attempts_count: 0 },
  { id: 5, title: "Bucle infinit",        concept: "Bucles",     status: "pending",     attempts_count: 0 },
];

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const ETIQUETA = { done: "Fet", in_progress: "En curs", stuck: "Encallat", pending: "Pendent" };
const COLOR    = { done: "verd", in_progress: "groc", stuck: "vermell", pending: "gris" };

function pinta(exercicis) {
  const fets = exercicis.filter((e) => e.status === "done").length;
  const total = exercicis.length || 1;
  document.getElementById("progres-text").textContent =
    `${fets} de ${exercicis.length} exercicis fets`;
  // Petit retard perquè la barra s'ompli amb animació
  setTimeout(() => {
    document.getElementById("progres-barra").style.width = (fets / total) * 100 + "%";
  }, 80);

  const ordreConceptes = ["condicionals", "bucles", "variables", "llistes", "algoritmes"];
  const grups = new Map();
  exercicis.forEach((e) => {
    if (!grups.has(e.concept)) grups.set(e.concept, []);
    grups.get(e.concept).push(e);
  });
  const conceptes = [
    ...ordreConceptes.filter((concept) => grups.has(concept)),
    ...[...grups.keys()].filter((concept) => !ordreConceptes.includes(concept)),
  ];
  let i = 0;
  document.getElementById("llista").innerHTML = conceptes.map((concept) => {
    const exercicisDelTema = grups.get(concept);
    const fetsDelTema = exercicisDelTema.filter((e) => e.status === "done").length;
    return `
    <h2 style="grid-column: 1 / -1;">${esc(concept.charAt(0).toUpperCase() + concept.slice(1))} <span class="subtitol">${fetsDelTema}/${exercicisDelTema.length} fets</span></h2>
    ${exercicisDelTema.map((e) => `
    <a class="ex-card" href="exercise.html?id=${encodeURIComponent(e.id)}" style="--i:${i++}">
      <span class="estat ${COLOR[e.status] || "gris"}">${ETIQUETA[e.status] || esc(e.status)}</span>
      <h3>${esc(e.title)}</h3>
      <p class="concepte">${esc(e.concept)} · ${e.attempts_count} intents</p>
    </a>`).join("")}`;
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