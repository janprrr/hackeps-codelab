// Pestanyes Exercicis · Camí · Perfil + xip de nivell. Només per a pàgines d'alumne.
import { apiFetch } from "./api.js";
import { nomNivell } from "./gamificacio.js";

const t = window.t;
const actual = location.pathname.split("/").pop() || "student.html";
const PESTANYES = [
  ["student.html", "gam.nav.exercicis"],
  ["cami.html", "gam.nav.cami"],
  ["perfil.html", "gam.nav.perfil"],
];

const barra = document.querySelector("header.barra");
const nav = document.createElement("nav");
nav.className = "pestanyes";
nav.setAttribute("aria-label", "Socra");
nav.innerHTML = PESTANYES.map(([href, clau]) =>
  `<a href="${href}" class="${href === actual ? "actiu" : ""}" data-i18n="${clau}">${t(clau)}</a>`).join("") +
  `<a class="xp-xip" id="xp-xip" href="perfil.html" hidden></a>`;
if (barra) barra.insertAdjacentElement("afterend", nav);

let perfil = null;
function pintaXip() {
  const xip = document.getElementById("xp-xip");
  if (!xip || !perfil) return;
  xip.hidden = false;
  xip.textContent = `⭐ ${t("gam.nivell", { n: perfil.level.number })} · ${nomNivell(perfil.level)} · ${perfil.xp} XP`;
}

apiFetch("/api/me/profile").then((p) => { perfil = p; pintaXip(); }).catch(() => {});
document.addEventListener("idioma-canviat", pintaXip);