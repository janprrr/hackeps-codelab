import { apiFetch } from "./api.js";

// Interruptor: true = dades de mentida; false = backend de veritat
const MOCK = false;

const form = document.getElementById("form-login");
const missatgeError = document.getElementById("error");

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
  missatgeError.textContent = "";
  try {
    const usuari = document.getElementById("usuari").value.trim();
    const contrasenya = document.getElementById("contrasenya").value;
    const dades = await fesLogin(usuari, contrasenya);
    localStorage.setItem("token", dades.token);
    localStorage.setItem("role", dades.role);
    // Cada rol va a la seva pantalla
    location.href = dades.role === "teacher" ? "teacher.html" : "student.html";
  } catch (err) {
    missatgeError.textContent = err.message === "Error 401"
      ? "Usuari o contrasenya incorrectes"
      : err instanceof TypeError
        ? "No s'ha pogut connectar amb el servidor."
        : "No s'ha pogut iniciar sessió.";
  }
});

// Botó "Veure" / "Amagar" de la contrasenya
const campContrasenya = document.getElementById("contrasenya");
const botoVeure = document.getElementById("btn-veure");
botoVeure.addEventListener("click", () => {
  const amagada = campContrasenya.type === "password";
  campContrasenya.type = amagada ? "text" : "password";
  botoVeure.textContent = amagada ? "Amagar" : "Veure";
});