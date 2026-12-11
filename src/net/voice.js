// Chat de voz entre jugadores (WebRTC, de teléfono a teléfono). Escuchar y hablar son cosas separadas.
import { fb } from "./firebase.js";
import { signals } from "./signals.js";
import { iceServers } from "../config.js";

const peers = new Map(); // uid -> {pc, audio, sender, cands, ready}
let joined = false, micStream = null, micOn = false, speakerOn = true, roomCode = null, offSig = null;
const listeners = new Set();
const emit = () => listeners.forEach((f) => f());
const micTrack = () => (micStream && micOn ? micStream.getAudioTracks()[0] : null);

function setupTransceiver(entry) {
  const pc = entry.pc;
  let tr = pc.getTransceivers().find((t) => t.receiver && t.receiver.track && t.receiver.track.kind === "audio");
  if (!tr) tr = pc.addTransceiver("audio", { direction: "sendrecv" });
  try { tr.direction = "sendrecv"; } catch {}
  entry.sender = tr.sender;
  entry.sender.replaceTrack(micTrack()).catch(() => {});
}

function ensurePeer(other, initiator) {
  if (peers.has(other)) return peers.get(other);
  const pc = new RTCPeerConnection({ iceServers });
  const audio = document.createElement("audio");
  audio.autoplay = true; audio.setAttribute("playsinline", ""); audio.style.display = "none";
  audio.muted = !speakerOn;
  document.body.appendChild(audio);
  const entry = { pc, audio, sender: null, cands: [], ready: false, level: 0 };
  peers.set(other, entry);
  pc.onicecandidate = (e) => { if (e.candidate) signals.send(other, "v", { type: "cand", cand: e.candidate.toJSON() }); };
  pc.ontrack = (e) => {
    audio.srcObject = e.streams[0] || new MediaStream([e.track]);
    const tryPlay = () => audio.play().catch(() => setTimeout(tryPlay, 800));
    tryPlay(); emit();
  };
  pc.onconnectionstatechange = () => { if (["failed", "closed"].includes(pc.connectionState)) closePeer(other); emit(); };
  if (initiator) {
    setupTransceiver(entry);
    pc.createOffer().then((o) => pc.setLocalDescription(o).then(() => signals.send(other, "v", { type: "offer", sdp: o.sdp }))).catch(() => {});
  }
  return entry;
}

function closePeer(u) {
  const p = peers.get(u);
  if (!p) return;
  try { p.pc.close(); } catch {}
  p.audio.srcObject = null; p.audio.remove();
  peers.delete(u);
  emit();
}

async function flush(p) {
  p.ready = true;
  const list = p.cands; p.cands = [];
  for (const c of list) await p.pc.addIceCandidate(c).catch(() => {});
}
let chain = Promise.resolve();
function onSignal(from, msg) { chain = chain.then(() => handle(from, msg)).catch(() => {}); }
async function handle(from, msg) {
  if (!joined) return;
  if (msg.type === "offer") {
    if (peers.has(from)) closePeer(from);
    const p = ensurePeer(from, false);
    await p.pc.setRemoteDescription({ type: "offer", sdp: msg.sdp });
    setupTransceiver(p);
    const ans = await p.pc.createAnswer();
    await p.pc.setLocalDescription(ans);
    signals.send(from, "v", { type: "answer", sdp: ans.sdp });
    await flush(p);
  } else if (msg.type === "answer") {
    const p = peers.get(from);
    if (p && p.pc.signalingState === "have-local-offer") { await p.pc.setRemoteDescription({ type: "answer", sdp: msg.sdp }); await flush(p); }
  } else if (msg.type === "cand") {
    const p = peers.get(from);
    if (!p) return;
    if (p.ready) await p.pc.addIceCandidate(msg.cand).catch(() => {});
    else p.cands.push(msg.cand);
  } else if (msg.type === "bye") closePeer(from);
}

export const voice = {
  get active() { return joined; },
  get micOn() { return micOn; },
  get speakerOn() { return speakerOn; },
  connected() { return [...peers.values()].filter((p) => p.pc.connectionState === "connected").length; },
  onChange(f) { listeners.add(f); return () => listeners.delete(f); },

  // Se llama con cada cambio de la sala: entra a escuchar y conecta con quien tenga la voz activa
  sync(code, room) {
    if (!window.RTCPeerConnection || !room) return;
    if (!joined || roomCode !== code) {
      if (joined) this.leave();
      joined = true; roomCode = code;
      signals.open(code);
      offSig = signals.on("v", onSignal);
      fb.updateMe(code, { voice: true }).catch(() => {});
    }
    const me = fb.uid;
    const ps = room.players || {};
    for (const other in ps) {
      if (other === me) continue;
      const v = ps[other];
      if (v.voice && v.online !== false && !peers.has(other) && me < other) ensurePeer(other, true);
      if ((!v.voice || v.online === false) && peers.has(other)) closePeer(other);
    }
    for (const other of [...peers.keys()]) if (!ps[other]) closePeer(other);
  },

  async setMic(on) {
    if (on) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Este dispositivo no permite usar el micrófono aquí");
      if (!micStream) {
        try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
        catch { throw new Error("Necesito permiso para usar el micrófono"); }
      }
      micOn = true;
    } else {
      micOn = false;
      if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    }
    for (const p of peers.values()) if (p.sender) p.sender.replaceTrack(micTrack()).catch(() => {});
    emit();
  },
  setSpeaker(on) {
    speakerOn = on;
    for (const p of peers.values()) { p.audio.muted = !on; if (on) p.audio.play().catch(() => {}); }
    emit();
  },
  resume() { for (const p of peers.values()) if (p.audio.srcObject && p.audio.paused && speakerOn) p.audio.play().catch(() => {}); },
  leave() {
    if (!joined) return;
    for (const other of [...peers.keys()]) { signals.send(other, "v", { type: "bye" }); closePeer(other); }
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    micOn = false; joined = false;
    if (offSig) offSig();
    fb.updateMe(roomCode, { voice: false }).catch(() => {});
    roomCode = null;
    emit();
  },
};
