import { apiFetch } from "./api.js";
import { celebra } from "./gamificacio.js";

const t = window.t;

// Interruptor: true = dades de mentida; false = backend de veritat
const MOCK = false;

if (!MOCK && localStorage.getItem("role") !== "student") location.href = "index.html";

// L'id de l'exercici ve a l'adreça: exercise.html?id=1
const id = new URLSearchParams(location.search).get("id") || "1";

// ---------- DADES DE MENTIDA ----------
// "ok" és el tros de codi que fa passar l'exercici (només per al mock)
const MOCK_EXERCICIS = {
  1: { title: "Suma fins a N", concept: "Bucles",
       description: "Aquesta funció hauria de sumar els números de 1 a n, però no ho fa bé. Troba l'error.",
       buggy_code: "def suma(n):\n    total = 0\n    for i in range(1, n):\n        total += i\n    return total\n",
       hints: ["Mira què passa amb l'últim valor del bucle.", "Comprova fins on arriba `range(1, n)`.", "`range` no inclou el valor final. Què hauries de posar-hi?"] },
  2: { title: "= o ==", concept: "Condicions",
       description: "Aquesta funció hauria de dir si x és zero, però Python es queixa.",
       buggy_code: "def es_zero(x):\n    if x = 0:\n        return True\n    return False\n",
       hints: ["Mira l'operador de la condició del if.", "Un sol signe igual serveix per guardar valors, no per comparar.", "Per comparar dos valors cal un operador de dos signes."] },
  3: { title: "Condició invertida", concept: "Condicions",
       description: "Hauria de tornar el número més gran, però torna el més petit.",
       buggy_code: "def major(a, b):\n    if a < b:\n        return a\n    return b\n",
       hints: ["Prova-ho amb a = 5 i b = 2. Què torna?", "Mira el sentit de la comparació.", "Ara torna `a` quan `a` és més petit. Què hauria de comprovar?"] },
  4: { title: "Variable sense valor", concept: "Variables",
       description: "Aquesta funció hauria de tornar el màxim d'una llista, però dona error.",
       buggy_code: "def maxim(llista):\n    for x in llista:\n        if x > m:\n            m = x\n    return m\n",
       hints: ["Llegeix l'error que surt: quina variable no existeix?", "Abans del bucle, `m` encara no té cap valor.", "Quin valor inicial té sentit per `m` abans de comparar?"] },
  5: { title: "Bucle infinit", concept: "Bucles",
       description: "Aquesta funció hauria de sumar fins a n, però no acaba mai.",
       buggy_code: "def suma_fins(n):\n    total = 0\n    i = 0\n    while i < n:\n        total += i\n    return total\n",
       hints: ["Què fa que el `while` s'aturi algun cop?", "Dins del bucle, quina variable de la condició canvia?", "Si `i` no canvia, la condició és sempre certa."] },
};
let nivellMock = 0;

// ---------- AJUDES ----------
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const codi = document.getElementById("codi");
const btnExecutar = document.getElementById("btn-executar");
const btnPista = document.getElementById("btn-pista");
const caixaResultat = document.getElementById("resultat");
const caixaPistes = document.getElementById("pistes");
let pistesRestants = 3;
let exerciciActual = null;
let resultatActual = null;
let resultatError = null;
let comprovant = false;
let pistesMostrades = [];
let pistaError = null;
let pistaCarregant = false;
let carregaError = false;

// ---------- CRIDES (mock o backend) ----------
async function carregaExercici() {
  if (MOCK) return MOCK_EXERCICIS[id] || MOCK_EXERCICIS[1];
  return apiFetch(`/api/exercises/${encodeURIComponent(id)}`);
}

async function executaCodi(text) {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 600));      // simula l'espera
    const ex = MOCK_EXERCICIS[id] || MOCK_EXERCICIS[1];
    const passa = text.replace(/\s/g, "").includes(ex.ok);
    return { passed: passa, tests_passed: passa ? 3 : 1, tests_total: 3,
             message: passa ? "" : "Hi ha tests que no donen el resultat esperat." };
  }
  return apiFetch("/api/attempts", {
    method: "POST",
    body: JSON.stringify({ exercise_id: Number(id), code: text }),
  });
}

async function demanaPista() {
  if (MOCK) {
    const ex = MOCK_EXERCICIS[id] || MOCK_EXERCICIS[1];
    nivellMock += 1;
    return { level: nivellMock, hint: ex.hints[nivellMock - 1], hints_remaining: Math.max(0, 3 - nivellMock) };
  }
  const token = localStorage.getItem("token");
  const response = await fetch((location.port === "8000" ? "" : "http://127.0.0.1:8000") + "/api/hints", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify({ exercise_id: Number(id) }),
  });
  const data = await response.json();
  if (response.status === 401) {
    localStorage.removeItem("token");
    location.href = "index.html";
  }
  if (!response.ok) {
    const error = new Error(data.detail || "Error " + response.status);
    error.status = response.status;
    throw error;
  }
  return data;
}

