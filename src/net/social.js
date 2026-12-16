// Amigos: presencia (conectado o no), jugadores recientes, lista de amigos e invitaciones a sala.
import { ref, set, update, onValue, onDisconnect, push, onChildAdded, remove, serverTimestamp, get } from "firebase/database";
import { fb } from "./firebase.js";

let started = false, me = null, inviteCb = null;
const base = (uid) => `users/${uid}/ofc`;
const inbox = (uid) => `rooms/OFCINV_${uid}/rtc/${uid}`;

export const social = {
  friends: {}, recent: {},
  listeners: new Set(),
  onChange(f) { this.listeners.add(f); return () => this.listeners.delete(f); },
  emit() { this.listeners.forEach((f) => f()); },

  async init(name, onInvite) {
    inviteCb = onInvite;
    if (started) { this.setName(name); return; }
    started = true;
    me = await fb.init();
    const r = fb.ref(base(me));
    await update(r, { name, online: true, lastSeen: serverTimestamp() }).catch(() => {});
    onDisconnect(fb.ref(base(me) + "/online")).set(false);
    onDisconnect(fb.ref(base(me) + "/lastSeen")).set(serverTimestamp());
    onDisconnect(fb.ref(base(me) + "/room")).set(null);
    onValue(fb.ref(base(me) + "/friends"), (s) => { this.friends = s.val() || {}; this.emit(); });
    onValue(fb.ref(base(me) + "/recent"), (s) => { this.recent = s.val() || {}; this.emit(); });
    onChildAdded(fb.ref(inbox(me)), (s) => {
      const v = s.val();
      remove(s.ref).catch(() => {});
      if (!v || !v.code || Date.now() - (v.t || 0) > 10 * 60 * 1000) return;
      if (inviteCb) inviteCb(v);
    });
  },
  setName(name) { if (me) update(fb.ref(base(me)), { name }).catch(() => {}); },
  setRoom(code) { if (me) update(fb.ref(base(me)), { room: code || null }).catch(() => {}); },
  addRecent(players) {
    if (!me) return;
    const upd = {};
    for (const p of players) if (p.uid && p.uid !== me) upd[p.uid] = { name: p.name, t: Date.now() };
    if (Object.keys(upd).length) update(fb.ref(base(me) + "/recent"), upd).catch(() => {});
  },
  addFriend(uid, name) { if (me && uid !== me) set(fb.ref(`${base(me)}/friends/${uid}`), { name, t: Date.now() }).catch(() => {}); },
  removeFriend(uid) { if (me) remove(fb.ref(`${base(me)}/friends/${uid}`)).catch(() => {}); },
  // estado de un amigo (conectado, en sala)
  watch(uid, cb) { return onValue(fb.ref(base(uid)), (s) => cb(s.val() || {})); },
  async invite(uid, code, myName) {
    await push(fb.ref(inbox(uid)), { from: me, name: myName, code, t: Date.now() });
  },
};

// Buscar una versión nueva de la APK en GitHub
export async function checkUpdate(current) {
  const res = await fetch("https://api.github.com/repos/Miller1313/oficina-fc/releases/latest", { cache: "no-cache" });
  if (!res.ok) throw new Error("No se pudo consultar GitHub");
  const j = await res.json();
  const n = parseInt(String(j.tag_name || "").split(".").pop(), 10) || 0;
  const apk = (j.assets || []).find((a) => /\.apk$/i.test(a.name));
  return { latest: n, tag: j.tag_name, newer: n > current, url: apk ? apk.browser_download_url : j.html_url, notes: j.body || "" };
}
