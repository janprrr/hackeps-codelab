// Tema clar/fosc. Es guarda al navegador i s'aplica abans de pintar la pàgina.
(function () {
  const CLAU = "tema";
  function llegeix() { try { return localStorage.getItem(CLAU); } catch (e) { return null; } }
  function desa(valor) { try { localStorage.setItem(CLAU, valor); } catch (e) {} }

  const arrel = document.documentElement;
  arrel.setAttribute("data-theme", llegeix() || "dark");

  function etiqueta(tema) { return tema === "dark" ? "☀️ Tema clar" : "🌙 Tema fosc"; }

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
  });
})();