// ---------- PINTAR ----------
function renderResultat() {
  if (comprovant) {
    caixaResultat.innerHTML = `<div class="resultat">${esc(t("exercise.checking"))}</div>`;
    return;
  }
  if (resultatError) {
    caixaResultat.innerHTML = `<div class="resultat ko">${esc(t(resultatError))}</div>`;
    return;
  }
  if (!resultatActual) {
    caixaResultat.replaceChildren();
    return;
  }
  const r = resultatActual;
  const punts = Array.from({ length: r.tests_total }, (_, i) =>
    `<span class="punt ${i < r.tests_passed ? "ok" : "ko"}"></span>`).join("");
  caixaResultat.innerHTML = r.passed
    ? `<div class="resultat ok"><strong>${esc(t("exercise.correct"))}</strong> ${esc(t("exercise.passed"))}
         <div class="punts">${punts}</div></div>`
    : `<div class="resultat ko"><strong>${esc(t("exercise.notYet"))}</strong> ${esc(t("exercise.testsPassed", { ok: r.tests_passed, total: r.tests_total }))}
         ${r.message ? `<br><small>${esc(r.message)}</small>` : ""}
         <div class="punts">${punts}</div>
         <p>${esc(t("exercise.tryAgain"))}</p></div>`;
}

function actualitzaBotoPista() {
  btnPista.textContent = pistaCarregant
    ? t("exercise.hintLoading")
    : pistesRestants <= 0
    ? t("exercici.sensePistes")
    : t("exercici.pista", { n: pistesRestants });
  btnPista.disabled = pistaCarregant || pistesRestants <= 0;
  btnPista.dataset.hintsRemaining = String(pistesRestants);
  const estat = t("exercise.hintsRemaining", { n: pistesRestants });
  document.getElementById("pista-estat").textContent = estat;
  document.getElementById("pista-llumetes").setAttribute("aria-label", estat);
}

function renderPistes() {
  caixaPistes.replaceChildren();
  pistesMostrades.forEach((pista) => {
    const element = document.createElement("div");
    element.className = "pista";
    const titol = document.createElement("strong");
    titol.textContent = t("exercise.hintLabel", { n: pista.level });
    element.append(titol, document.createTextNode(` ${pista.hint}`));
    caixaPistes.append(element);
  });
  if (pistaError) {
    const error = document.createElement("div");
    error.className = "pista";
    error.textContent = t(pistaError);
    caixaPistes.append(error);
  }
}

// ---------- ESDEVENIMENTS ----------
btnExecutar.addEventListener("click", async () => {
  if (window.Mascota && window.Mascota.estat) window.Mascota.estat("pensant");
  btnExecutar.disabled = true;
  comprovant = true;
  resultatActual = null;
  resultatError = null;
  renderResultat();
  try {
    resultatActual = await executaCodi(codi.value);
    renderResultat();
    if (resultatActual.passed) celebra(resultatActual);
    if (window.Mascota && window.Mascota.estat) window.Mascota.estat(resultatActual.passed ? "content" : "animant");
  } catch (error) {
    console.error(error);
    resultatError = "exercise.errorCheck";
    if (window.Mascota && window.Mascota.estat) window.Mascota.estat("repos");
  } finally {
    comprovant = false;
    renderResultat();
    btnExecutar.disabled = false;
  }
});

btnPista.addEventListener("click", async () => {
  if (window.Mascota && window.Mascota.estat) window.Mascota.estat("pista");
  pistaCarregant = true;
  pistaError = null;
  actualitzaBotoPista();
  try {
    const r = await demanaPista();
    pistesRestants = r.hints_remaining;
    pistesMostrades.push({ level: r.level, hint: r.hint });
  } catch (error) {
    console.error(error);
    pistaError = error.status === 409 ? "exercise.hintLimit" : "exercise.errorHint";
  } finally {
    pistaCarregant = false;
    renderPistes();
    actualitzaBotoPista();
  }
});

// La tecla Tab escriu 4 espais dins l'editor (important per a Python)
codi.addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    codi.setRangeText("    ", codi.selectionStart, codi.selectionEnd, "end");
  }
});

// ---------- INICI ----------
(async function iniciar() {
  try {
    const ex = await carregaExercici();
    exerciciActual = ex;
    carregaError = false;
    document.getElementById("concepte").textContent = ex.concept || "";
    document.getElementById("titol").textContent = ex.title;
    document.getElementById("descripcio").textContent = ex.description;
    codi.value = ex.buggy_code;
    actualitzaBotoPista();
  } catch (error) {
    console.error(error);
    carregaError = true;
    document.getElementById("titol").textContent = t("exercise.errorLoad");
  }
})();

document.addEventListener("idioma-canviat", () => {
  if (resultatActual || resultatError || comprovant) renderResultat();
  if (pistesMostrades.length || pistaError) renderPistes();
  if (exerciciActual) {
    document.getElementById("titol").textContent = exerciciActual.title;
    document.getElementById("descripcio").textContent = exerciciActual.description;
    document.getElementById("concepte").textContent = exerciciActual.concept || "";
  } else if (carregaError) {
    document.getElementById("titol").textContent = t("exercise.errorLoad");
  } else {
    document.getElementById("titol").textContent = t("exercise.loading");
  }
  actualitzaBotoPista();
});