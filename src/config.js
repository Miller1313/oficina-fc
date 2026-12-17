// Configuración de Firebase (mismo proyecto que ya usas en Cocotazo: las salas de Caos Corporativo
// usan códigos de 6 letras y la marca app:"oficinafc", así que no chocan con las de Cocotazo).
export const firebaseConfig = {
  apiKey: "AIzaSyAsM0IkAWTQzNa5pEKbFqCAIIDJS0GOFrQ",
  authDomain: "tablero-criollo.firebaseapp.com",
  databaseURL: "https://tablero-criollo-default-rtdb.firebaseio.com",
  projectId: "tablero-criollo",
  storageBucket: "tablero-criollo.firebasestorage.app",
  messagingSenderId: "578754975618",
  appId: "1:578754975618:web:8b3feac5f038b29bc7a19b",
};

// Servidores para conectar teléfono con teléfono (datos del juego y voz).
// Si con datos móviles no conecta, el juego sigue funcionando a través de Firebase (algo más lento).
export const iceServers = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun.cloudflare.com:3478"] },
  { urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turn:openrelay.metered.ca:443?transport=tcp"], username: "openrelayproject", credential: "openrelayproject" },
];

// Dirección de la versión web (GitHub Pages) que se manda en las invitaciones
export const WEB_URL = "https://miller1313.github.io/oficina-fc/";
export const APK_URL = "https://github.com/Miller1313/oficina-fc/releases/latest";
export const APP_NAME = "Caos Corporativo";
