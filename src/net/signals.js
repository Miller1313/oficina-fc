// Reparte los mensajes de señalización WebRTC entre el canal del juego ("g") y el de voz ("v").
// Si llega un mensaje antes de que su canal esté listo, se guarda unos segundos.
import { fb } from "./firebase.js";

const handlers = new Map();
const waiting = new Map(); // ch -> [{from, data, t}]
let off = null, room = null;

export const signals = {
  open(code) {
    if (room === code) return;
    this.close();
    room = code;
    off = fb.onSignal(code, (from, ch, data) => {
      const h = handlers.get(ch);
      if (h) h(from, data);
      else {
        const list = waiting.get(ch) || [];
        list.push({ from, data, t: Date.now() });
        waiting.set(ch, list.slice(-40));
      }
    });
  },
  close() { if (off) off(); off = null; room = null; waiting.clear(); },
  on(ch, fn) {
    handlers.set(ch, fn);
    const list = (waiting.get(ch) || []).filter((m) => Date.now() - m.t < 15000);
    waiting.delete(ch);
    setTimeout(() => list.forEach((m) => { if (handlers.get(ch) === fn) fn(m.from, m.data); }), 0);
    return () => { if (handlers.get(ch) === fn) handlers.delete(ch); };
  },
  send(to, ch, data) { if (room) fb.sendSignal(room, to, ch, data).catch(() => {}); },
};
