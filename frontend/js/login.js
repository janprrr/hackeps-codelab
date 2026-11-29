import { apiFetch } from "./api.js";

const t = window.t;

// Interruptor: true = dades de mentida; false = backend de veritat
const MOCK = false;

const form = document.getElementById("form-login");
const missatgeError = document.getElementById("error");
let errorClau = null;

function actualitzaError() {
  missatgeError.textContent = errorClau ? t(errorClau) : "";
}

async function fesLogin(username, password) {
  if (MOCK) {
    // Dades de mentida: qualsevol usuari entra; "profe" entra com a professor
    return { token: "token-de-mentida", role: username === "profe" ? "teacher" : "student" };
  }
  return apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();                 // evita que la pàgina es recarregui
  errorClau = null;
  actualitzaError();
  try {
    const usuari = document.getElementById("usuari").value.trim();
    const contrasenya = document.getElementById("contrasenya").value;
    const dades = await fesLogin(usuari, contrasenya);
    localStorage.setItem("token", dades.token);
    localStorage.setItem("role", dades.role);
    localStorage.setItem("username", dades.username || usuari);
    if (dades.full_name) localStorage.setItem("full_name", dades.full_name);
    // Cada rol va a la seva pantalla
    location.href = dades.role === "teacher" ? "teacher.html" : "student.html";
  } catch (err) {
    errorClau = err.message === "Error 401"
      ? "login.err.credencials"
      : err instanceof TypeError
        ? "login.err.servidor"
        : "login.err.generic";
    actualitzaError();
  }
});

// Botó "Veure" / "Amagar" de la contrasenya
const campContrasenya = document.getElementById("contrasenya");
const botoVeure = document.getElementById("btn-veure");
botoVeure.addEventListener("click", () => {
  const amagada = campContrasenya.type === "password";
  campContrasenya.type = amagada ? "text" : "password";
  botoVeure.textContent = t(amagada ? "login.amagar" : "login.veure");
});

document.addEventListener("idioma-canviat", () => {
  actualitzaError();
  if (botoVeure) botoVeure.textContent = t(campContrasenya.type === "password" ? "login.veure" : "login.amagar");
});