// MINI GOLF DE OFICINA: 3 hoyos entre escritorios. Por turnos: apunta con el joystick,
// mantén el botón para la fuerza y suelta. El equipo con menos golpes en cada hoyo gana el punto.
import * as THREE from "three";
import { Mode, clamp, lerp, r2 } from "./base.js";

const FR = 2.6;        // frenado de la bola (m/s²)
const CUP = 0.34;
const HOLES = [
  { name: "El Pasillo", tee: [-14, 0], cup: [14, 0], par: 3,
    boxes: [[-6, -3.2, 2.6, 5.2], [1, 3.2, 2.6, 5.2], [8, -3.5, 2.6, 4.4]], round: [], via: [] },
  { name: "La Vuelta en U", tee: [-14, -6], cup: [-13, 6], par: 4,
    boxes: [[-4, 0, 24.5, 0.8]], round: [[11, -4, 0.9], [11, 4, 0.9]], via: [[12.5, 0]] },
  { name: "El Ventilador", tee: [-14, 0], cup: [14, 1.5], par: 3,
    boxes: [[-5, -6.5, 1.2, 5], [-5, 6.5, 1.2, 5]], round: [[7, -3, 1], [7, 3, 1], [10.5, 0, 0.8]], fan: [0, 0, 3.8], via: [] },
];

