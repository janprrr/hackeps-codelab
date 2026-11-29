(() => {
  "use strict";

  const NOM_MASCOTA = "Bit";
  const estats = ["repos", "pensant", "content", "animant", "pista"];
  const missatges = {
    repos: ["mascot.repos.1", "mascot.repos.2", "mascot.repos.3"],
    pensant: ["mascot.pensant.1", "mascot.pensant.2"],
    content: ["mascot.content.1", "mascot.content.2"],
    animant: ["mascot.animant.1", "mascot.animant.2"],
    pista: ["mascot.pista.1", "mascot.pista.2"]
  };
  const durades = { content: 2000, animant: 1500, pista: 3000 };
  const tempsEntreDesplaçaments = 2000;
  const selectorsProtegits = [".exercise-heading", ".editor-card", ".fila-botons", "#btn-executar", "#btn-pista", "#resultat", ".feedback-card", "#codi"];
  let contenidor;
  let figura;
  let bafarada;
  let botó;
  let estatActual = "repos";
  let tempsEstat;
  let tempsInactivitat;
  let tempsBafarada;
  let darreraBafarada = 0;
  let clauBafarada = null;
  let darrerDesplaçament = -Infinity;
  let animacióDesplaçament;
  let desplaçamentEnCua;
  let esperaDesplaçament;
  let inicialitzada = false;

  function mostraBafarada(estat) {
    const ara = Date.now();
    const opcions = missatges[estat];
    if (!bafarada || !opcions || (estat !== "content" && ara - darreraBafarada < 6000)) return;
    darreraBafarada = ara;
    clauBafarada = opcions[Math.floor(Math.random() * opcions.length)];
    bafarada.textContent = window.t ? window.t(clauBafarada) : clauBafarada;
    bafarada.classList.add("is-visible");
    clearTimeout(tempsBafarada);
    tempsBafarada = setTimeout(() => bafarada.classList.remove("is-visible"), 3600);
  }

  function canviaEstat(estat, parla = true) {
    estatActual = estat;
    if (figura) figura.dataset.state = estat;
    clearTimeout(tempsEstat);
    if (parla) mostraBafarada(estat);
    if (durades[estat]) {
      tempsEstat = setTimeout(() => {
        if (estatActual === estat && desplaçamentEnCua !== estat) canviaEstat("repos", false);
      }, durades[estat]);
    }
    gestionaDesplaçament(estat);
  }

  function movimentReduït() {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (_) {
      return true;
    }
  }

  function visible() {
    if (!contenidor || !figura || contenidor.classList.contains("mascota-amagada")) return false;
    try {
      return window.getComputedStyle(contenidor).display !== "none" && figura.getBoundingClientRect().width > 0;
    } catch (_) {
      return false;
    }
  }

  function limitaPunt(punt, mida, marge = 8) {
    const margeX = Math.min(marge, Math.max(0, (window.innerWidth - mida.width) / 2));
    const margeY = Math.min(marge, Math.max(0, (window.innerHeight - mida.height) / 2));
    return {
      x: Math.max(margeX, Math.min(window.innerWidth - mida.width - margeX, punt.x)),
      y: Math.max(margeY, Math.min(window.innerHeight - mida.height - margeY, punt.y))
    };
  }

  function rectanglesProtegits(estat) {
    const selectors = [...selectorsProtegits, "#pistes"];
    if (estat !== "pista") selectors.push(".hint-card");
    else selectors.push(".hint-card .feedback-title");
    return selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector), (element) => element.getBoundingClientRect()));
  }

  function puntLliure(candidats, mida, protegits, marge = 8) {
    for (const candidat of candidats) {
      const punt = limitaPunt(candidat, mida, marge);
      const rect = { left: punt.x - marge, top: punt.y - marge, right: punt.x + mida.width + marge, bottom: punt.y + mida.height + marge };
      const xoca = protegits.some((altre) => rect.left < altre.right && rect.right > altre.left && rect.top < altre.bottom && rect.bottom > altre.top);
      if (!xoca) return punt;
    }
    return null;
  }

  function keyframe(punt, origen, rotació, opacitat, offset) {
    return {
      transform: `translate(${punt.x - origen.left}px, ${punt.y - origen.top}px) rotate(${rotació}deg)`,
      opacity: opacitat,
      offset
    };
  }

  function completaAnimació(animació) {
    if (animacióDesplaçament !== animació) return;
    animació.cancel();
    animacióDesplaçament = null;
    const següent = desplaçamentEnCua;
    desplaçamentEnCua = null;
    if (següent) gestionaDesplaçament(següent);
  }

  function tornaAlRacó() {
    if (!figura || !animacióDesplaçament) return;
    try {
      const estil = window.getComputedStyle(figura);
      const transformació = estil.transform === "none" ? "translate(0px, 0px) rotate(0deg)" : estil.transform;
      const opacitat = estil.opacity || "1";
      animacióDesplaçament.cancel();
      const animació = figura.animate([
        { transform: transformació, opacity: opacitat },
        { transform: "translate(0px, 0px) rotate(0deg)", opacity: 1 }
      ], { duration: 220, easing: "ease-out" });
      animacióDesplaçament = animació;
      animació.onfinish = () => completaAnimació(animació);
    } catch (_) {
      if (animacióDesplaçament) animacióDesplaçament.cancel();
      animacióDesplaçament = null;
      desplaçamentEnCua = null;
    }
  }

  function executaCamí(claus, durada) {
    try {
      const animació = figura.animate(claus, { duration: durada, easing: "ease-in-out" });
      animacióDesplaçament = animació;
      darrerDesplaçament = Date.now();
      if (durades[estatActual]) {
        clearTimeout(tempsEstat);
        const estat = estatActual;
        tempsEstat = setTimeout(() => {
          if (estatActual === estat) canviaEstat("repos", false);
        }, durades[estat]);
      }
      animació.onfinish = () => completaAnimació(animació);
    } catch (_) {
      animacióDesplaçament = null;
      desplaçamentEnCua = null;
    }
  }

  function saltCurt(origen, mida, durada = 650) {
    const inici = { x: origen.left, y: origen.top };
    const salt = limitaPunt({ x: origen.left, y: origen.top - 12 }, mida);
    executaCamí([
      keyframe(inici, origen, 0, 1, 0),
      keyframe(salt, origen, 0, 0.88, 0.45),
      keyframe(inici, origen, 0, 1, 1)
    ], durada);
  }

  function iniciaDesplaçament(estat) {
    if (!visible() || movimentReduït() || !figura || typeof figura.animate !== "function") return;
    try {
      const origen = figura.getBoundingClientRect();
      const mida = { width: origen.width, height: origen.height };
      if (window.innerWidth < 700) {
        saltCurt(origen, mida);
        return;
      }

      const protegits = rectanglesProtegits(estat);
      const puntOrigen = { x: origen.left, y: origen.top };
      if (estat === "content") {
        const x = window.innerWidth - mida.width - 16;
        const y = window.innerHeight * 0.42 - mida.height / 2;
        const destinació = puntLliure([
          { x, y }, { x, y: y - 90 }, { x, y: y + 90 }, { x: x - 36, y },
          { x: x - 36, y: y - 130 }, { x: x - 36, y: y + 130 }, { x: x - 72, y }
        ], mida, protegits, 22);
        if (!destinació) return;
        const deltaX = destinació.x - origen.left;
        const deltaY = destinació.y - origen.top;
        const sortida = limitaPunt({ x: origen.left + deltaX * 0.34 - 16, y: origen.top + deltaY * 0.28 - 24 }, mida, 22);
        const retorn = limitaPunt({ x: origen.left + deltaX * 0.58 + 28, y: origen.top + deltaY * 0.55 + 24 }, mida, 22);
        executaCamí([
          keyframe(puntOrigen, origen, 0, 1, 0),
          keyframe(sortida, origen, 100, 0.86, 0.22),
          keyframe(destinació, origen, 270, 0.86, 0.5),
          keyframe(retorn, origen, 360, 0.86, 0.76),
          keyframe(puntOrigen, origen, 360, 1, 1)
        ], durades.content);
      } else if (estat === "animant") {
        const pasEsquerra = Math.min(140, window.innerWidth * 0.14);
        const destinació = puntLliure([
          { x: origen.left - pasEsquerra, y: origen.top + 4 },
          { x: origen.left - pasEsquerra * 0.65, y: origen.top - 8 },
          { x: origen.left - pasEsquerra * 0.35, y: origen.top + 8 },
          { x: origen.left, y: origen.top - 18 }
        ], mida, protegits) || limitaPunt({ x: origen.left, y: origen.top - 16 }, mida);
        const salt = limitaPunt({ x: destinació.x, y: destinació.y - 12 }, mida);
        executaCamí([
          keyframe(puntOrigen, origen, 0, 1, 0),
          keyframe(salt, origen, -5, 0.86, 0.36),
          keyframe(destinació, origen, 0, 0.86, 0.58),
          keyframe(puntOrigen, origen, 0, 1, 1)
        ], durades.animant);
      } else if (estat === "pista") {
        const pistes = document.getElementById("pistes");
        if (!pistes) {
          saltCurt(origen, mida, 900);
          return;
        }
        const panell = pistes.closest(".hint-card") || pistes;
        const rect = panell.getBoundingClientRect();
        const centrada = rect.top + rect.height / 2 - mida.height / 2;
        const destinació = puntLliure([
          { x: rect.right + 8, y: centrada }, { x: rect.left - mida.width - 8, y: centrada },
          { x: rect.right - mida.width, y: rect.top - mida.height - 8 },
          { x: rect.right - mida.width, y: rect.bottom + 8 }
        ], mida, protegits);
        if (!destinació) {
          saltCurt(origen, mida, 900);
          return;
        }
        executaCamí([
          keyframe(puntOrigen, origen, 0, 1, 0),
          keyframe(destinació, origen, 0, 0.86, 0.25),
          keyframe(destinació, origen, 0, 0.86, 0.75),
          keyframe(puntOrigen, origen, 0, 1, 1)
        ], durades.pista);
      }
    } catch (_) {
      desplaçamentEnCua = null;
    }
  }

  function gestionaDesplaçament(estat) {
    const ésDesplaçament = Object.prototype.hasOwnProperty.call(durades, estat);
    if (!ésDesplaçament) {
      desplaçamentEnCua = null;
      clearTimeout(esperaDesplaçament);
      esperaDesplaçament = null;
      tornaAlRacó();
      return;
    }
    if (!visible() || movimentReduït()) {
      desplaçamentEnCua = null;
      clearTimeout(esperaDesplaçament);
      esperaDesplaçament = null;
      if (animacióDesplaçament && visible()) tornaAlRacó();
      else if (animacióDesplaçament) {
        animacióDesplaçament.cancel();
        animacióDesplaçament = null;
      }
      return;
    }
    const espera = tempsEntreDesplaçaments - (Date.now() - darrerDesplaçament);
    if (espera > 0) {
      if (estat === "pista") {
        desplaçamentEnCua = estat;
        if (animacióDesplaçament) tornaAlRacó();
        clearTimeout(esperaDesplaçament);
        esperaDesplaçament = setTimeout(() => {
          esperaDesplaçament = null;
          if (desplaçamentEnCua !== estat) return;
          desplaçamentEnCua = null;
          gestionaDesplaçament(estat);
        }, espera);
        return;
      }
      desplaçamentEnCua = null;
      clearTimeout(esperaDesplaçament);
      esperaDesplaçament = null;
      tornaAlRacó();
      return;
    }
    if (animacióDesplaçament) {
      desplaçamentEnCua = estat;
      tornaAlRacó();
      return;
    }
    iniciaDesplaçament(estat);
  }

  function aturaDesplaçament() {
    desplaçamentEnCua = null;
    clearTimeout(esperaDesplaçament);
    esperaDesplaçament = null;
    if (animacióDesplaçament) animacióDesplaçament.cancel();
    animacióDesplaçament = null;
  }

  function actualitzaLlumetes() {
    if (typeof document === "undefined") return;
    const botoPista = document.getElementById("btn-pista");
    const llumetes = document.getElementById("pista-llumetes");
    if (!botoPista || !llumetes) return;
    const text = botoPista.textContent || "";
    const coincidencia = text.match(/(\d+)\s+restants?/i);
    const restants = Number.isFinite(Number(botoPista.dataset.hintsRemaining))
      ? Number(botoPista.dataset.hintsRemaining)
      : text.includes("No hi ha més pistes") ? 0 : coincidencia ? Number(coincidencia[1]) : null;
    if (restants === null || !Number.isFinite(restants)) return;
    const disponibles = Math.max(0, Math.min(3, restants));
    llumetes.querySelectorAll(".pista-llums i").forEach((llum, index) => {
      llum.classList.toggle("pista-usada", index >= disponibles);
    });
    const etiqueta = window.t ? window.t("exercise.hintsRemaining", { n: disponibles }) : `${disponibles} de 3 pistes disponibles`;
    llumetes.setAttribute("aria-label", etiqueta);
    const textAccessible = document.getElementById("pista-estat");
    if (textAccessible) textAccessible.textContent = etiqueta;
  }

  function fixaVisibilitat(amaga) {
    if (!contenidor || !botó) return;
    contenidor.classList.toggle("mascota-amagada", amaga);
    if (amaga) aturaDesplaçament();
    botó.textContent = amaga ? "+" : "−";
    botó.setAttribute("aria-label", window.t ? window.t(amaga ? "mascota.mostra" : "mascota.amaga") : `${amaga ? "Mostra" : "Amaga"} ${NOM_MASCOTA}`);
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

    window.addEventListener("resize", () => {
      desplaçamentEnCua = null;
      clearTimeout(esperaDesplaçament);
      esperaDesplaçament = null;
      tornaAlRacó();
    });

    if (contenidor && botó) {
      let amagada = false;
      try {
        amagada = localStorage.getItem("socra-bit-amagada") === "true";
      } catch (_) {
        amagada = false;
      }
      contenidor.classList.toggle("mascota-amagada", amagada);
      botó.textContent = amagada ? "+" : "−";
      botó.setAttribute("aria-label", window.t ? window.t(amagada ? "mascota.mostra" : "mascota.amaga") : `${amagada ? "Mostra" : "Amaga"} ${NOM_MASCOTA}`);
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
    document.addEventListener("idioma-canviat", () => {
      if (bafarada && clauBafarada && bafarada.classList.contains("is-visible")) {
        bafarada.textContent = window.t ? window.t(clauBafarada) : clauBafarada;
      }
      if (botó && contenidor) {
        botó.setAttribute("aria-label", window.t
          ? window.t(contenidor.classList.contains("mascota-amagada") ? "mascota.mostra" : "mascota.amaga")
          : `${contenidor.classList.contains("mascota-amagada") ? "Mostra" : "Amaga"} ${NOM_MASCOTA}`);
      }
      actualitzaLlumetes();
    });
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