// Peces compartides de la gamificació: textos, avatars i l'avís d'insígnia nova.
const t = (...args) => window.t(...args);

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function concepteTraduit(concepte) {
  const clau = `concept.${String(concepte).toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`;
  const text = t(clau);
  return text === clau ? String(concepte) : text;
}

export function inicials(nom) {
  const parts = String(nom || "?").trim().split(/\s+/);
  return ((parts[0] || "?")[0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function avatar(id, nom, extra = "") {
  return `<span class="avatar ${extra}" style="--av:hsl(${(Number(id) * 67) % 360} 65% 48%)" title="${esc(nom)}">${esc(inicials(nom))}</span>`;
}

export function nomNivell(nivell) {
  const clau = `gam.lvl.${nivell.number}`;
  const text = t(clau);
  return text === clau ? nivell.name : text;
}

// Nom i descripció d'una insígnia en l'idioma actual (si no hi ha traducció, el text del backend)
export function textInsignia(b) {
  if (b.id.startsWith("master_")) {
    const concepte = concepteTraduit(b.id.slice(7)).toLocaleLowerCase();
    return { nom: t("gam.badge.master.n", { concept: concepte }), desc: t("gam.badge.master.d", { concept: concepte }) };
  }
  const n = t(`gam.badge.${b.id}.n`), d = t(`gam.badge.${b.id}.d`);
  return { nom: n === `gam.badge.${b.id}.n` ? b.name : n, desc: d === `gam.badge.${b.id}.d` ? b.description : d };
}

// ---------- Avisos quan resols un exercici ----------
function pila() {
  let el = document.getElementById("toasts");
  if (!el) { el = document.createElement("div"); el.id = "toasts"; el.setAttribute("aria-live", "polite"); document.body.append(el); }
  return el;
}

function afegeixToast(html, confeti) {
  const toast = document.createElement("div");
  toast.className = "toast-gam";
  toast.innerHTML = html;
  if (confeti) {
    const colors = ["#ff7a18", "#ff2d6f", "#d600f0", "#fbbf24", "#34d399"];
    for (let i = 0; i < 16; i++) {
      const c = document.createElement("i");
      c.className = "confeti";
      const angle = (Math.PI * 2 * i) / 16;
      c.style.cssText = `--c:${colors[i % 5]};--dx:${Math.cos(angle) * (50 + (i % 3) * 20)}px;--dy:${Math.sin(angle) * (40 + (i % 4) * 15)}px;--r:${i * 47}deg`;
      toast.append(c);
    }
  }
  pila().append(toast);
  setTimeout(() => { toast.classList.add("surt"); setTimeout(() => toast.remove(), 450); }, 6500);
}

export function celebra(resposta) {
  const noves = (resposta && resposta.new_badges) || [];
  const xp = (resposta && resposta.xp_gained) || 0;
  if (xp > 0) {
    afegeixToast(`<span class="toast-icona">✨</span><div><small>${esc(t("gam.toast.exercici"))}</small><b>${esc(t("gam.toast.xp", { xp }))}</b></div>`, false);
  }
  noves.forEach((b, i) => {
    const { nom, desc } = textInsignia(b);
    setTimeout(() => afegeixToast(
      `<span class="toast-icona">${esc(b.icon)}</span><div><small>${esc(t("gam.toast.nova"))}</small><b>${esc(nom)}</b><span>${esc(desc)}</span></div>`, true),
    500 + i * 700);
  });
}