import { apiFetch } from "./api.js";

// Interruptor: true = dades de mentida; false = backend de veritat
const MOCK = false;
const MOCK_PISTES = true;

if (!MOCK && localStorage.getItem("role") !== "student") location.href = "index.html";

// L'id de l'exercici ve a l'adreça: exercise.html?id=1
const id = new URLSearchParams(location.search).get("id") || "1";

// ---------- DADES DE MENTIDA ----------
// "ok" és el tros de codi que fa passar l'exercici (només per al mock)
const MOCK_EXERCICIS = {
  1: { title: "Suma fins a N", concept: "Bucles",
       description: "Aquesta funció hauria de sumar els números de 1 a n, però no ho fa bé. Troba l'error.",
       buggy_code: "def suma(n):\n    total = 0\n    for i in range(1, n):\n        total += i\n    return total\n",
       ok: "range(1,n+1)",
       hints: ["Mira què passa amb l'últim valor del bucle.", "Comprova fins on arriba `range(1, n)`.", "`range` no inclou el valor final. Què hauries de posar-hi?"] },
  2: { title: "= o ==", concept: "Condicions",
       description: "Aquesta funció hauria de dir si x és zero, però Python es queixa.",
       buggy_code: "def es_zero(x):\n    if x = 0:\n        return True\n    return False\n",
       ok: "x==0",
       hints: ["Mira l'operador de la condició del if.", "Un sol signe igual serveix per guardar valors, no per comparar.", "Per comparar dos valors cal un operador de dos signes."] },
  3: { title: "Condició invertida", concept: "Condicions",
       description: "Hauria de tornar el número més gran, però torna el més petit.",
       buggy_code: "def major(a, b):\n    if a < b:\n        return a\n    return b\n",
       ok: "a>b",
       hints: ["Prova-ho amb a = 5 i b = 2. Què torna?", "Mira el sentit de la comparació.", "Ara torna `a` quan `a` és més petit. Què hauria de comprovar?"] },
  4: { title: "Variable sense valor", concept: "Variables",
       description: "Aquesta funció hauria de tornar el màxim d'una llista, però dona error.",
       buggy_code: "def maxim(llista):\n    for x in llista:\n        if x > m:\n            m = x\n    return m\n",
       ok: "m=llista[0]",
       hints: ["Llegeix l'error que surt: quina variable no existeix?", "Abans del bucle, `m` encara no té cap valor.", "Quin valor inicial té sentit per `m` abans de comparar?"] },
  5: { title: "Bucle infinit", concept: "Bucles",
       description: "Aquesta funció hauria de sumar fins a n, però no acaba mai.",
       buggy_code: "def suma_fins(n):\n    total = 0\n    i = 0\n    while i < n:\n        total += i\n    return total\n",
       ok: "i+=1",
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
let pistesUsades = 0;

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
             error_message: passa ? "" : "Hi ha tests que no donen el resultat esperat." };
  }
  return apiFetch("/api/attempts", {
    method: "POST",
    body: JSON.stringify({ exercise_id: Number(id), code: text }),
  });
}

async function demanaPista() {
if (MOCK_PISTES) {
    const ex = MOCK_EXERCICIS[id] || MOCK_EXERCICIS[1];
    nivellMock += 1;
    return { level: nivellMock, hint: ex.hints[nivellMock - 1] };
  }
  return apiFetch("/api/hints", {
    method: "POST",
    body: JSON.stringify({ exercise_id: Number(id) }),
  });
}

// ---------- PINTAR ----------
function mostraResultat(r) {
  const punts = Array.from({ length: r.tests_total }, (_, i) =>
    `<span class="punt ${i < r.tests_passed ? "ok" : "ko"}"></span>`).join("");
  caixaResultat.innerHTML = r.passed
    ? `<div class="resultat ok"><strong>🎉 Correcte!</strong> Has superat tots els tests.
         <div class="punts">${punts}</div></div>`
    : `<div class="resultat ko"><strong>Encara no.</strong> ${r.tests_passed} de ${r.tests_total} tests superats.
         ${(r.message || (r.message || r.error_message)) ? `<br><small>${esc((r.message || r.error_message))}</small>` : ""}
         <div class="punts">${punts}</div>
         <p>Prova de nou o demana una pista.</p></div>`;
}

function actualitzaBotoPista() {
  btnPista.textContent = pistesUsades >= 3
    ? "💡 No hi ha més pistes"
    : `💡 Demanar pista (${pistesUsades}/3)`;
  btnPista.disabled = pistesUsades >= 3;
}

// ---------- ESDEVENIMENTS ----------
btnExecutar.addEventListener("click", async () => {
  btnExecutar.disabled = true;
  caixaResultat.innerHTML = `<div class="resultat">Comprovant...</div>`;
  try {
    mostraResultat(await executaCodi(codi.value));
  } catch (error) {
    console.error(error);
    caixaResultat.innerHTML = `<div class="resultat ko">No s'ha pogut comprovar el codi. Torna-ho a provar.</div>`;
  }
  btnExecutar.disabled = false;
});

btnPista.addEventListener("click", async () => {
  btnPista.disabled = true;
  try {
    const r = await demanaPista();
    pistesUsades = r.level;
    caixaPistes.insertAdjacentHTML("beforeend",
      `<div class="pista"><strong>Pista ${r.level}:</strong> ${esc(r.hint)}</div>`);
  } catch (error) {
    console.error(error);
    caixaPistes.insertAdjacentHTML("beforeend",
      `<div class="pista">No s'ha pogut obtenir la pista.</div>`);
  }
  actualitzaBotoPista();
});

// La tecla Tab escriu 4 espais dins l'editor (important per a Python)
codi.addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    codi.setRangeText("    ", codi.selectionStart, codi.selectionEnd, "end");
  }
});

document.getElementById("btn-sortir").onclick = () => {
  localStorage.clear();
  location.href = "index.html";
};

// ---------- INICI ----------
(async function iniciar() {
  try {
    const ex = await carregaExercici();
    document.getElementById("concepte").textContent = ex.concept || "";
    document.getElementById("titol").textContent = ex.title;
    document.getElementById("descripcio").textContent = ex.description;
    codi.value = ex.buggy_code;
    actualitzaBotoPista();
  } catch (error) {
    console.error(error);
    document.getElementById("titol").textContent = "No s'ha pogut carregar l'exercici.";
  }
})();