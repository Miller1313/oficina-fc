// Personajes de pie (boxeo, guerra de almohadas): mezcla las animaciones de guardia y pasos
// según hacia dónde se mueve, y pone encima golpes, reacciones, caídas y celebraciones.
import * as THREE from "three";
import { clipFor, setStanding } from "../assets.js";

export class Stander {
  constructor(p, clips, variant) {
    this.p = p; this.v = p.v; this.c = p.v.custom; this.clips = clips || {}; this.variant = variant;
    this.base = {}; this.shot = null; this.shotW = 0; this.hold = null; this.ready = false;
    if (!this.c) return;
    setStanding(this.v, true);
    const pick = (...names) => { for (const n of names) if (this.clips[n]) return clipFor(this.c, this.clips[n]); return null; };
    const V = variant === 2 ? "2" : "1";
    this.pick = pick;
    const mk = (clip, loop = true) => {
      if (!clip) return null;
      const a = this.c.mixer.clipAction(clip);
      a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      a.clampWhenFinished = !loop;
      return a;
    };
    this.mk = mk;
    this.base.idle = mk(pick("guardia"));
    this.base.fwd = mk(pick("adelante" + V, "adelante1", "adelante2"));
    this.base.back = mk(pick("atras" + V, "atras1", "atras2"));
    this.base.left = mk(pick("izquierda"));
    this.base.right = mk(pick("derecha"));
    for (const a of Object.values(this.base)) if (a) { a.setEffectiveWeight(0); a.play(); }
    if (this.base.idle) this.base.idle.setEffectiveWeight(1);
    this.w = { idle: 1, fwd: 0, back: 0, left: 0, right: 0 };
    this.ready = !!this.base.idle;
  }
  // golpe, reacción, etc.: se pone encima y vuelve a la guardia al terminar
  play(name, { speed = 1, hold = false, fade = 0.08 } = {}) {
    if (!this.c) return 0;
    const V = this.variant === 2 ? "2" : "1";
    const clip = this.pick(name + V, name, name + "1", name + "2");
    if (!clip) return 0;
    if (this.shot && this.shot.a) this.shot.a.fadeOut(fade);
    const a = this.mk(clip, false);
    a.reset(); a.timeScale = speed; a.setEffectiveWeight(1); a.fadeIn(fade); a.play();
    this.shot = { a, end: clip.duration / speed, t: 0, hold };
    return clip.duration / speed;
  }
  stopShot(fade = 0.15) { if (this.shot) { this.shot.a.fadeOut(fade); this.shot = null; } }
  loop(name) {
    if (!this.c) return;
    const V = this.variant === 2 ? "2" : "1";
    const clip = this.pick(name + V, name, name + "1");
    if (!clip) return;
    if (this.shot) this.shot.a.fadeOut(0.2);
    const a = this.mk(clip, true);
    a.reset(); a.setEffectiveWeight(1); a.fadeIn(0.25); a.play();
    this.shot = { a, end: Infinity, t: 0, hold: true };
  }
  // lx: lado, lz: adelante (velocidad en el marco del personaje)
  update(dt, lx, lz) {
    if (!this.c || !this.ready) return;
    const s = this.shot;
    if (s) {
      s.t += dt;
      if (!s.hold && s.t >= s.end - 0.06) { s.a.fadeOut(0.12); this.shot = null; }
    }
    const busy = this.shot ? 1 : 0;
    this.shotW += (busy - this.shotW) * Math.min(1, dt * (busy ? 22 : 10));
    const sp = Math.hypot(lx, lz);
    const target = { idle: 1, fwd: 0, back: 0, left: 0, right: 0 };
    if (sp > 0.35) {
      const f = Math.min(1, sp / 2.5);
      target.idle = 1 - f;
      if (Math.abs(lz) >= Math.abs(lx)) target[lz > 0 ? "fwd" : "back"] = f; else target[lx > 0 ? "left" : "right"] = f;
    }
    for (const k of ["fwd", "back", "left", "right"]) if (this.base[k]) this.base[k].timeScale = 0.7 + Math.min(1.1, sp / 3.2) * 0.6;
    for (const k of Object.keys(this.w)) {
      this.w[k] += (target[k] - this.w[k]) * Math.min(1, dt * 9);
      const a = this.base[k] || (k !== "idle" ? null : null);
      const wk = (this.base[k] ? this.w[k] : 0) + (!this.base[k] && k !== "idle" ? 0 : 0);
      if (a) a.setEffectiveWeight(wk * (1 - this.shotW * 0.98));
    }
    // si falta una animación de paso, se usa la guardia
    const missing = ["fwd", "back", "left", "right"].reduce((s2, k) => s2 + (this.base[k] ? 0 : this.w[k]), 0);
    if (this.base.idle && missing > 0) this.base.idle.setEffectiveWeight((this.w.idle + missing) * (1 - this.shotW * 0.98));
  }
  dispose() { if (this.c) setStanding(this.v, false); }
}

// mano derecha (para la almohada)
export function handBone(p) {
  const c = p.v.custom; if (!c) return null;
  let h = null;
  c.model.traverse((o) => { if (!h && (o.isBone || o.type === "Bone") && /(righthand|r ?hand|hand\.?r)$/i.test(o.name.replace(/^(mixamorig\d*|bip0*1?)[\s:_|]*/i, "").replace(/[\s:_.|-]/g, ""))) h = o; });
  return h;
}
