import { apiFetch } from "./api.js";
import { esc, concepteTraduit, avatar, nomNivell, textInsignia } from "./gamificacio.js";

const t = window.t;
if (localStorage.getItem("role") !== "student") location.href = "index.html";

let perfil = null, errorCarrega = false, filtre = "totes";

function nomError(tipus) {
  const clau = `gam.err.${tipus}`;
  const text = t(clau);
  if (text !== clau) return text;
  const net = String(tipus).replace(/_/g, " ");
  return net.charAt(0).toUpperCase() + net.slice(1);
}

function pintaInsignies() {
  const ordre = { gold: 0, silver: 1, bronze: 2 };
  const llista = perfil.badges
    .filter((b) => filtre === "totes" || (filtre === "guanyades" ? b.earned : !b.earned))
    .sort((a, b) => Number(b.earned) - Number(a.earned) || ordre[a.tier] - ordre[b.tier]);
  document.getElementById("graella").innerHTML = llista.map((b, i) => {
    const { nom, desc } = textInsignia(b);
    return `<article class="insignia ${b.tier} ${b.earned ? "guanyada" : "bloquejada"}" style="--i:${i}">
      <span class="insignia-tier">${esc(t("gam.tier." + b.tier))}</span>
      <div class="insignia-icona">${b.earned ? esc(b.icon) : "🔒"}</div>
      <h4>${esc(nom)}</h4><p>${esc(desc)}</p>
      ${b.earned ? "" : `<div class="insignia-prog"><div class="xp-barra"><i style="width:${b.progress / b.target * 100}%"></i></div><small>${b.progress}/${b.target}</small></div>`}
    </article>`;
  }).join("") || `<p class="subtitol">—</p>`;
}

function pinta() {
  const arrel = document.getElementById("perfil");
  if (errorCarrega) { arrel.innerHTML = `<p class="gam-error">${esc(t("gam.err"))}</p>`; return; }
  if (!perfil) return;
  const p = perfil, s = p.stats, lv = p.level;
  const estadistiques = [
    [`${s.solved}/${s.total}`, "gam.stat.resolts"], [s.attempts, "gam.stat.intents"], [s.hints, "gam.stat.pistes"],
    [s.first_try, "gam.stat.primera"], [s.no_hints, "gam.stat.sensePistes"],
  ];
  const mitjanaMeva = p.by_concept.length ? p.by_concept.reduce((a, c) => a + c.done / c.total * 100, 0) / p.by_concept.length : 0;
  const mitjanaClasse = p.by_concept.length ? p.by_concept.reduce((a, c) => a + c.class_avg_pct, 0) / p.by_concept.length : 0;
  const dif = Math.round(mitjanaMeva - mitjanaClasse);

  arrel.innerHTML = `
    <section class="heroi targeta">
      ${avatar(0, p.user.name, "gran")}
      <div class="heroi-info">
        <h2>${esc(p.user.name)}</h2>
        <p class="heroi-nivell">${esc(t("gam.nivell", { n: lv.number }))} · ${esc(nomNivell(lv))}</p>
        <div class="xp-barra"><i id="xp-i"></i></div>
        <p class="xp-text">${lv.xp_in_level} / ${lv.xp_for_next} XP ${esc(t("gam.perfil.finsNivell"))}</p>
      </div>
      <div class="xp-total"><b>${p.xp}</b><span>XP</span></div>
    </section>
    <div class="stats">${estadistiques.map(([v, k], i) => `<div class="stat" style="--i:${i}"><b>${v}</b><span>${esc(t(k))}</span></div>`).join("")}</div>

    <div class="sec-cap"><h3>🏅 ${esc(t("gam.perfil.insignies"))}</h3><small>${esc(t("gam.perfil.guanyades", { n: p.earned_count, total: p.badges.length }))}</small>
      <div class="filtres">${["totes", "guanyades", "pendents"].map((f) =>
        `<button type="button" class="btn-petit ${f === filtre ? "actiu" : ""}" data-f="${f}">${esc(t("gam.filtre." + f))}</button>`).join("")}</div></div>
    <div class="insignies" id="graella"></div>

    <div class="dues-cols">
      <section class="comparativa targeta"><h3>📊 ${esc(t("gam.perfil.comparativa"))}</h3>
        <p class="subtitol">${esc(dif >= 0 ? t("gam.perfil.davant", { n: dif }) : t("gam.perfil.darrere", { n: -dif }))}</p>
        ${p.by_concept.map((c) => `<div class="comp-fila">
          <div class="comp-nom">${esc(concepteTraduit(c.concept))}<small>${c.done}/${c.total}</small></div>
          <div class="comp-barra"><span>${esc(t("gam.cami.tu"))}</span><div class="xp-barra"><i style="width:${c.done / c.total * 100}%"></i></div></div>
          <div class="comp-barra classe"><span>${esc(t("gam.perfil.classe"))}</span><div class="xp-barra"><i style="width:${c.class_avg_pct}%"></i></div></div></div>`).join("")}
      </section>
      <section class="errors-card targeta"><h3>🐞 ${esc(t("gam.perfil.errors"))}</h3>
        <p class="subtitol">${esc(t("gam.perfil.errorsSub"))}</p>
        ${p.top_errors.length ? `<ul>${p.top_errors.map((e) => `<li>${esc(nomError(e.error_type))}<b>×${e.count}</b></li>`).join("")}</ul>` : `<p>${esc(t("gam.perfil.capError"))}</p>`}
      </section>
    </div>`;
  pintaInsignies();
  setTimeout(() => { const i = document.getElementById("xp-i"); if (i) i.style.width = lv.xp_in_level / lv.xp_for_next * 100 + "%"; }, 120);
  arrel.querySelectorAll(".filtres button").forEach((b) => b.addEventListener("click", () => { filtre = b.dataset.f; pinta(); }));
}

async function carrega() {
  try { perfil = await apiFetch("/api/me/profile"); } catch (e) { console.error(e); errorCarrega = true; }
  pinta();
}
document.addEventListener("idioma-canviat", pinta);
carrega();