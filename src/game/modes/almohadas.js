// GUERRA DE ALMOHADAS: de pie, 3 vs 3. Cada almohadazo quita aguante y empuja;
// mantener el botón carga un golpe fuerte. Con el aguante en cero caes y quedas fuera de la ronda.
// Gana la ronda el equipo que quede de pie. ESQUIVAR da un salto rápido.
// Animación propia del golpe: cualquier archivo en public/animaciones/almohadas/ (si no hay, se usa el gancho del boxeo).
import * as THREE from "three";
import { Mode, clamp, lerp, angDiff, Burst } from "./base.js";
import { Stander, handBone } from "./standing.js";
import { assets } from "../assets.js";

export class Almohadas extends Mode {
  constructor(g) {
    super(g); this.hideBars = false; 
    this.noCollide = true; this.standing = true;
    this.clips = { ...(assets.packData.boxeo || {}) };
    const own = assets.packData.almohadas || {};
    const k = Object.keys(own)[0];
    if (k) this.clips.almohada = own[k];
    this.swingName = k ? "almohada" : "gancho";
    this.fx = new Burst(g.scene, 260, 0.2);
  }
  build() {
    // cojines y colchonetas por la sala
    for (const [x, z, c] of [[-14, -7.6, 0xf4a261], [14, 7.6, 0x8ecae6], [-14, 7.6, 0xe9c46a], [14, -7.6, 0xcdb4db]]) this.box(3.2, 0.3, 1.6, c, x, -0.13, z, null, { roughness: 1 });
  }
  // almohada esponjosa: esfera aplastada con bordes inflados y costura del color del equipo
  pillow(p) {
    if (p.pillow) return;
    const geo = new THREE.SphereGeometry(0.5, 28, 18);
    const pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      // forma de almohada: ancha, plana y con las esquinas hinchadas
      const x = v.x * 2.0, y = v.y * 1.25, z = v.z * 0.62;
      const corner = Math.pow(Math.abs(v.x * v.y) * 4, 0.6) * 0.18;
      pos.setXYZ(i, x * (1 + corner), y * (1 + corner), z * (1 - corner * 1.6));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xfbfbf8, roughness: 1 }));
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 6, 40), new THREE.MeshStandardMaterial({ color: p.team === 0 ? 0x2f78c6 : 0xc83a3a }));
    seam.scale.set(2.0, 1.25, 1); m.add(seam);
    m.scale.setScalar(0.85); m.castShadow = true;
    const holder = new THREE.Group(); holder.add(m); m.position.set(0, 0.62, 0); m.rotation.z = Math.PI / 2;
    p.pillow = holder; p.hand = handBone(p);
    this.g.scene.add(holder);
  }
  reset() {
    for (const p of this.g.players) {
      p.out = false;
      if (!p.active) continue;
      if (!p.pw) p.pw = {};
      Object.assign(p.pw, { hp: 80, act: null, dodge: 0, dodgeCd: 0, down: false, stun: 0 });
      const sx = p.team === 0 ? -1 : 1;
      p.x = p.cx = sx * (5 + (p.slot === 0 ? 0 : 3)); p.z = p.cz = (p.slot - 1) * 3.5; p.vx = p.vz = 0;
      p.heading = p.team === 0 ? Math.PI / 2 : -Math.PI / 2;
      if (!p.anim && p.v.custom) p.anim = new Stander(p, this.clips, p.idx % 2 === 0 ? 1 : 2);
      if (p.anim) p.anim.stopShot(0.1);
      this.pillow(p);
    }
    this.g.emit("st", { text: "🛏️ ¡GUERRA DE ALMOHADAS!" });
  }
  alive(t) { return this.g.players.filter((p) => p.active && !p.empty && p.pw && !p.pw.down && p.team === t).length; }
  canCharge(p) { return !!(p && p.pw && !p.pw.down && !p.pw.act && this.g.phase === "PLAYING"); }
  input(p, kind, pw = 0) {
    const g = this.g, w = p.pw;
    if (!w || w.down || g.phase !== "PLAYING") return;
    if (kind === "act") {
      if (w.act || w.stun > 0) return;
      const power = clamp(pw || 0, 0, 1);
      w.act = { t: 0, done: false, power };
      if (p.anim) p.anim.play(this.swingName, { speed: this.swingName === "gancho" ? 1.15 : 1 });
      g.emit("s", { n: "swoosh" });
    } else if (kind === "boost") {
      if (w.dodgeCd > 0) return;
      w.dodge = 0.32; w.dodgeCd = 1.3;
      const sx = Math.cos(p.heading), sz = -Math.sin(p.heading);
      const side = Math.random() < 0.5 ? 1 : -1;
      p.vx = sx * side * 9 - Math.sin(p.heading) * 3; p.vz = sz * side * 9 - Math.cos(p.heading) * 3;
      g.emit("s", { n: "swoosh" });
    }
  }
  physics(dt) {
    const g = this.g, P = this.players.filter((p) => p.pw);
    this.fx.update(dt);
    for (const p of P) {
      const w = p.pw;
      w.dodge = Math.max(0, w.dodge - dt); w.dodgeCd = Math.max(0, w.dodgeCd - dt); w.stun = Math.max(0, w.stun - dt);
      if (w.act) {
        w.act.t += dt;
        if (!w.act.done && w.act.t >= 0.28) {
          w.act.done = true;
          for (const f of P) {
            if (f.team === p.team || f.pw.down) continue;
            const d = Math.hypot(f.x - p.x, f.z - p.z), ang = Math.abs(angDiff(Math.atan2(f.x - p.x, f.z - p.z), p.heading));
            if (d > 2.3 || ang > 1.05) continue;
            if (f.pw.dodge > 0) { g.emit("b", { text: `💨 ¡${f.name} LO ESQUIVÓ!`, d: 700, s: 1 }); continue; }
            const dmg = 24 + w.act.power * 30;
            f.pw.hp = Math.max(0, f.pw.hp - dmg); f.pw.stun = 0.25 + w.act.power * 0.3;
            const dx = (f.x - p.x) / (d || 1), dz = (f.z - p.z) / (d || 1);
            f.vx += dx * (7 + w.act.power * 9); f.vz += dz * (7 + w.act.power * 9);
            this.fx.emit(f.x, 2.4, f.z, 26 + Math.round(w.act.power * 40), 5 + w.act.power * 3, 0xffffff);
            g.hitStop = 0.05 + w.act.power * 0.08; g.shake = Math.max(g.shake || 0, 0.15 + w.act.power * 0.3);
            g.emit("b", { text: `-${Math.round(dmg)}`, d: 450, s: 1, c: p.team });
            g.emit("s", { n: "pillow" });
            p.st.goals += 1;
            if (f.anim) f.anim.play("head_hit", { speed: 1.3 });
            if (f.isLocal) g.hud.hitShake();
            if (f.pw.hp <= 0) {
              f.pw.down = true; f.out = true; p.st.knocks++;
              if (f.anim) f.anim.play("caida", { hold: true });
              g.emit("b", { text: `🛏️ ¡${f.name} CAYÓ!`, d: 1000, s: 1, c: p.team });
              g.emit("s", { n: "crash" });
              this.fx.emit(f.x, 1.5, f.z, 40, 6, 0xffffff);
            }
          }
        }
        if (w.act.t >= 0.62) w.act = null;
      }
      p.stab = (w.hp / 80) * 100;
    }
    // choques entre personas
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.pw.down || b.pw.down) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 1.0) { const k = (1.0 - d) / 2; a.x -= dx / d * k; a.z -= dz / d * k; b.x += dx / d * k; b.z += dz / d * k; }
    }
    if (g.phase !== "PLAYING") return;
    const n0 = this.alive(0), n1 = this.alive(1);
    if (!n0 || !n1) {
      if (!n0 && !n1) { g.phase = "GOAL"; g.phaseTimer = 2; g.goldenEnd = false; return; }
      const t = n0 ? 0 : 1;
      for (const p of P) if (p.team === t && !p.pw.down && p.anim) p.anim.play("victory", { hold: false });
      g.scorePoint(t, 1, null, `🛏️ ¡RONDA PARA EL ${g.tn[t]}!`);
    }
  }
  move(p, ax, az, dt) {
    const w = p.pw; if (!w) return true;
    if (w.down || w.stun > 0 || this.g.phase !== "PLAYING") { ax = 0; az = 0; }
    const sp = 5 * (w.act ? 0.5 : 1);
    if (w.dodge <= 0) { p.vx = lerp(p.vx, ax * sp, Math.min(1, dt * 9)); p.vz = lerp(p.vz, az * sp, Math.min(1, dt * 9)); }
    else { p.vx *= Math.pow(0.1, dt); p.vz *= Math.pow(0.1, dt); }
    p.x = clamp(p.x + p.vx * dt, -16, 16); p.z = clamp(p.z + p.vz * dt, -9.1, 9.1); p.cx = p.x; p.cz = p.z;
    // mirar al rival más cercano mientras pelea
    const f = this.nearestFoe(p);
    if (!w.down) { if (f && Math.hypot(f.x - p.x, f.z - p.z) < 6) this.faceTo(p, f.x, f.z, dt, 10); else if (Math.hypot(ax, az) > 0.2) this.faceTo(p, p.x + ax, p.z + az, dt, 10); }
    return true;
  }
  nearestFoe(p) {
    let best = null, bd = Infinity;
    for (const q of this.players) if (q.team !== p.team && q.pw && !q.pw.down) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  bot(p) {
    const w = p.pw; if (!w || w.down) return { ax: 0, az: 0 };
    const f = this.nearestFoe(p); if (!f) return { ax: 0, az: 0 };
    const d = Math.hypot(f.x - p.x, f.z - p.z), sk = this.skill();
    if (f.pw.act && !f.pw.act.done && d < 2.4 && w.dodgeCd <= 0 && Math.random() < 0.05 * sk) this.input(p, "boost");
    if (d < 2.0 && !w.act && Math.random() < 0.07 * sk) this.input(p, "act", Math.random() < 0.3 ? 0.4 + Math.random() * 0.6 : 0);
    const want = 1.6;
    const k = clamp((d - want) * 1.2, -1, 1), ux = (f.x - p.x) / d, uz = (f.z - p.z) / d, c = Math.sin(this.g.time + p.idx * 2) * 0.4;
    return { ax: ux * k - uz * c, az: uz * k + ux * c };
  }
  drawPlayer(p, dt) {
    const v = p.v;
    v.chair.visible = false; v.ring.visible = !p.out;
    v.root.position.set(p.x, 0, p.z); v.root.rotation.y = p.heading;
    v.person.position.set(0, 0, 0); v.person.rotation.set(0, 0, 0);
    if (p.anim) { const c = Math.cos(p.heading), s = Math.sin(p.heading); p.anim.update(dt, p.vx * c - p.vz * s, p.vx * s + p.vz * c); }
    // la almohada en la mano derecha
    if (p.pillow) {
      p.pillow.visible = p.active;
      if (p.hand) { p.hand.getWorldPosition(p.pillow.position); p.hand.getWorldQuaternion(p.pillow.quaternion); }
      else p.pillow.position.set(p.x + Math.cos(p.heading) * 0.6, 1.6, p.z - Math.sin(p.heading) * 0.6);
    }
    return true;
  }
  draw(dt) { if (!this.sim) this.fx.update(dt); }
  hud() {
    const L = this.g.local, w = L && L.pw;
    return {
      info: `🛏️ DE PIE · ${this.g.tn[0]} ${this.alive(0)} · ${this.g.tn[1]} ${this.alive(1)}` + (w ? ` · AGUANTE ${Math.round((w.hp / 80) * 100)}%` : ""),
      stab: w ? (w.hp / 80) * 100 : 100, ghost: w ? (w.hp / 80) * 100 : 100, stabLabel: "AGUANTE",
      btns: { act: "ALMOHADA", pass: null, boost: "ESQUIVAR", turbo: null, magnet: null, chaos: null, extra: null },
      boostCd: w ? w.dodgeCd : 0,
    };
  }
  snap() { return this.players.filter((p) => p.pw).flatMap((p) => [p.idx, Math.round(p.pw.hp), p.pw.act ? 1 : 0, p.pw.down ? 1 : 0, p.pw.dodge > 0 ? 1 : 0]); }
  apply(x) {
    if (!Array.isArray(x)) return;
    for (let i = 0; i + 4 < x.length; i += 5) {
      const p = this.g.players[x[i]]; if (!p) continue;
      if (!p.pw) p.pw = { hp: 100 };
      if (!p.anim && p.v.custom) p.anim = new Stander(p, this.clips, p.idx % 2 === 0 ? 1 : 2);
      this.pillow(p);
      const w = p.pw;
      if (p.anim) {
        if (x[i + 2] && !w.act) p.anim.play(this.swingName, { speed: 1.1 });
        if (x[i + 1] < w.hp - 1 && !x[i + 3]) { p.anim.play("head_hit", { speed: 1.3 }); this.fx.emit(p.x, 2.4, p.z, 14, 4, 0xffffff); }
        if (x[i + 3] && !w.down) p.anim.play("caida", { hold: true });
        if (!x[i + 3] && w.down) p.anim.stopShot();
      }
      w.hp = x[i + 1]; w.act = x[i + 2] ? { t: 0, done: true } : null; w.down = !!x[i + 3]; w.dodge = x[i + 4] ? 0.2 : 0; p.stab = (w.hp / 80) * 100;
    }
  }
  dispose() { for (const p of this.g.players) { if (p.anim) p.anim.dispose(); if (p.pillow) this.g.scene.remove(p.pillow); } }
}
