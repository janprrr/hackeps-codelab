// Tema clar/fosc. Es guarda al navegador i s'aplica abans de pintar la pàgina.
(function () {
  const CLAU = "tema";
  function llegeix() { try { return localStorage.getItem(CLAU); } catch (e) { return null; } }
  function desa(valor) { try { localStorage.setItem(CLAU, valor); } catch (e) {} }

  const arrel = document.documentElement;
  const preferit = llegeix();
  const temaInicial = preferit || (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  arrel.setAttribute("data-theme", temaInicial);

  // El botó #btn-tema només existeix a la pantalla de login
  function etiqueta(tema) {
    const clau = tema === "dark" ? "tema.clar" : "tema.fosc";
    return window.t ? window.t(clau) : (tema === "dark" ? "☀️ Tema clar" : "🌙 Tema fosc");
  }

  document.addEventListener("DOMContentLoaded", function () {
    const boto = document.getElementById("btn-tema");
    if (!boto) return;
    boto.textContent = etiqueta(arrel.getAttribute("data-theme"));
    boto.addEventListener("click", function () {
      const nou = arrel.getAttribute("data-theme") === "dark" ? "light" : "dark";
      arrel.setAttribute("data-theme", nou);
      desa(nou);
      boto.textContent = etiqueta(nou);
    });
    document.addEventListener("idioma-canviat", function () {
      boto.textContent = etiqueta(arrel.getAttribute("data-theme"));
    });
  });
})();