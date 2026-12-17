// SUMO DE SILLAS: sacar a los rivales del círculo a empujones. Sin vida ni poderes:
// solo EMBESTIR, sin espera entre embestidas. Salirse del círculo (aunque sea solo) es perder.
import * as THREE from "three";
import { Mode, clamp, angDiff } from "./base.js";

const R = 8.0;
export class Sumo extends Mode {
  constructor(g) { super(g); this.noCollide = true; }
  build() {
    const g = this.g;
    const straw = new THREE.MeshStandardMaterial({ color: 0xd6bf7a, roughness: 0.95 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.2, 0.22, 10, 72), straw);
    ring.rotation.x = Math.PI / 2; ring.position.y = -0.16; ring.receiveShadow = true;
    g.scene.add(ring);
    for (const s of [-1, 1]) this.box(0.15, 0.03, 1.6, 0xffffff, s * 1.4, -0.26, 0);
    // tazones de sal y banderines en las esquinas
    for (const [x, z] of [[-13, -7.5], [13, -7.5], [-13, 7.5], [13, 7.5]]) {
      this.cyl(0.12, 0.12, 4.2, 0x6b4a2a, x, 1.8, z);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), new THREE.MeshStandardMaterial({ color: [0xe63946, 0x2f78c6, 0xffffff, 0xffd166][(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)], side: THREE.DoubleSide }));
      fl.position.set(x + 0.62, 2.6, z); g.scene.add(fl);
    }
  }
  reset() {
    for (const p of this.g.players) {
      p.out = false; p.dashT = 0; p.dashCd = 0;
      if (!p.active) continue;
      const sx = p.team === 0 ? -1 : 1;
      p.x = p.cx = sx * 3.2 - sx * (p.slot === 0 ? 0 : 1.6); p.z = p.cz = (p.slot - 1) * 2.4;
      p.vx = p.vz = 0; p.heading = p.team === 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    this.g.emit("st", { text: "SUMO · ¡Saca a los rivales del círculo!" });
  }
  inRing(t) { return this.g.players.filter((p) => p.active && !p.empty && !p.out && p.team === t).length; }
  input(p, kind) {
    const g = this.g;
    if (kind !== "act" || p.out || g.phase !== "PLAYING" || p.dashCd > 0) return;
    const sp = 15;
    p.vx = Math.sin(p.heading) * sp; p.vz = Math.cos(p.heading) * sp;
    p.dashT = 0.32; p.dashCd = 0.18;
    g.emit("s", { n: "turbo" });
  }
  move(p, ax, az, dt) {
    if (!p.out) return false;
    // fuera del círculo: la silla sigue deslizándose hasta frenar
    p.vx *= Math.pow(0.2, dt); p.vz *= Math.pow(0.2, dt);
    p.x = clamp(p.x + p.vx * dt, -16, 16); p.z = clamp(p.z + p.vz * dt, -9.2, 9.2); p.cx = p.x; p.cz = p.z;
    return true;
  }
  physics(dt) {
    const g = this.g, P = this.players.filter((p) => !p.out);
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j];
      let dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz) || 0.001;
      if (d > 1.5) continue;
      dx /= d; dz /= d;
      const push = (1.5 - d) / 2;
      a.x -= dx * push; a.z -= dz * push; b.x += dx * push; b.z += dz * push;
      const rel = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz;
      if (rel > 0) {
        // quien embiste empuja mucho más fuerte
        const ka = a.dashT > 0 ? 2.1 : 1, kb = b.dashT > 0 ? 2.1 : 1;
        b.vx += dx * rel * ka * 1.05; b.vz += dz * rel * ka * 1.05;
        a.vx -= dx * rel * kb * 0.55; a.vz -= dz * rel * kb * 0.55;
        if (rel > 5) { g.emit("s", { n: "bump" }); if (rel > 9) g.shake = Math.max(g.shake || 0, 0.25); }
      }
      a.cx = a.x; a.cz = a.z; b.cx = b.x; b.cz = b.z;
    }
    if (g.phase !== "PLAYING") return;
    for (const p of P) {
      if (Math.hypot(p.x, p.z) > R) {
        p.out = true;
        g.emit("b", { text: `🔵 ¡${p.name} FUERA DEL CÍRCULO!`, d: 1000, s: 1, c: p.team });
        g.emit("s", { n: "crash" });
      }
    }
    const n0 = this.inRing(0), n1 = this.inRing(1);
    if (n0 === 0 || n1 === 0) {
      if (n0 === 0 && n1 === 0) { g.emit("b", { text: "¡NADIE QUEDÓ EN EL CÍRCULO! Se repite", d: 1500 }); g.phase = "GOAL"; g.phaseTimer = 1.8; g.goldenEnd = false; return; }
      const t = n0 ? 0 : 1;
      g.scorePoint(t, 1, null, `🔵 ¡RONDA PARA EL ${g.tn[t]}!`);
    }
  }
  bot(p) {
    if (p.out) return { ax: 0, az: 0 };
    const foes = this.players.filter((q) => q.team !== p.team && !q.out);
    const r = Math.hypot(p.x, p.z);
    // cerca del borde: volver al centro primero
    if (r > R - 1.9) return { ax: -p.x / r, az: -p.z / r };
    if (!foes.length) return { ax: 0, az: 0 };
    const e = foes.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
    // ponerse del lado del centro para empujarlo hacia afuera
    const er = Math.hypot(e.x, e.z) || 1;
    const tx = e.x - (e.x / er) * 1.6, tz = e.z - (e.z / er) * 1.6;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    const want = Math.atan2(e.x - p.x, e.z - p.z);
    if (d < 3.4 && Math.abs(angDiff(want, p.heading)) < 0.35 && Math.random() < 0.09 * this.skill()) this.input(p, "act");
    const go = d < 3.6 ? { ax: (e.x - p.x) / d, az: (e.z - p.z) / d } : this.seek(p, tx, tz);
    return go;
  }
  hud() {
    return {
      info: `🔵 EN EL CÍRCULO · ${this.g.tn[0]} ${this.inRing(0)} · ${this.g.tn[1]} ${this.inRing(1)}`,
      btns: { act: "EMBESTIR", pass: null, boost: null, turbo: null, magnet: null, chaos: null, extra: null }, hideStab: true,
    };
  }
}
