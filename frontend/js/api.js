// Si la pàgina ve de FastAPI (port 8000), les rutes són relatives.
// Si ve de Live Server (port 5500), cal l'adreça completa del backend.
const BASE = location.port === "8000" ? "" : "http://127.0.0.1:8000";

export async function apiFetch(path, opts = {}) {
  const token = localStorage.getItem("token");
  const resp = await fetch(BASE + path, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(opts.headers || {}),
    }, 
  });
  
  if (resp.status === 401 && path !== "/api/auth/login") {            // sessió no vàlida: tornem al login
    localStorage.removeItem("token");
    location.href = "index.html";
    return;
  }
  
  if (!resp.ok) throw new Error("Error " + resp.status);
  
  return resp.json();
}