export class Golf extends Mode {
  constructor(g) { super(g); this.hideTags = true; this.hole = 0; this.turn = 0; this.state = "aim"; this.holeObjs = []; this.fanA = 0; this.balls = {}; this.timer = 25; this.holePts = [0, 0]; }
  build() {
    const S = this.g.scene;
    this.cupM = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.CircleGeometry(CUP, 24), new THREE.MeshBasicMaterial({ color: 0x0b0b0b }));
    hole.rotation.x = -Math.PI / 2; hole.position.y = -0.265; this.cupM.add(hole);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(CUP + 0.05, CUP + 0.05, 0.12, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa4ad, metalness: 0.6, side: THREE.DoubleSide }));
    can.position.y = -0.22; this.cupM.add(can);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0xeeeeee }));
    pole.position.y = 1.0; this.cupM.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshStandardMaterial({ color: 0xe63946, side: THREE.DoubleSide }));
    flag.position.set(0.4, 2.05, 0); this.cupM.add(flag); this.flag = flag;
    S.add(this.cupM);
    // guía de tiro: se dibuja por encima de todo (el muñeco no la tapa), con flecha y el punto donde se detendría
    const top = { transparent: true, depthWrite: false, depthTest: false };
    this.aimLine = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1), new THREE.MeshBasicMaterial({ color: 0xffd166, opacity: 0.9, ...top }));
    this.aimLine.rotation.x = -Math.PI / 2; this.aimLine.renderOrder = 30; S.add(this.aimLine);
    const tri = new THREE.Shape(); tri.moveTo(0, 0.45); tri.lineTo(-0.3, 0); tri.lineTo(0.3, 0); tri.closePath();
    this.aimHead = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshBasicMaterial({ color: 0xffd166, opacity: 0.95, ...top }));
    this.aimHead.renderOrder = 30; S.add(this.aimHead);
    this.aimStop = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.9, ...top }));
    this.aimStop.rotation.x = -Math.PI / 2; this.aimStop.renderOrder = 30; S.add(this.aimStop);
    this.loadHole(0);
  }
  loadHole(i) {
    const S = this.g.scene;
    for (const o of this.holeObjs) S.remove(o);
    this.holeObjs = [];
    const H = HOLES[i];
    for (const [x, z, w, d] of H.boxes) {
      const desk = this.box(w, 0.9, d, 0x8d6748, x, 0.17, z, null, { roughness: 0.6 });
      this.holeObjs.push(desk);
    }
    for (const [x, z, r] of H.round) { const c = this.cyl(r, r, 0.8, 0x2a9d8f, x, 0.12, z, null, { roughness: 0.5 }, 20); this.holeObjs.push(c); }
    if (H.fan) {
      const fan = new THREE.Group(); fan.position.set(H.fan[0], 0.05, H.fan[1]);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(H.fan[2] * 2, 0.5, 0.35), new THREE.MeshStandardMaterial({ color: 0xe76f51 }));
      blade.castShadow = true; fan.add(blade);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 16), new THREE.MeshStandardMaterial({ color: 0x264653 })); hub.position.y = 0.2; fan.add(hub);
      S.add(fan); this.holeObjs.push(fan); this.fan = fan;
    } else this.fan = null;
    this.cupM.position.set(H.cup[0], 0, H.cup[1]);
  }
  ballOf(p) {
    if (!this.balls[p.idx]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: p.team === 0 ? 0x58b4fa : 0xff6b6b, roughness: 0.35 }));
      m.castShadow = true; this.g.scene.add(m);
      this.balls[p.idx] = { x: 0, z: 0, vx: 0, vz: 0, in: false, strokes: 0, m };
    }
    return this.balls[p.idx];
  }
  order() { return this.g.players.filter((p) => p.active && !p.empty).sort((a, b) => a.slot - b.slot || a.team - b.team); }
  reset() {
    const H = HOLES[this.hole];
    for (const p of this.order()) { const b = this.ballOf(p); Object.assign(b, { x: H.tee[0], z: H.tee[1] + (p.idx % 3 - 1) * 0.5, vx: 0, vz: 0, in: false, strokes: 0 }); b.m.visible = true; }
    this.turn = 0; this.state = "aim"; this.timer = 25; this.cur = null; this.nextTurn(true);
    this.g.emit("st", { text: `⛳ HOYO ${this.hole + 1}: ${H.name.toUpperCase()} · PAR ${H.par}` });
  }
  nextTurn(first = false) {
    const O = this.order().filter((p) => { const b = this.ballOf(p); return !b.in && b.strokes < 7; });
    if (!O.length) { this.endHole(); return; }
    // juega el que tenga menos golpes (y luego en orden)
    O.sort((a, b) => this.ballOf(a).strokes - this.ballOf(b).strokes || this.order().indexOf(a) - this.order().indexOf(b));
    this.cur = O[0]; this.state = "aim"; this.timer = 25;
    const b = this.ballOf(this.cur), H = HOLES[this.hole];
    this.cur.heading = Math.atan2(H.cup[0] - b.x, H.cup[1] - b.z);
    if (!this.cur.human) { this.botWait = 1.2 + Math.random(); this.botPlan = null; }
    if (!first) this.g.emit("b", { text: `⛳ TURNO DE ${this.cur.name}`, d: 900, s: 1, c: this.cur.team });
  }
  endHole() {
    const g = this.g, tot = [0, 0];
    for (const p of this.order()) tot[p.team] += this.ballOf(p).strokes;
    const w = tot[0] < tot[1] ? 0 : tot[1] < tot[0] ? 1 : -1;
    if (w >= 0) { if (w === 0) g.blue++; else g.red++; }
    g.emit("b", { text: `⛳ FIN DEL HOYO ${this.hole + 1}\nGolpes: ${g.tn[0]} ${tot[0]} · ${g.tn[1]} ${tot[1]}` + (w >= 0 ? `\nPunto para ${g.tn[w]}` : "\nEmpate"), d: 2600, c: w >= 0 ? w : undefined });
    g.emit("s", { n: "goal" });
    this.state = "done";
    if (this.hole >= HOLES.length - 1) { this.endT = 3; return; }
    this.hole++;
    setTimeout(() => this.loadHole(this.hole), 1500);
    g.phase = "GOAL"; g.phaseTimer = 3; g.goldenEnd = false;
  }
  canCharge(p) { return !!(p && p === this.cur && this.state === "aim" && this.g.phase === "PLAYING"); }
  input(p, kind, pw = 0) {
    if (kind !== "act" || p !== this.cur || this.state !== "aim" || this.g.phase !== "PLAYING") return;
    this.shoot(p, clamp(pw || 0.15, 0.05, 1));
  }
  shoot(p, pw) {
    const b = this.ballOf(p), sp = 1.8 + pw * 15;
    b.vx = Math.sin(p.heading) * sp; b.vz = Math.cos(p.heading) * sp; b.strokes++;
    this.state = "roll"; this.g.emit("s", { n: "putt" }); p.kick = 0.25;
  }
  clock(dt) {
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) this.g.endMatch(); return true; }
    return this.g.phase === "PLAYING";
  }
  collide(b, dt) {
    const H = HOLES[this.hole];
    const R = 0.2;
    // bordes del campo
    if (Math.abs(b.x) > 16.4 - R) { b.x = Math.sign(b.x) * (16.4 - R); b.vx *= -0.75; }
    if (Math.abs(b.z) > 9.0 - R) { b.z = Math.sign(b.z) * (9.0 - R); b.vz *= -0.75; }
    for (const [x, z, w, d] of H.boxes) {
      const hx = w / 2 + R, hz = d / 2 + R, dx = b.x - x, dz = b.z - z;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const ox = hx - Math.abs(dx), oz = hz - Math.abs(dz);
        if (ox < oz) { b.x = x + Math.sign(dx) * hx; b.vx = Math.abs(b.vx) * Math.sign(dx) * 0.75; }
        else { b.z = z + Math.sign(dz) * hz; b.vz = Math.abs(b.vz) * Math.sign(dz) * 0.75; }
        this.g.emit("s", { n: "bounce" });
      }
    }
    for (const [x, z, r] of H.round) {
      const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz);
      if (d < r + R) { const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x = x + nx * (r + R); b.z = z + nz * (r + R); if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vz -= 1.8 * vn * nz; } this.g.emit("s", { n: "bounce" }); }
    }
    if (H.fan) {
      // aspa giratoria: segmento que pasa por el centro
      const [fx, fz, L] = H.fan, a = this.fanA, ux = Math.cos(a), uz = -Math.sin(a);
      const dx = b.x - fx, dz = b.z - fz, t = clamp(dx * ux + dz * uz, -L, L), px = fx + ux * t, pz = fz + uz * t;
      const ex = b.x - px, ez = b.z - pz, d = Math.hypot(ex, ez);
      if (d < 0.18 + R && d > 0) {
        const nx = ex / d, nz = ez / d;
        b.x = px + nx * (0.18 + R); b.z = pz + nz * (0.18 + R);
        const bladeV = 1.3 * t, vx = -uz * bladeV, vz = ux * bladeV;       // velocidad del aspa en ese punto
        const rel = (b.vx - vx) * nx + (b.vz - vz) * nz;
        if (rel < 0) { b.vx -= 1.7 * rel * nx; b.vz -= 1.7 * rel * nz; }
        this.g.emit("s", { n: "bounce" });
      }
    }
  }
  physics(dt) {
    const g = this.g;
    this.fanA += dt * 1.3;
    if (g.phase !== "PLAYING" || !this.cur) return;
    if (this.state === "wait") { this.after -= dt; if (this.after <= 0) this.nextTurn(); return; }
    const H = HOLES[this.hole];
    if (this.state === "aim") {
      this.timer -= dt;
      if (!this.cur.human) this.botAim(dt);
      else if (this.timer <= 0) this.shoot(this.cur, 0.35);
      return;
    }
    if (this.state !== "roll") return;
    const b = this.ballOf(this.cur);
    for (let k = 0; k < 4; k++) {
      const h = dt / 4;
      b.x += b.vx * h; b.z += b.vz * h;
      this.collide(b, h);
      const sp = Math.hypot(b.vx, b.vz);
      const ns = Math.max(0, sp - FR * h);
      if (sp > 0) { b.vx *= ns / sp; b.vz *= ns / sp; }
      const dc = Math.hypot(b.x - H.cup[0], b.z - H.cup[1]);
      if (dc < CUP) {
        if (sp < 6.5) {
          b.in = true; b.m.visible = false; this.cur.st.goals++; this.cur.goals++;
          const diff = b.strokes - H.par;
          const name = b.strokes === 1 ? "¡HOYO EN UNO!" : diff <= -2 ? "¡ÁGUILA!" : diff === -1 ? "¡BIRDIE!" : diff === 0 ? "PAR" : diff === 1 ? "BOGEY" : `+${diff}`;
          g.emit("b", { text: `⛳ ${name} · ${this.cur.name}`, d: 1400, c: this.cur.team }); g.emit("s", { n: "cup" });
          if (b.strokes <= H.par - 1) g.emit("g", { team: this.cur.team, x: H.cup[0], z: H.cup[1], fx: this.cur.fx });
          this.after = 1.3; this.state = "wait"; return;
        }
        // muy rápida: se sale del hoyo
        b.vx += (b.x - H.cup[0]) * 3; b.vz += (b.z - H.cup[1]) * 3;
      }
    }
    if (Math.hypot(b.vx, b.vz) < 0.05) { b.vx = b.vz = 0; this.after = 0.6; this.state = "wait"; if (b.strokes >= 7) g.emit("b", { text: `${this.cur.name}: máximo de golpes`, d: 900, s: 1 }); }
  }
  botAim(dt) {
    const p = this.cur, b = this.ballOf(p), H = HOLES[this.hole], sk = this.skill();
    if (!this.botPlan) {
      let tx = H.cup[0], tz = H.cup[1];
      // si hay algo en medio, apunta a un punto de paso
      const blocked = (x0, z0, x1, z1) => {
        for (let t = 0.05; t < 0.95; t += 0.05) {
          const x = lerp(x0, x1, t), z = lerp(z0, z1, t);
          if (H.boxes.some(([bx, bz, w, d]) => Math.abs(x - bx) < w / 2 + 0.3 && Math.abs(z - bz) < d / 2 + 0.3)) return true;
          if (H.round.some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r + 0.3)) return true;
        }
        return false;
      };
      if (blocked(b.x, b.z, tx, tz)) {
        const via = (H.via || []).find((v) => !blocked(b.x, b.z, v[0], v[1]));
        if (via) { tx = via[0]; tz = via[1]; }
        else {
          // probar ángulos a los lados
          let best = null;
          for (let a = 0.2; a < 1.4 && !best; a += 0.15) for (const s of [1, -1]) {
            const base = Math.atan2(tx - b.x, tz - b.z) + a * s, L = 8;
            const x = b.x + Math.sin(base) * L, z = b.z + Math.cos(base) * L;
            if (!blocked(b.x, b.z, x, z)) { best = [x, z]; break; }
          }
          if (best) { tx = best[0]; tz = best[1]; }
        }
      }
      const d = Math.hypot(tx - b.x, tz - b.z), toCup = tx === H.cup[0] && tz === H.cup[1];
      const need = Math.sqrt(2 * FR * (d + (toCup ? 0.35 : 0)));
      const pw = clamp((need - 1.8) / 15 * (1 + (Math.random() - 0.5) * 0.22 / sk), 0.05, 1);
      this.botPlan = { ang: Math.atan2(tx - b.x, tz - b.z) + (Math.random() - 0.5) * 0.12 / sk, pw };
    }
    p.heading += clamp(this.botPlan.ang - p.heading, -dt * 2, dt * 2);
    this.botWait -= dt;
    if (this.botWait <= 0 && Math.abs(this.botPlan.ang - p.heading) < 0.02) this.shoot(p, this.botPlan.pw);
  }
  move(p, ax, az, dt) {
    const g = this.g;
    if (p === this.cur && this.state === "aim" && p.human) p.heading -= ax * dt * 1.7;    // apuntar
    // el que juega va detrás de su bola; los demás miran desde un lado
    const b = this.ballOf(p);
    const O = this.order();
    // el que juega se pone al lado de la bola (no delante de la cámara)
    if (p === this.cur && this.state !== "roll") { const sx = Math.sin(p.heading), sz = Math.cos(p.heading); p.x = lerp(p.x, b.x - sz * 1.3 - sx * 0.3, Math.min(1, dt * 8)); p.z = lerp(p.z, b.z + sx * 1.3 - sz * 0.3, Math.min(1, dt * 8)); }
    else if (p !== this.cur) { const k = O.indexOf(p); p.x = lerp(p.x, -13 + k * 4.2, Math.min(1, dt * 3)); p.z = lerp(p.z, p.team === 0 ? -8.4 : 8.4, Math.min(1, dt * 3)); }
    p.cx = p.x; p.cz = p.z; p.vx = p.vz = 0;
    return true;
  }
  draw(dt) {
    for (const k in this.balls) { const b = this.balls[k]; b.m.position.set(b.x, -0.08, b.z); }
    if (this.fan) this.fan.rotation.y = this.fanA;
    this.flag.rotation.y = Math.sin(this.g.time * 3) * 0.3;
    // línea de tiro (solo para quien juega en este teléfono)
    const p = this.cur, show = p && p.isLocal && this.state === "aim";
    this.aimLine.visible = this.aimHead.visible = this.aimStop.visible = !!show;
    if (show) {
      const b = this.ballOf(p), sx = Math.sin(p.heading), sz = Math.cos(p.heading);
      const ch = this.g.charge ? clamp((this.g.time - this.g.charge.t0 - 0.1) / 0.85, 0, 1) : 0;
      const sp = 1.8 + Math.max(ch, 0.05) * 15, stop = (sp * sp) / (2 * FR);      // hasta dónde llegaría en línea recta
      const L = Math.min(stop, 9);
      this.aimLine.scale.y = L;
      this.aimLine.position.set(b.x + sx * L / 2, 0.02, b.z + sz * L / 2);
      this.aimLine.rotation.z = p.heading;
      this.aimHead.position.set(b.x + sx * L, 0.03, b.z + sz * L);
      this.aimHead.rotation.set(-Math.PI / 2, 0, p.heading + Math.PI);
      this.aimStop.visible = ch > 0;
      this.aimStop.position.set(clamp(b.x + sx * stop, -16.3, 16.3), 0.02, clamp(b.z + sz * stop, -8.9, 8.9));
    }
  }
  camera(dt) {
    const p = this.cur; if (!p) return false;
    const b = this.ballOf(p);
    if (this.state === "roll" || this.state === "wait") this.camTo(b.x - Math.sin(p.heading) * 6, 6.5, b.z - Math.cos(p.heading) * 6 + 2, b.x, 0, b.z, dt, 2.5);
    else this.camTo(b.x - Math.sin(p.heading) * 5.5, 7.5, b.z - Math.cos(p.heading) * 5.5, b.x + Math.sin(p.heading) * 5, 0, b.z + Math.cos(p.heading) * 5, dt, 3);
    return true;
  }
  hud() {
    const H = HOLES[this.hole], tot = [0, 0];
    for (const p of this.order()) tot[p.team] += this.ballOf(p).strokes;
    const L = this.g.local, mine = L && L === this.cur && this.state === "aim";
    return {
      info: `⛳ HOYO ${this.hole + 1}/${HOLES.length} · PAR ${H.par} · GOLPES ${this.g.tn[0]} ${tot[0]} · ${this.g.tn[1]} ${tot[1]}` + (this.cur ? ` · TURNO: ${this.cur.name}${mine ? ` (${Math.ceil(this.timer)}s)` : ""}` : ""),
      clock: `HOYO ${this.hole + 1}`, stage: H.name.toUpperCase(),
      btns: { act: mine ? "TIRAR" : null, pass: null, boost: null, turbo: null, magnet: null, chaos: null, extra: null }, hideStab: true,
    };
  }
  snap() {
    return [this.hole, this.cur ? this.cur.idx : -1, ["aim", "roll", "wait", "done"].indexOf(this.state), r2(this.fanA), Math.round(this.timer),
      ...this.order().flatMap((p) => { const b = this.ballOf(p); return [p.idx, r2(b.x), r2(b.z), b.in ? 1 : 0, b.strokes]; })];
  }
  apply(x) {
    if (!Array.isArray(x)) return;
    if (x[0] !== this.hole) { this.hole = x[0]; this.loadHole(this.hole); }
    this.cur = this.g.players[x[1]] || null; this.state = ["aim", "roll", "wait", "done"][x[2]] || "aim"; this.fanA = x[3]; this.timer = x[4];
    for (let i = 5; i + 4 < x.length; i += 5) { const p = this.g.players[x[i]]; if (!p) continue; const b = this.ballOf(p); b.x = x[i + 1]; b.z = x[i + 2]; b.in = !!x[i + 3]; b.strokes = x[i + 4]; b.m.visible = !b.in; }
  }
}
