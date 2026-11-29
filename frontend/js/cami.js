import { apiFetch } from "./api.js";
import { esc, concepteTraduit, avatar, nomNivell } from "./gamificacio.js";

const t = window.t;
if (localStorage.getItem("role") !== "student") location.href = "index.html";

let cami = null, rank = null, errorCarrega = false, mostraTots = false;

function pintaMapa() {
  const mapa = document.getElementById("mapa");
  mapa.innerHTML = cami.zones.map((z, zi) => {
    const n = z.nodes.length || 1;
    const pct = n > 1 ? Math.max(0, z.done - 1) / (n - 1) * 100 : 0;
    const completa = z.total > 0 && z.done === z.total;
    const nodes = z.nodes.map((nd, i) => {
      const esActual = nd.exercise_id === cami.current_exercise_id;
      const classe = nd.status === "done" ? "done" : esActual ? "current" : nd.status === "in_progress" ? "progress" : "pending";
      const gent = (esActual ? avatar(0, localStorage.getItem("full_name") || t("gam.cami.tu"), "jo") : "") +
        nd.classmates.map((c) => avatar(c.id, c.name)).join("");
      return `<a class="node ${classe}" href="exercise.html?id=${encodeURIComponent(nd.exercise_id)}" title="${esc(nd.title)}">
        <span class="node-gent">${gent}</span>
        <span class="node-bol">${nd.status === "done" ? "✓" : i + 1}</span>
        <span class="node-nom">${esc(nd.title)}</span>
        <span class="node-etiq">${esActual ? esc(t("gam.cami.seguent")) : ""}</span>
      </a>`;
    }).join("");
    return `<article class="zona targeta ${completa ? "completa" : ""}" style="--z:${zi}">
      <div class="zona-cap"><span class="zona-icona">${completa ? "🏆" : esc(z.icon)}</span>
        <h3>${esc(concepteTraduit(z.concept))}</h3>
        <span class="zona-prog">${z.done}/${z.total}</span></div>
      <div class="cami-fila" style="--n:${n};--pct:${pct}%"><div class="cami-linia"><i></i></div>${nodes}</div>
    </article>`;
  }).join("") + `<p class="llegenda">
      <span style="--c:var(--accent)">${esc(t("gam.cami.leg.seguent"))}</span>
      <span style="--c:var(--groc)">${esc(t("estat.in_progress"))}</span>
      <span style="--c:var(--verd)">${esc(t("estat.done"))}</span>
      <span style="--c:var(--apagat)">${esc(t("estat.pending"))}</span></p>`;
}

function filesVisibles(entries) {
  if (mostraTots || entries.length <= 7) return entries;
  const idx = entries.findIndex((e) => e.is_me);
  const set = new Set([0, 1, 2, 3, 4]);
  if (idx >= 5) { set.add(idx - 1); set.add(idx); set.add(idx + 1); }
  const ordre = [...set].filter((i) => i >= 0 && i < entries.length).sort((x, y) => x - y);
  const sortida = [];
  let anterior = -1;
  ordre.forEach((i) => {
    if (anterior >= 0 && i - anterior > 1) sortida.push("punts");
    sortida.push(entries[i]);
    anterior = i;
  });
  return sortida;
}

function pintaRank() {
  const el = document.getElementById("rank");
  const entries = rank.entries;
  const medalla = (p) => (p === 1 ? "🥇" : p === 2 ? "🥈" : p === 3 ? "🥉" : p);
  let i = 0;
  const fila = (e) => `<li class="rank-fila ${e.is_me ? "jo" : ""}" style="--i:${i++}">
      <span class="rank-pos">${medalla(e.rank)}</span>${avatar(e.student_id, e.name, e.is_me ? "jo" : "")}
      <span class="rank-nom"><b>${esc(e.name)}${e.is_me ? " · " + esc(t("gam.cami.tu")) : ""}</b>
        <small>${esc(t("gam.nivell", { n: e.level }))} · ${esc(nomNivell({ number: e.level, name: e.level_name }))} · 🏅 ${e.badges}</small></span>
      <span class="rank-xp">${e.xp} <small>XP</small></span></li>`;
  const llista = filesVisibles(entries).map((g) =>
    g === "punts" ? `<li class="rank-punts" aria-hidden="true">···</li>` : fila(g)).join("");

  const jo = entries.findIndex((e) => e.is_me);
  let repte = "";
  if (jo === 0 && entries.length > 1) repte = t("gam.rank.primer");
  else if (jo > 0) {
    const davant = entries[jo - 1];
    repte = t("gam.rank.repte", { xp: davant.xp - entries[jo].xp + 1, nom: davant.name.split(" ")[0] });
  }
  el.innerHTML = `<h3>🏆 ${esc(t("gam.rank.h3"))}</h3>
    <ol class="rank-llista">${llista}</ol>
    ${repte ? `<p class="rank-repte">${esc(repte)}</p>` : ""}
    ${entries.length > 7 ? `<button type="button" class="btn-petit rank-tots" id="rank-tots">${esc(t(mostraTots ? "gam.rank.menys" : "gam.rank.tots"))}</button>` : ""}`;
  const boto = document.getElementById("rank-tots");
  if (boto) boto.addEventListener("click", () => { mostraTots = !mostraTots; pintaRank(); });
}

function pinta() {
  if (errorCarrega) { document.getElementById("mapa").innerHTML = `<p class="gam-error">${esc(t("gam.err"))}</p>`; return; }
  if (cami) pintaMapa();
  if (rank) pintaRank();
}

async function carrega() {
  try {
    [cami, rank] = await Promise.all([apiFetch("/api/path"), apiFetch("/api/leaderboard")]);
  } catch (e) { console.error(e); errorCarrega = true; }
  pinta();
}
document.addEventListener("idioma-canviat", pinta);
carrega();