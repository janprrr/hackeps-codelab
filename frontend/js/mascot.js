(() => {
  "use strict";

  const NOM_MASCOTA = "Bit";
  const estats = ["repos", "pensant", "content", "animant", "pista"];
  const missatges = {
    repos: ["Pas a pas, ho tens.", "Respira i torna-ho a mirar.", "Tu marques el teu ritme."],
    pensant: ["Dona't un moment.", "Cada intent t'ensenya."],
    content: ["Ho has aconseguit!", "Molt bona feina!"],
    animant: ["Pots provar-ho de nou.", "Una passa cada vegada."],
    pista: ["Una pista canvia la perspectiva.", "Mira-ho amb calma."]
  };
  let contenidor;
  let figura;
  let bafarada;
  let botó;
  let estatActual = "repos";
  let tempsEstat;
  let tempsInactivitat;
  let tempsBafarada;
  let darreraBafarada = 0;
  let inicialitzada = false;

  function mostraBafarada(estat) {
    const ara = Date.now();
    const opcions = missatges[estat];
    if (!bafarada || !opcions || ara - darreraBafarada < 6000) return;
    darreraBafarada = ara;
    bafarada.textContent = opcions[Math.floor(Math.random() * opcions.length)];
    bafarada.classList.add("is-visible");
    clearTimeout(tempsBafarada);
    tempsBafarada = setTimeout(() => bafarada.classList.remove("is-visible"), 3600);
  }

  function canviaEstat(estat, parla = true) {
    estatActual = estat;
    if (figura) figura.dataset.state = estat;
    clearTimeout(tempsEstat);
    if (parla) mostraBafarada(estat);
    const durades = { content: 1600, animant: 1500, pista: 3900 };
    if (durades[estat]) {
      tempsEstat = setTimeout(() => {
        if (estatActual === estat) canviaEstat("repos", false);
      }, durades[estat]);
    }
  }

  function actualitzaLlumetes() {
    if (typeof document === "undefined") return;
    const botoPista = document.getElementById("btn-pista");
    const llumetes = document.getElementById("pista-llumetes");
    if (!botoPista || !llumetes) return;
    const text = botoPista.textContent || "";
    const coincidencia = text.match(/(\d+)\s+restants?/i);
    const restants = text.includes("No hi ha més pistes") ? 0 : coincidencia ? Number(coincidencia[1]) : null;
    if (restants === null || !Number.isFinite(restants)) return;
    const disponibles = Math.max(0, Math.min(3, restants));
    llumetes.querySelectorAll(".pista-llums i").forEach((llum, index) => {
      llum.classList.toggle("pista-usada", index >= disponibles);
    });
    const etiqueta = `${disponibles} de 3 pistes disponibles`;
    llumetes.setAttribute("aria-label", etiqueta);
    const textAccessible = document.getElementById("pista-estat");
    if (textAccessible) textAccessible.textContent = etiqueta;
  }

  function fixaVisibilitat(amaga) {
    if (!contenidor || !botó) return;
    contenidor.classList.toggle("mascota-amagada", amaga);
    botó.textContent = amaga ? "+" : "−";
    botó.setAttribute("aria-label", amaga ? `Mostra ${NOM_MASCOTA}` : `Amaga ${NOM_MASCOTA}`);
    botó.setAttribute("aria-expanded", String(!amaga));
    try {
      localStorage.setItem("socra-bit-amagada", String(amaga));
    } catch (_) {
      // La preferència continua sent només visual si l'emmagatzematge no està disponible.
    }
  }

  function registraActivitat() {
    clearTimeout(tempsInactivitat);
    if (estatActual === "adormit") canviaEstat("repos", false);
    tempsInactivitat = setTimeout(() => canviaEstat("adormit", false), 180000);
  }

  function init() {
    if (inicialitzada || typeof document === "undefined") return;
    inicialitzada = true;
    contenidor = document.getElementById("mascota");
    figura = document.querySelector("#mascota-visual .bit-svg");
    bafarada = document.getElementById("mascota-bafarada");
    botó = document.getElementById("mascota-toggle");
    if (figura) figura.dataset.state = estatActual;

    if (contenidor && botó) {
      let amagada = false;
      try {
        amagada = localStorage.getItem("socra-bit-amagada") === "true";
      } catch (_) {
        amagada = false;
      }
      contenidor.classList.toggle("mascota-amagada", amagada);
      botó.textContent = amagada ? "+" : "−";
      botó.setAttribute("aria-label", amagada ? `Mostra ${NOM_MASCOTA}` : `Amaga ${NOM_MASCOTA}`);
      botó.setAttribute("aria-expanded", String(!amagada));
      botó.addEventListener("click", () => fixaVisibilitat(!contenidor.classList.contains("mascota-amagada")));
    }

    actualitzaLlumetes();
    const botoPista = document.getElementById("btn-pista");
    if (botoPista && typeof MutationObserver !== "undefined") {
      new MutationObserver(actualitzaLlumetes).observe(botoPista, { childList: true, characterData: true, subtree: true });
    }

    document.addEventListener("pointerdown", registraActivitat, true);
    document.addEventListener("keydown", registraActivitat, true);
    document.addEventListener("input", registraActivitat, true);
    registraActivitat();
  }

  window.Mascota = {
    init,
    estat(estat) {
      if (estats.includes(estat)) canviaEstat(estat);
    }
  };
  init();
})();