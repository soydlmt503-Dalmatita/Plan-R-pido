import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  doc,
  getDoc,
  setDoc,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyC8zMDiuVbK_70vOjH3OMcx6Bzn4E7YSzc",
  authDomain: "planrapidosv.firebaseapp.com",
  projectId: "planrapidosv",
  storageBucket: "planrapidosv.firebasestorage.app",
  messagingSenderId: "396882425380",
  appId: "1:396882425380:web:f8bc7da2352f8436dd8ab1",
  measurementId: "G-S939YRQP24"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app); 
async function asegurarSesionGoogle() {
  if (auth.currentUser) return auth.currentUser;
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}
let nombreUsuarioActual = "";

// 1. Revisa si ya tienes nombre guardado al entrar con Google
onAuthStateChanged(auth, async (user) => {
const vistaInvitado = document.getElementById("vistaInvitado");
const vistaUsuario = document.getElementById("vistaUsuario");
const correoUsuario = document.getElementById("correoUsuario");
const seccionNombre = document.getElementById("seccionNombre");
  if (!user) {

    nombreUsuarioActual = "";
    if (seccionNombre) seccionNombre.style.display = "none";
    if (vistaInvitado) vistaInvitado.style.display = "block";
    if (vistaUsuario) vistaUsuario.style.display = "none";
    await cargarPlanesOtros(null);
    localStorage.removeItem("planes_cache");
await cargarMisPlanes(null);
    return;
  }
  if (vistaInvitado) vistaInvitado.style.display = "none";
  if (vistaUsuario) vistaUsuario.style.display = "block";
  if (correoUsuario) correoUsuario.textContent = user.email || "";
  const snap = await getDoc(doc(db, "usuarios", user.uid));
  if (snap.exists() && snap.data().nombre) {
    nombreUsuarioActual = snap.data().nombre;
    if (seccionNombre) seccionNombre.style.display = "none";
  } else {
    document.getElementById("inputNombreUsuario").value = user.displayName || "";
    if (seccionNombre) seccionNombre.style.display = "block";
  }

  await cargarPlanesOtros(user.uid);
  await cargarMisPlanes(user.uid);
});

// 2. Guarda tu nombre cuando envías el formulario de nombre
document.getElementById("formNombre").addEventListener("submit", async (e) => {
  e.preventDefault();
  const user = auth.currentUser;
  if (!user) return;

  const nombre = document.getElementById("inputNombreUsuario").value.trim();
  if (!nombre) return;

  await setDoc(doc(db, "usuarios", user.uid), { nombre }, { merge: true });
  nombreUsuarioActual = nombre;
  document.getElementById("seccionNombre").style.display = "none";
  await cargarPlanesOtros(user.uid);
});

// 3. Guarda tu plan en Firestore junto con tu nombre y tu UID
async function guardarPlanEnNube(plan) {
  const user = await asegurarSesionGoogle();
  const autorNombre = nombreUsuarioActual || user.displayName || "Usuario";

  await addDoc(collection(db, "planes"), {
    titulo: plan.titulo,
    zona: plan.zona,
    autorUid: user.uid,
    autorNombre: autorNombre,
    creadoEn: Date.now()
  });

  await cargarPlanesOtros(user.uid);
  await cargarMisPlanes(user.uid);
}

