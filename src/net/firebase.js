// Servidor: Firebase (inicio anónimo + Realtime Database) para salas, chat, señalización y relevo.
import { initializeApp } from "firebase/app";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { getDatabase, ref, get, set, update, onValue, runTransaction, onDisconnect, push, onChildAdded, remove, query, limitToLast, serverTimestamp } from "firebase/database";
import { firebaseConfig } from "../config.js";

let auth = null, db = null, uid = null, ready = null;
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const MAX_PLAYERS = 6;

function errText(e) {
  const c = (e && e.code) || "";
  if (c.includes("network")) return "Sin conexión a internet";
  if (c.includes("PERMISSION_DENIED") || c.includes("permission")) return "El servidor rechazó la operación";
  return (e && e.message) || "Error de conexión";
}

export const fb = {
  get uid() { return uid; },
  async init() {
    if (ready) return ready;
    ready = (async () => {
      const app = initializeApp(firebaseConfig);
      auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
      db = getDatabase(app);
      await new Promise((res) => { const off = onAuthStateChanged(auth, (u) => { off(); res(u); }); });
      if (!auth.currentUser) {
        try { await signInAnonymously(auth); } catch (e) { ready = null; throw new Error(errText(e)); }
      }
      uid = auth.currentUser.uid;
      return uid;
    })();
    return ready;
  },
  ref: (p) => ref(db, p),

  async createRoom(name, cfg) {
    await this.init();
    for (let i = 0; i < 25; i++) {
      const code = Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join("");
      const r = await runTransaction(ref(db, "rooms/" + code), (cur) => {
        if (cur) return;
        return {
          app: "oficinafc", code, host: uid, status: "lobby", created: Date.now(), cfg,
          players: { [uid]: { name, team: 0, joinedAt: Date.now(), online: true } },
        };
      });
      if (r.committed) { this.presence(code); return code; }
    }
    throw new Error("No se pudo crear la sala, intenta de nuevo");
  },

  async joinRoom(code, name) {
    await this.init();
    code = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const s = await get(ref(db, "rooms/" + code));
    const r = s.val();
    if (!r || r.app !== "oficinafc") throw new Error("No existe una sala con ese código");
    const ps = r.players || {};
    const mine = ps[uid];
    const online = Object.entries(ps).filter(([k, v]) => v.online !== false && k !== uid);
    if (!mine && online.length >= MAX_PLAYERS) throw new Error("La sala está llena (6 jugadores)");
    if (r.status === "playing" && !mine) throw new Error("Esa partida ya empezó. Espera a que termine");
    let team = mine ? mine.team : 0;
    if (!mine) {
      const c = [0, 0];
      online.forEach(([, v]) => c[v.team || 0]++);
      team = c[0] <= c[1] ? 0 : 1;
      if (c[team] >= 3) team = 1 - team;
    }
    await update(ref(db, `rooms/${code}/players/${uid}`), { name, team, joinedAt: mine?.joinedAt || Date.now(), online: true });
    this.presence(code);
    return code;
  },

  presence(code) {
    const r = ref(db, `rooms/${code}/players/${uid}/online`);
    onDisconnect(r).set(false);
    set(r, true).catch(() => {});
  },
  async leaveRoom(code) {
    if (!db || !code) return;
    await remove(ref(db, `rooms/${code}/players/${uid}`)).catch(() => {});
  },
  watchRoom(code, cb) { return onValue(ref(db, "rooms/" + code), (s) => cb(s.val())); },
  async getRoom(code) { const s = await get(ref(db, "rooms/" + code)); return s.val(); },
  updateRoom(code, partial) { return update(ref(db, "rooms/" + code), partial); },
  updateMe(code, partial) { return update(ref(db, `rooms/${code}/players/${uid}`), partial); },
  updatePlayer(code, who, partial) { return update(ref(db, `rooms/${code}/players/${who}`), partial); },

  // chat
  sendChat(code, name, text) { return push(ref(db, `rooms/${code}/chat`), { uid, name, text: String(text).slice(0, 140), t: Date.now() }); },
  onChat(code, cb) { return onChildAdded(query(ref(db, `rooms/${code}/chat`), limitToLast(25)), (s) => cb(s.val())); },

  // señalización WebRTC (un solo buzón por jugador, con canal "ch")
  sendSignal(code, to, ch, data) { return push(ref(db, `rooms/${code}/rtc/${to}`), { from: uid, ch, data: JSON.stringify(data) }); },
  onSignal(code, cb) {
    return onChildAdded(ref(db, `rooms/${code}/rtc/${uid}`), (s) => {
      const v = s.val();
      remove(s.ref).catch(() => {});
      try { cb(v.from, v.ch, JSON.parse(v.data)); } catch {}
    });
  },

  // relevo por servidor cuando no hay conexión directa
  writeSnap(code, snap) { return set(ref(db, `rooms/${code}/snap`), snap).catch(() => {}); },
  onSnap(code, cb) { return onValue(ref(db, `rooms/${code}/snap`), (s) => { const v = s.val(); if (v) cb(v); }); },
  writeInput(code, inp) { return set(ref(db, `rooms/${code}/in/${uid}`), inp).catch(() => {}); },
  onInputs(code, cb) { return onValue(ref(db, `rooms/${code}/in`), (s) => { const v = s.val(); if (v) cb(v); }); },
  clearRelay(code) { return update(ref(db, `rooms/${code}`), { snap: null, in: null }).catch(() => {}); },
  now: () => serverTimestamp(),
};
