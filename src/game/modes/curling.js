// CURLING DE SILLA EN LA AZOTEA: por turnos, cada jugador lanza su silla deslizándose
// hacia la orilla del edificio. Quien se cae del edificio queda fuera; gana la mano el equipo
// cuya silla quede más cerca de la orilla (un punto por cada silla más cerca que la mejor rival).
// Hay obstáculos y las sillas chocan entre sí (se puede tumbar al rival por la orilla).
import * as THREE from "three";
import { Mode, clamp, lerp, r2 } from "./base.js";

const EDGE = 14, X0 = -22, HALFW = 6.4, MU = 2.1, R = 0.72;
const OBST = [[-6, -2.5, 1.6, 1.4], [-1, 3.2, 1.4, 1.4], [4, -0.6, 1.2, 2.6], [8.5, 3.8, 1.6, 1.2], [9.5, -4, 1.2, 1.2]];

export class Curling extends Mode {
  constructor(g) {
    super(g);
    this.ownWorld = true; this.hideFloor = true; this.noCollide = true;
    const m = g.minutes || 3;
    this.ends = m <= 2 ? 2 : m >= 5 ? 4 : 3;
    this.end = 1; this.state = "aim"; this.queue = []; this.cur = null; this.timer = 20;
  }
  build() {
    const g = this.g, S = g.scene;
    // azotea (losa), fachada del edificio y ciudad abajo
    const slab = this.box(EDGE - X0 + 6, 0.6, HALFW * 2 + 1.4, 0x8a8f96, (EDGE + X0 - 6) / 2, -0.58, 0, S, { roughness: 0.95 });
    const tex = document.createElement("canvas"); tex.width = 512; tex.height = 128;
    const c2 = tex.getContext("2d"); c2.fillStyle = "#8a8f96"; c2.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 2000; i++) { c2.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; c2.fillRect(Math.random() * 512, Math.random() * 128, 2, 2); }
    slab.material.map = new THREE.CanvasTexture(tex); slab.material.map.colorSpace = THREE.SRGBColorSpace; slab.material.needsUpdate = true;
    const fac = this.box(EDGE - X0 + 6, 60, HALFW * 2 + 1.4, 0x4a5560, (EDGE + X0 - 6) / 2, -30.9, 0, S, { roughness: 0.8 });
    fac.castShadow = false;
    // ventanas encendidas en la fachada
    const wm = new THREE.MeshBasicMaterial({ color: 0xffd89a });
    for (let y = -4; y > -40; y -= 3) for (let z = -6; z <= 6; z += 2.4) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), wm); w.position.set(EDGE + 0.01, y, z); w.rotation.y = Math.PI / 2; if (Math.random() < 0.55) S.add(w); }
    const city = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 1 }));
    city.rotation.x = -Math.PI / 2; city.position.y = -60; S.add(city);
    const bg = new THREE.BoxGeometry(1, 1, 1), bm = new THREE.MeshStandardMaterial({ color: 0x5b6672, roughness: 0.8 });
    const im = new THREE.InstancedMesh(bg, bm, 60), m4 = new THREE.Matrix4();
    for (let i = 0; i < 60; i++) {
      const x = 30 + Math.random() * 140, z = (Math.random() - 0.5) * 200, h = 15 + Math.random() * 70, w = 8 + Math.random() * 14;
      m4.compose(new THREE.Vector3(x, -60 + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, w)); im.setMatrixAt(i, m4);
    }
    S.add(im);
    // pretil bajo a los lados (no en la orilla de la meta)
    for (const s of [-1, 1]) this.box(EDGE - X0 + 6, 0.6, 0.3, 0xb0b6bc, (EDGE + X0 - 6) / 2, 0.02, s * (HALFW + 0.55), S);
    // franjas de puntuación cerca de la orilla
    for (const [d, col] of [[1, 0xe63946], [2.5, 0xffd166], [4.5, 0x2a9d8f]]) {
      const st = new THREE.Mesh(new THREE.PlaneGeometry(0.18, HALFW * 2), new THREE.MeshBasicMaterial({ color: col }));
      st.rotation.x = -Math.PI / 2; st.position.set(EDGE - d, -0.27, 0); S.add(st);
    }
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.2, HALFW * 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    line.rotation.x = -Math.PI / 2; line.position.set(X0 + 2, -0.27, 0); S.add(line);
    // obstáculos: aires acondicionados y ductos
    for (const [x, z, w, d] of OBST) {
      const ac = this.box(w, 1.2, d, 0xd9dde1, x, 0.32, z, S, { roughness: 0.5 });
      const grill = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * 0.35, Math.min(w, d) * 0.35, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x3a3f44 }));
      grill.position.set(0, 0.62, 0); ac.add(grill);
    }
    this.aimLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false }));
    this.aimLine.rotation.x = -Math.PI / 2; this.aimLine.renderOrder = 15; S.add(this.aimLine);
    // borde de la orilla
    this.box(0.3, 0.1, HALFW * 2, 0xffbe0b, EDGE - 0.15, -0.23, 0, S);
  }
  reset() {
    const g = this.g;
    const T = [0, 1].map((t) => g.players.filter((p) => p.active && !p.empty && p.team === t).sort((a, b) => a.slot - b.slot));
    // turnos alternos; empieza el equipo que perdió la mano anterior
    const first = this.lastWinner === 0 ? 1 : 0;
    this.queue = [];
    for (let i = 0; i < 3; i++) for (const t of [first, 1 - first]) if (T[t][i]) this.queue.push(T[t][i]);
    this.queue.forEach((p, k) => {
      p.out = false; p.thrown = false; p.fy = 0; p.fvy = 0; p.vx = p.vz = 0;
      p.x = p.cx = X0 - 2.5; p.z = p.cz = -HALFW + 1 + k * ((HALFW * 2 - 2) / Math.max(1, this.queue.length - 1)); p.heading = Math.PI / 2;
    });
    this.state = "aim"; this.next();
    g.emit("st", { text: `🥌 MANO ${this.end} DE ${this.ends} · ¡Lo más cerca de la orilla sin caerse!` });
  }
  next() {
    const p = this.queue.find((q) => !q.thrown);
    if (!p) { this.score(); return; }
    this.cur = p; this.state = "aim"; this.timer = 20;
    p.x = p.cx = X0; p.z = p.cz = 0; p.heading = Math.PI / 2; p.vx = p.vz = 0;
    if (!p.human) this.plan = null;
    this.g.emit("b", { text: `🥌 LANZA ${p.name}`, d: 900, s: 1, c: p.team });
  }
  canCharge(p) { return !!(p && p === this.cur && this.state === "aim" && this.g.phase === "PLAYING"); }
  input(p, kind, pw = 0) { if (kind === "act" && p === this.cur && this.state === "aim" && this.g.phase === "PLAYING") this.launch(p, clamp(pw || 0.4, 0.05, 1)); }
  launch(p, pw) {
    const sp = 6 + pw * 13;
    p.vx = Math.sin(p.heading) * sp; p.vz = Math.cos(p.heading) * sp;
    p.thrown = true; this.state = "slide"; this.settle = 0;
    this.g.emit("s", { n: "turbo" });
  }
  sliding() { return this.queue.filter((p) => p.thrown && !p.out); }
  physics(dt) {
    const g = this.g;
    if (g.phase !== "PLAYING") return;
    if (this.state === "aim" && this.cur) {
      this.timer -= dt;
      if (!this.cur.human) this.botAim(dt);
      else if (this.timer <= 0) this.launch(this.cur, 0.45);
      return;
    }
    if (this.state === "between") { this.wait -= dt; if (this.wait <= 0) this.next(); return; }
    if (this.state !== "slide") return;
    const P = this.sliding();
    for (let s = 0; s < 3; s++) {
      const h = dt / 3;
      for (const p of P) {
        if (p.falling) continue;
        p.x += p.vx * h; p.z += p.vz * h;
        const sp = Math.hypot(p.vx, p.vz), ns = Math.max(0, sp - MU * h);
        if (sp > 0) { p.vx *= ns / sp; p.vz *= ns / sp; }
        // pretil lateral
        if (Math.abs(p.z) > HALFW - R) { p.z = Math.sign(p.z) * (HALFW - R); p.vz *= -0.5; }
        if (p.x < X0 - 3) { p.x = X0 - 3; p.vx = Math.abs(p.vx) * 0.4; }
        // obstáculos
        for (const [x, z, w, d] of OBST) {
          const hx = w / 2 + R, hz = d / 2 + R, dx = p.x - x, dz = p.z - z;
          if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
            if (hx - Math.abs(dx) < hz - Math.abs(dz)) { p.x = x + Math.sign(dx) * hx; p.vx = Math.abs(p.vx) * Math.sign(dx) * 0.5; }
            else { p.z = z + Math.sign(dz) * hz; p.vz = Math.abs(p.vz) * Math.sign(dz) * 0.5; }
            if (sp > 3) g.emit("s", { n: "bump" });
          }
        }
        // ¡se cayó del edificio!
        if (p.x > EDGE + 0.1) { p.falling = true; p.fvy = 0; p.out = true; g.emit("b", { text: `😱 ¡${p.name} SE CAYÓ DEL EDIFICIO!`, d: 1300, c: p.team }); g.emit("s", { n: "crash" }); }
      }
      // choques entre sillas
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const a = P[i], b = P[j]; if (a.falling || b.falling) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
        if (d < R * 2) {
          const nx = dx / d, nz = dz / d, k = (R * 2 - d) / 2;
          a.x -= nx * k; a.z -= nz * k; b.x += nx * k; b.z += nz * k;
          const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
          if (rel > 0) { const im = rel * 0.92; a.vx -= im * nx; a.vz -= im * nz; b.vx += im * nx; b.vz += im * nz; if (rel > 2.5) g.emit("s", { n: "bump" }); }
        }
      }
    }
    for (const p of P) { p.cx = p.x; p.cz = p.z; }
    for (const p of this.queue) if (p.falling) { p.fvy -= 20 * dt; p.fy += p.fvy * dt; p.x += Math.max(2, p.vx) * dt; p.cx = p.x; if (p.fy < -55) p.fy = -55; }
    // ¿ya se detuvo todo?
    const moving = P.some((p) => Math.hypot(p.vx, p.vz) > 0.08);
    if (!moving) { this.settle += dt; if (this.settle > 0.6) { for (const p of P) p.vx = p.vz = 0; this.state = "between"; this.wait = 0.9; } }
  }
  score() {
    const g = this.g;
    const st = this.queue.filter((p) => p.thrown && !p.out);
    const best = [0, 1].map((t) => Math.max(-Infinity, ...st.filter((p) => p.team === t).map((p) => p.x)));
    let w = -1, pts = 0;
    if (best[0] > best[1]) w = 0; else if (best[1] > best[0]) w = 1;
    if (w >= 0) {
      pts = st.filter((p) => p.team === w && p.x > best[1 - w]).length;
      if (w === 0) g.blue += pts; else g.red += pts;
      const top = st.filter((p) => p.team === w).sort((a, b) => b.x - a.x)[0];
      if (top) { top.st.goals += pts; top.goals += pts; }
      g.emit("g", { team: w, x: EDGE - 1, z: top ? top.z : 0, fx: top ? top.fx : "confeti" });
      g.emit("s", { n: "goal" });
    }
    this.lastWinner = w;
    g.emit("b", { text: w >= 0 ? `🥌 MANO ${this.end}: +${pts} ${g.tn[w]}` : `🥌 MANO ${this.end}: nadie puntúa`, d: 2400, c: w >= 0 ? w : undefined });
    this.state = "done";
    if (this.end >= this.ends) {
      if (g.blue === g.red && !this.extra) { this.extra = true; this.end++; this.ends++; g.emit("b", { text: "🥌 ¡EMPATE! MANO EXTRA", d: 1800 }); }
      else { this.endT = 3.2; return; }
    } else this.end++;
    g.phase = "GOAL"; g.phaseTimer = 3; g.goldenEnd = false;
  }
  clock(dt) {
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) this.g.endMatch(); return true; }
    return this.g.phase === "PLAYING";
  }
  // ¿el camino de la silla (ancho de la silla) entre dos puntos choca con algún obstáculo?
  pathClear(x0, z0, x1, z1, skip = null) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4);
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t);
      if (OBST.some(([ox, oz, w, d]) => Math.abs(x - ox) < w / 2 + R + 0.15 && Math.abs(z - oz) < d / 2 + R + 0.15)) return false;
      if (this.queue.some((q) => q !== skip && q !== this.cur && q.thrown && !q.out && Math.hypot(q.x - x, q.z - z) < R * 2 && t < 0.97)) return false;
    }
    return true;
  }
  botAim(dt) {
    const p = this.cur, sk = this.skill();
    if (!this.plan) {
      const foes = this.queue.filter((q) => q.thrown && !q.out && q.team !== p.team);
      const mine = this.queue.filter((q) => q.thrown && !q.out && q.team === p.team);
      const fb = foes.sort((a, b) => b.x - a.x)[0], mb = Math.max(-Infinity, ...mine.map((q) => q.x));
      const lanes = []; for (let z = -HALFW + R + 0.3; z <= HALFW - R - 0.3; z += 0.35) lanes.push(z);
      let plan = null;
      // 1) sacar al rival si va ganando cerca de la orilla y hay camino
      if (fb && fb.x > mb && fb.x > EDGE - 6 && Math.random() < 0.7 * sk + 0.15) {
        const cand = lanes.map((z) => ({ z, ang: Math.atan2(fb.x - X0, fb.z - z) })).filter((c) => Math.abs(c.ang - Math.PI / 2) < 0.42 && this.pathClear(X0, c.z, fb.x, fb.z, fb)).sort((a, b) => Math.abs(a.z - fb.z) - Math.abs(b.z - fb.z));
        if (cand.length) { const c = cand[0], d = Math.hypot(fb.x - X0, fb.z - c.z); plan = { z: c.z, ang: c.ang, need: Math.sqrt(2 * MU * d) + 4.5 + Math.random() * 1.5 }; }
      }
      // 2) si no, quedar cerca de la orilla por un carril recto libre
      if (!plan) {
        const tx = EDGE - 0.6 - Math.random() * 1.6 * (1.35 - sk);
        const free = lanes.filter((z) => this.pathClear(X0, z, tx, z));
        const z = free.length ? free[Math.floor(Math.random() * free.length)] : 0;
        plan = { z, ang: Math.PI / 2, need: Math.sqrt(2 * MU * (tx - X0)) };
      }
      plan.pw = clamp((plan.need - 6) / 13 * (1 + (Math.random() - 0.5) * 0.08 / sk), 0.05, 1);
      plan.wait = 1.4 + Math.random();
      this.plan = plan;
    }
    const P = this.plan;
    p.z += clamp(P.z - p.z, -dt * 4, dt * 4); p.cz = p.z;
    p.heading += clamp(P.ang - p.heading, -dt, dt);
    P.wait -= dt;
    if (P.wait <= 0 && Math.abs(P.ang - p.heading) < 0.01 && Math.abs(P.z - p.z) < 0.05) this.launch(p, P.pw);
  }
  move(p, ax, az, dt) {
    if (p === this.cur && this.state === "aim" && p.human) {
      p.z = clamp(p.z + ax * dt * 4, -HALFW + R, HALFW - R); p.cz = p.z;
      p.heading = clamp(p.heading + az * dt * 0.7, Math.PI / 2 - 0.45, Math.PI / 2 + 0.45);
    }
    return true;
  }
  drawPost(p, dt) {
    const v = p.v;
    v.chair.position.y = p.fy || 0; v.root.position.y = p.fy || 0;
    if (p.falling) { v.chair.rotation.z = -1.2; v.root.rotation.z = -0.8; } else v.root.rotation.z = 0;
  }
  draw() {
    const p = this.cur, show = p && p.isLocal && this.state === "aim";
    this.aimLine.visible = !!show;
    if (show) {
      const ch = this.g.charge ? clamp((this.g.time - this.g.charge.t0) / 0.95, 0, 1) : 0.35;
      const sp = 6 + ch * 13, L = Math.min(40, (sp * sp) / (2 * MU));
      this.aimLine.scale.y = L;
      this.aimLine.position.set(p.x + Math.sin(p.heading) * L / 2, -0.2, p.z + Math.cos(p.heading) * L / 2);
      this.aimLine.rotation.z = p.heading;
    }
  }
  camera(dt) {
    const p = this.cur;
    if (this.state === "aim" && p) { this.camTo(X0 - 7, 4.8, p.z, X0 + 12, 0, p.z * 0.5, dt, 3); return true; }
    const P = this.sliding().filter((q) => Math.hypot(q.vx, q.vz) > 0.1 && !q.falling);
    const f = this.queue.find((q) => q.falling && q.fy > -40);
    if (f) { this.camTo(EDGE - 4, 6, f.z + 8, f.x, f.fy, f.z, dt, 3); return true; }
    const t = P.sort((a, b) => Math.hypot(b.vx, b.vz) - Math.hypot(a.vx, a.vz))[0];
    if (t) this.camTo(t.x - 8, 5.5, t.z * 0.6, t.x + 4, 0, t.z * 0.6, dt, 2.5);
    else this.camTo(EDGE - 16, 11, 9, EDGE - 4, 0, 0, dt, 2);
    return true;
  }
  hud() {
    const L = this.g.local, mine = L && L === this.cur && this.state === "aim";
    const st = this.queue.filter((p) => p.thrown && !p.out);
    const best = [0, 1].map((t) => { const b = st.filter((p) => p.team === t).sort((a, b) => b.x - a.x)[0]; return b ? (EDGE - b.x).toFixed(1) + " m" : "—"; });
    return {
      info: (mine ? "↔ mover · ↕ apuntar · mantén LANZAR · " : "") + `🥌 MANO ${this.end}/${this.ends} · A LA ORILLA: ${this.g.tn[0]} ${best[0]} · ${this.g.tn[1]} ${best[1]}` + (this.cur ? ` · LANZA ${this.cur.name}${mine ? ` (${Math.ceil(this.timer)}s)` : ""}` : ""),
      clock: `MANO ${this.end}`, stage: "CURLING EN LA AZOTEA",
      btns: { act: mine ? "LANZAR" : null, pass: null, boost: null, turbo: null, magnet: null, chaos: null, extra: null }, hideStab: true,
    };
  }
  snap() { return [this.end, this.ends, ["aim", "slide", "between", "done"].indexOf(this.state), this.cur ? this.cur.idx : -1, Math.round(this.timer), ...this.queue.flatMap((p) => [p.idx, p.thrown ? 1 : 0, p.out ? 1 : 0, r2(p.fy || 0)])]; }
  apply(x) {
    if (!Array.isArray(x)) return;
    this.end = x[0]; this.ends = x[1]; this.state = ["aim", "slide", "between", "done"][x[2]] || "aim"; this.cur = this.g.players[x[3]] || null; this.timer = x[4];
    const q = [];
    for (let i = 5; i + 3 < x.length; i += 4) { const p = this.g.players[x[i]]; if (!p) continue; p.thrown = !!x[i + 1]; p.out = !!x[i + 2]; p.fy = x[i + 3]; p.falling = p.fy < -0.01; q.push(p); }
    this.queue = q;
  }
}
