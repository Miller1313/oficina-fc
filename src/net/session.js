// Transporte de la partida en línea. El anfitrión simula todo y manda "fotos" del estado;
// los demás mandan sus controles. Va por conexión directa (WebRTC) y, si no se puede,
// por el servidor de Firebase (relevo).
import { fb } from "./firebase.js";
import { signals } from "./signals.js";
import { iceServers } from "../config.js";

export class Session {
  constructor(code, isHost, hostUid) {
    this.code = code;
    this.isHost = isHost;
    this.hostUid = hostUid;
    this.peers = new Map(); // uid -> {pc, dc, cands, ready}
    this.remotes = [];
    this.snapCb = null;
    this.inputCb = null;
    this.lastSnapSeq = -1;
    this.lastFbWrite = 0;
    this.lastInputJson = "";
    this.closed = false;
    this.offs = [];
    signals.open(code);
    this.offs.push(signals.on("g", (from, msg) => this.onSignal(from, msg)));
    if (isHost) this.offs.push(fb.onInputs(code, (all) => { for (const u in all) if (this.inputCb) this.inputCb(u, all[u]); }));
    else this.offs.push(fb.onSnap(code, (s) => this.gotSnap(s)));
  }

  get directCount() { let n = 0; for (const p of this.peers.values()) if (p.dc && p.dc.readyState === "open") n++; return n; }
  get mode() {
    if (this.isHost) return this.remotes.length === 0 ? "—" : (this.directCount === this.remotes.length ? "DIRECTO" : (this.directCount ? "MIXTO" : "SERVIDOR"));
    const p = this.peers.get(this.hostUid);
    return p && p.dc && p.dc.readyState === "open" ? "DIRECTO" : "SERVIDOR";
  }

  // anfitrión: conectar con cada jugador remoto
  connect(remoteUids) {
    this.remotes = remoteUids.slice();
    if (!window.RTCPeerConnection) return;
    for (const u of remoteUids) this.offerTo(u);
  }

  offerTo(u) {
    if (this.closed) return;
    this.closePeer(u);
    const e = this.makePeer(u);
    const dc = e.pc.createDataChannel("g", { ordered: false, maxRetransmits: 0 });
    this.bindDc(u, dc);
    e.pc.createOffer()
      .then((o) => e.pc.setLocalDescription(o).then(() => signals.send(u, "g", { type: "offer", sdp: o.sdp })))
      .catch(() => {});
    e.retry = setTimeout(() => { if (!e.dc || e.dc.readyState !== "open") this.offerTo(u); }, 12000);
  }

  makePeer(u) {
    const pc = new RTCPeerConnection({ iceServers });
    const e = { pc, dc: null, cands: [], ready: false, retry: null };
    this.peers.set(u, e);
    pc.onicecandidate = (ev) => { if (ev.candidate) signals.send(u, "g", { type: "cand", cand: ev.candidate.toJSON() }); };
    pc.ondatachannel = (ev) => this.bindDc(u, ev.channel);
    pc.onconnectionstatechange = () => {
      if (this.isHost && pc.connectionState === "failed") setTimeout(() => this.offerTo(u), 2000);
    };
    return e;
  }

  bindDc(u, dc) {
    const e = this.peers.get(u);
    if (e) e.dc = dc;
    dc.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.k === "s") this.gotSnap(m.d);
      else if (m.k === "i" && this.inputCb) this.inputCb(u, m.d);
    };
  }

  closePeer(u) {
    const e = this.peers.get(u);
    if (!e) return;
    clearTimeout(e.retry);
    try { e.pc.close(); } catch {}
    this.peers.delete(u);
  }

  async onSignal(from, msg) {
    try {
      if (msg.type === "offer" && !this.isHost) {
        this.closePeer(from);
        const e = this.makePeer(from);
        await e.pc.setRemoteDescription({ type: "offer", sdp: msg.sdp });
        const ans = await e.pc.createAnswer();
        await e.pc.setLocalDescription(ans);
        signals.send(from, "g", { type: "answer", sdp: ans.sdp });
        await this.flush(e);
      } else if (msg.type === "answer") {
        const e = this.peers.get(from);
        if (e && e.pc.signalingState === "have-local-offer") { await e.pc.setRemoteDescription({ type: "answer", sdp: msg.sdp }); await this.flush(e); }
      } else if (msg.type === "cand") {
        const e = this.peers.get(from);
        if (!e) return;
        if (e.ready) await e.pc.addIceCandidate(msg.cand).catch(() => {});
        else e.cands.push(msg.cand);
      }
    } catch (err) { console.warn("red", err); }
  }

  async flush(e) {
    e.ready = true;
    const list = e.cands; e.cands = [];
    for (const c of list) await e.pc.addIceCandidate(c).catch(() => {});
  }

  gotSnap(s) {
    if (!s || typeof s.q !== "number") return;
    if (s.q <= this.lastSnapSeq && this.lastSnapSeq - s.q < 500) return;
    this.lastSnapSeq = s.q;
    if (this.snapCb) this.snapCb(s);
  }

  onSnap(cb) { this.snapCb = cb; }
  onInput(cb) { this.inputCb = cb; }

  // anfitrión → todos
  sendSnap(snap, important = false) {
    const str = JSON.stringify({ k: "s", d: snap });
    let missing = false;
    for (const u of this.remotes) {
      const e = this.peers.get(u);
      if (e && e.dc && e.dc.readyState === "open") { try { e.dc.send(str); } catch { missing = true; } }
      else missing = true;
    }
    const now = performance.now();
    if ((missing || important) && now - this.lastFbWrite > (important ? 0 : 110)) {
      this.lastFbWrite = now;
      fb.writeSnap(this.code, snap);
    }
  }

  // jugador → anfitrión
  sendInput(inp) {
    const e = this.peers.get(this.hostUid);
    if (e && e.dc && e.dc.readyState === "open") {
      try { e.dc.send(JSON.stringify({ k: "i", d: inp })); return; } catch {}
    }
    const now = performance.now();
    const j = JSON.stringify(inp);
    if (now - this.lastFbWrite > 90 && (j !== this.lastInputJson || now - this.lastFbWrite > 400)) {
      this.lastFbWrite = now;
      this.lastInputJson = j;
      fb.writeInput(this.code, inp);
    }
  }

  removeRemote(u) { this.remotes = this.remotes.filter((x) => x !== u); this.closePeer(u); }

  close() {
    this.closed = true;
    for (const u of [...this.peers.keys()]) this.closePeer(u);
    this.offs.forEach((f) => f && f());
    this.offs = [];
    if (this.isHost) fb.clearRelay(this.code);
  }
}