// 4. Trae los planes de Firestore y muestra solo los de otros usuarios
async function obtenerPlanesDeNube() {
  const q = query(collection(db, "planes"), orderBy("creadoEn", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function cargarPlanesOtros(miUid) {
  const contenedor = document.getElementById("listaPlanesOtros");
  if (!contenedor) return;

  const todos = await obtenerPlanesDeNube();
  const otros = miUid ? todos.filter((p) => p.autorUid !== miUid) : todos;

  if (otros.length === 0) {
    contenedor.innerHTML = "<p>Todavía no hay planes de otros usuarios.</p>";
    return;
  }

  contenedor.innerHTML = otros
    .map((p) => `
      <div style="border-bottom: 1px solid #ccc; padding: 8px 0;">
        <strong>${p.titulo}</strong> (${p.zona})<br>
        <small>Por: ${p.autorNombre || "Anónimo"}</small>
      </div>
    `)
    .join("");
}
async function cargarMisPlanes(miUid) {
  const contenedor = document.getElementById("lista-planes");
  if (!contenedor) return;

  if (!miUid) {
    contenedor.innerHTML = "<p>Inicia sesión para ver tus planes.</p>";
    return;
  }

  const todos = await obtenerPlanesDeNube();
  const misPlanes = todos.filter((p) => p.autorUid === miUid);

  if (misPlanes.length === 0) {
    contenedor.innerHTML = "<p>Aún no has publicado planes con esta cuenta.</p>";
    return;
  }

  contenedor.innerHTML = misPlanes
    .map((p) => `
      <div style="border-bottom: 1px solid #334155; padding: 8px 0;">
        <strong>${p.titulo}</strong><br>
        <small>Zona: ${p.zona}</small>
      </div>
    `)
    .join("");
}

// Cambia esta URL cuando subas tu servidor a internet (ej. Render, Railway, VPS)
const API_URL = "http://localhost:3000/api/planes";

const form = document.getElementById("plan-form");
const lista = document.getElementById("lista-planes");
const statusBadge = document.getElementById("status-badge");
const btnSync = document.getElementById("btn-sync");

function guardarLocal(planes) {
  localStorage.setItem("planes_cache", JSON.stringify(planes));
}

function leerLocal() {
  return JSON.parse(localStorage.getItem("planes_cache") || "[]");
}
const btnRegistro = document.getElementById("btnRegistroGoogle");
const btnCerrarSesion = document.getElementById("btnCerrarSesion");

if (btnRegistro) {
  btnRegistro.addEventListener("click", async () => {
    try {
      const user = await asegurarSesionGoogle();
      const userRef = doc(db, "usuarios", user.uid);
      const userSnap = await getDoc(userRef);
      const secNombre = document.getElementById("seccionNombre");

      if (!userSnap.exists() && secNombre) {
        secNombre.style.display = "block";
      }
    } catch (error) {
      console.error("Error al registrarse con Google:", error);
    }
  });
}

if (btnCerrarSesion) {
  btnCerrarSesion.addEventListener("click", () => signOut(auth));
}

function renderPlanes(planes) {
  lista.innerHTML = "";
  if (!planes.length) {
    lista.innerHTML = `<li class="item"><div class="item-meta">Aún no hay planes publicados.</div></li>`;
    return;
  }

  planes.forEach((plan) => {
    const li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `
      <div class="item-title">${escapeHTML(plan.titulo)}</div>
      <div class="item-meta">Zona: ${escapeHTML(plan.zona)}</div>
    `;
    lista.appendChild(li);
  });
}

function escapeHTML(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function obtenerPlanes() {
  try {
    const planes = await obtenerPlanesDeNube();
    await cargarMisPlanes(auth.currentUser ? auth.currentUser.uid : null);
    if (statusBadge) statusBadge.textContent = "En línea";
  } catch (err) {
    console.error("Error leyendo Firestore:", err);
    await cargarMisPlanes(auth.currentUser ? auth.currentUser.uid : null);
    if (statusBadge) statusBadge.textContent = "Modo local";
  }
}

  form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const titulo = document.getElementById("titulo").value.trim();
  const zona = document.getElementById("zona").value.trim();
  if (!titulo || !zona) return;

  const nuevoPlan = { titulo, zona };

  try {
    await guardarPlanEnNube(nuevoPlan);
    form.reset();
    await cargarMisPlanes(auth.currentUser ? auth.currentUser.uid : null);
  } catch (err) {
    console.error("Error guardando en Firestore:", err);
  }
});

btnSync.addEventListener("click", obtenerPlanes);
obtenerPlanes();

// --- Mapa de El Salvador y ubicación (añadido) ---
let latPlanActual = 13.6929;
let lngPlanActual = -89.2182;
let mapaSV = null;
let marcadorSV = null;

function iniciarMapaElSalvador() {
  const contenedorMapa = document.getElementById("mapa-sv");
  if (!contenedorMapa || typeof L === "undefined" || mapaSV) return;

  mapaSV = L.map("mapa-sv").setView([latPlanActual, lngPlanActual], 9);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap"
  }).addTo(mapaSV);

  marcadorSV = L.marker([latPlanActual, lngPlanActual])
    .addTo(mapaSV)
    .bindPopup("El Salvador")
    .openPopup();
}

function pedirUbicacionElSalvador() {
  iniciarMapaElSalvador();
  if (!navigator.geolocation) return;

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      latPlanActual = pos.coords.latitude;
      lngPlanActual = pos.coords.longitude;
      if (mapaSV && marcadorSV) {
        mapaSV.setView([latPlanActual, lngPlanActual], 15);
        marcadorSV
          .setLatLng([latPlanActual, lngPlanActual])
          .bindPopup("Tu ubicación actual")
          .openPopup();
        const inputZona = document.getElementById("zona");
      if (inputZona) {
        inputZona.value = `${latPlanActual.toFixed(4)}, ${lngPlanActual.toFixed(4)}`;
        fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latPlanActual}&lon=${lngPlanActual}`
        )
          .then((res) => res.json())
          .then((data) => {
            const addr = data.address || {};
            const lugar =
              addr.suburb ||
              addr.neighbourhood ||
              addr.city ||
              addr.town ||
              addr.county ||
              addr.state;
            if (lugar) {
              inputZona.value = lugar;
            }
          })
          .catch(() => {});
      }
      }
    },
    () => {
      if (mapaSV) {
        mapaSV.setView([13.6929, -89.2182], 9);
      }
    }
  );
}

window.addEventListener("DOMContentLoaded", () => {
  iniciarMapaElSalvador();
  document
    .getElementById("btn-ubicacion")
    ?.addEventListener("click", pedirUbicacionElSalvador);
    if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});