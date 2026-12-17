// BOXEO DE OFICINA: 1 vs 1 de pie con reglas de boxeo.
// Rounds con campana, puntuación de jueces (10-9), caídas con cuenta del réferi hasta 10,
// tres caídas en un round = nocaut técnico, golpes (jab, recto, gancho, upper), guardia,
// golpes a la cabeza y al cuerpo, contragolpes, energía y dos poderes:
//   SEGUNDO AIRE (recupera energía y algo de vida) y GOLPE DEMOLEDOR (el próximo golpe pega el doble y rompe la guardia).
import * as THREE from "three";
import { Mode, clamp, lerp, angDiff, Burst } from "./base.js";
import { Stander } from "./standing.js";
import { assets } from "../assets.js";

const RING = 4.15;            // medio lado útil del ring
const PUNCH = {
  jab:    { anim: "jab",    dur: 0.42, hit: 0.15, dmg: 5,  range: 1.85, stam: 5,  part: "head", blockK: 0.12, name: "JAB" },
  recto:  { anim: "recto",  dur: 0.58, hit: 0.24, dmg: 10, range: 1.9,  stam: 9,  part: "head", blockK: 0.15, name: "RECTO" },
  gancho: { anim: "gancho", dur: 0.68, hit: 0.3,  dmg: 13, range: 1.45, stam: 12, part: "head", blockK: 0.5,  name: "GANCHO" },
  upper:  { anim: "upper",  dur: 0.72, hit: 0.31, dmg: 15, range: 1.25, stam: 14, part: "body", blockK: 0.6,  name: "UPPER" },
};
const KINDS = { act: "jab", pass: "recto", turbo: "gancho", magnet: "upper" };

export class Boxeo extends Mode {
  constructor(g) {
    super(g); this.hideBars = false; 
    this.perTeam = 1; this.noCollide = true; this.camRelative = true; this.holdBoost = true; this.standing = true; this.hideFloor = false;
    const m = g.minutes || 3;
    this.roundLen = m <= 2 ? 45 : m >= 5 ? 90 : 60;
    this.rounds = 3;
    this.round = 1; this.roundT = this.roundLen; this.rest = 0; this.cards = [0, 0];
    this.count = null; // cuenta del réferi
    this.fx = new Burst(g.scene, 120, 0.12);
    this.over = false;
    this.clips = assets.packData.boxeo || {};
  }
  build() {
    const g = this.g, S = g.scene;
    // ring: lona, esquineros, cuerdas y faldón
    const lona = this.box(10.4, 0.5, 10.4, 0x1f4e8c, 0, -0.52, 0, S, { roughness: 0.9 });
    lona.position.y = -0.28 - 0.25 + 0.012;
    const ap = this.box(11.4, 0.45, 11.4, 0x172033, 0, -0.52, 0, S);
    ap.position.y = -0.28 - 0.25;
    const logo = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshStandardMaterial({ color: 0xffd166, transparent: true, opacity: 0.18 }));
    logo.rotation.x = -Math.PI / 2; logo.position.y = -0.255; S.add(logo);
    const cornerCol = [0x2f78c6, 0xffffff, 0xc83a3a, 0xffffff];
    const posts = [[-5, -5], [5, -5], [5, 5], [-5, 5]];
    posts.forEach(([x, z], i) => {
      this.cyl(0.12, 0.12, 1.9, 0x9aa4ad, x, 0.68, z, S, { metalness: 0.7, roughness: 0.3 });
      this.box(0.32, 1.2, 0.32, cornerCol[i === 0 ? 0 : i === 2 ? 2 : 1], x, 0.8, z, S, { roughness: 0.5 });
    });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });
    for (const y of [0.45, 0.95, 1.45]) {
      for (let i = 0; i < 4; i++) {
        const [x0, z0] = posts[i], [x1, z1] = posts[(i + 1) % 4];
        const len = Math.hypot(x1 - x0, z1 - z0);
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 6), ropeMat);
        r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
        r.lookAt(x1, y, z1); r.rotateX(Math.PI / 2);
        S.add(r);
      }
    }
    // banquitos en las esquinas y luces de arena
    for (const [x, z] of [[-5.6, -5.6], [5.6, 5.6]]) this.cyl(0.35, 0.35, 0.5, 0x3a2a1a, x, -0.03, z, S);
    this.fx.pts.renderOrder = 5;
  }
  reset() {
    const g = this.g;
    for (const p of g.players) {
      p.out = false;
      if (!p.active) continue;
      if (!p.bx) p.bx = { hp: 100, max: 100, stam: 100, block: false, act: null, stun: 0, state: "fight", downs: 0, downsTot: 0, landed: [0, 0], dmgRound: 0, power: 0, cdAir: 0, cdDem: 0, rec: 0, blocks: 0 };
      const b = p.bx;
      Object.assign(b, { act: null, stun: 0, block: false, state: "fight", downs: 0, dmgRound: 0, landed: [0, 0] });
      b.hp = Math.min(b.max, b.hp + 25); b.stam = 100;
      const sx = p.team === 0 ? -1 : 1;
      p.x = p.cx = sx * 2.6; p.z = p.cz = 0; p.vx = p.vz = 0;
      p.heading = p.team === 0 ? Math.PI / 2 : -Math.PI / 2;
      if (!p.anim && p.v.custom) p.anim = new Stander(p, this.clips, p.idx % 2 === 0 ? 1 : 2);
      if (p.anim) p.anim.stopShot(0.1);
    }
    this.count = null;
    this.roundT = this.roundLen;
    g.emit("st", { text: `🥊 ROUND ${this.round} DE ${this.rounds}` });
    g.emit("b", { text: `🥊 ROUND ${this.round}`, d: 1400 });
    g.emit("s", { n: "bell" });
  }
  fighters() { return this.g.players.filter((p) => p.active && !p.empty && p.bx); }
  foe(p) { return this.fighters().find((q) => q.team !== p.team); }
  // ---------------------------------------------------------------- golpes
  input(p, kind) {
    const g = this.g, b = p.bx;
    if (!b || this.over) return;
    if (b.state === "down") { // levantarse: aporrear el botón
      if (p.human) b.rec = Math.min(100, b.rec + 12 / Math.sqrt(Math.max(1, b.downsTot)));
      return;
    }
    if (g.phase !== "PLAYING" || b.state !== "fight" || this.count) return;
    if (kind === "boost") { b.block = !b.block; if (b.block) b.act = null; return; }
    if (kind === "chaos") { // segundo aire
      if (b.cdAir > 0) return;
      b.cdAir = 45; b.stam = 100; b.hp = Math.min(b.max, b.hp + 15);
      g.emit("b", { text: `💨 ¡SEGUNDO AIRE! · ${p.name}`, d: 1100, s: 1, c: p.team }); g.emit("s", { n: "magnet" });
      this.fx.emit(p.x, 2.2, p.z, 16, 3, 0x9be7ff);
      return;
    }
    if (kind === "extra") { // golpe demoledor
      if (b.cdDem > 0) return;
      b.cdDem = 40; b.power = 6;
      g.emit("b", { text: `💥 ¡GOLPAZO LISTO! · ${p.name}`, d: 1100, s: 1, c: p.team }); g.emit("s", { n: "chaos" });
      return;
    }
    const type = KINDS[kind]; if (!type) return;
    if (b.act || b.stun > 0) return;
    const P = this.timing(p, type);
    if (b.stam < P.stam * 0.5) { if (p.isLocal) g.hud.mini("😮‍💨 SIN ENERGÍA", 600); return; }
    b.block = false;
    b.stam = Math.max(0, b.stam - P.stam);
    b.act = { type, t: 0, done: false, P };
    if (p.anim) p.anim.play(P.anim, { speed: P.speed, fade: 0.06 });
    g.emit("s", { n: "swoosh" });
  }
  // duración real del golpe: la de su animación a 1.35x (con límites para que no sea lento)
  timing(p, type) {
    const P = PUNCH[type];
    const clip = p.anim && p.anim.pick(P.anim);
    if (!clip) return P;
    const speed = clamp(clip.duration / (P.dur * 1.15), 1.0, 2.2);
    const dur = clip.duration / speed;
    return { ...P, dur, hit: dur * (P.hit / P.dur), speed };
  }
  land(p, f, P) {
    const g = this.g, b = p.bx, fb = f.bx;
    if (fb.state !== "fight") return;
    const d = Math.hypot(f.x - p.x, f.z - p.z);
    const ang = Math.abs(angDiff(Math.atan2(f.x - p.x, f.z - p.z), p.heading));
    if (d > P.range || ang > 0.65) return; // al aire
    let dmg = P.dmg * (0.55 + 0.45 * b.stam / 100) * (0.9 + Math.random() * 0.2);
    let counter = false, power = false, blocked = false;
    if (fb.act && !fb.act.done && fb.act.t < (fb.act.P || PUNCH[fb.act.type]).hit) { dmg *= 1.3; counter = true; }
    if (b.power > 0) { dmg *= 1.8; power = true; b.power = 0; }
    const facing = Math.abs(angDiff(Math.atan2(p.x - f.x, p.z - f.z), f.heading)) < 0.9;
    if (fb.block && facing) {
      const k = power ? Math.max(P.blockK, 0.6) : P.blockK;
      fb.stam = Math.max(0, fb.stam - dmg * 0.6);
      dmg *= k; blocked = true;
      if (fb.stam <= 0) { fb.block = false; g.emit("b", { text: `🛡️ ¡ROMPIÓ LA GUARDIA DE ${f.name}!`, d: 900, s: 1 }); }
    }
    fb.hp = Math.max(0, fb.hp - dmg);
    b.landed[blocked ? 1 : 0] += 1;
    b.dmgRound += dmg; p.st.goals += blocked ? 0 : 1;
    // empujón y reacción
    const dx = (f.x - p.x) / (d || 1), dz = (f.z - p.z) / (d || 1);
    const kb = blocked ? 1.2 : 2.4 + dmg * 0.12;
    f.vx += dx * kb; f.vz += dz * kb;
    if (blocked) { g.emit("s", { n: "block" }); if (f.anim) f.anim.play("blockleft", { speed: 1.6 }); }
    else {
      g.emit("s", { n: "punch" });
      this.fx.emit(f.x - dx * 0.2, P.part === "head" ? 2.6 : 1.7, f.z - dz * 0.2, power ? 26 : 10, power ? 5 : 3, power ? 0xffd166 : 0xffffff);
      fb.stun = power ? 0.7 : dmg >= 9 ? 0.42 : 0.22;
      if (dmg >= 8 && fb.act) fb.act = null;
      if (f.anim) f.anim.play(P.part === "body" || (P.anim === "gancho" && Math.random() < 0.3) ? "hit_to_body" : "head_hit", { speed: 1.25 });
      if (counter) g.emit("b", { text: "⚡ ¡CONTRAGOLPE!", d: 700, s: 1, c: p.team });
      if (power || dmg > 15) g.shake = Math.max(g.shake || 0, 0.35);
      if (dmg >= 9) g.hitStop = power ? 0.12 : 0.06;
      if (f.isLocal) g.hud.hitShake();
    }
    if (fb.hp <= 0) this.knockdown(f, p);
  }
  knockdown(f, by) {
    const g = this.g, fb = f.bx;
    fb.state = "down"; fb.act = null; fb.block = false; fb.downs++; fb.downsTot++; fb.rec = 0;
    by.st.knocks++;
    if (f.anim) f.anim.play("caida", { hold: true });
    g.emit("s", { n: "crash" });
    g.shake = 0.5;
    // tres caídas en un round: nocaut técnico
    if (fb.downs >= 3) { this.finishKO(by, f, "¡NOCAUT TÉCNICO!\n3 caídas en el round"); return; }
    g.emit("b", { text: `⬇️ ¡${f.name} A LA LONA!`, d: 1300 });
    g.narrate("knock", { name: f.name }, 2);
    // ¿se va a levantar? (bots y quien no aporrea el botón)
    const k = fb.downsTot, chance = clamp(0.95 - (k - 1) * 0.25 - (fb.max < 50 ? 0.25 : 0), 0.1, 0.95) * (f.human ? 1 : this.skill());
    this.count = { who: f, by, n: 0, t: 0, getUpAt: f.human ? 99 : Math.random() < chance ? 3 + Math.floor(Math.random() * 5) : 99 };
  }
  getUp(f) {
    const g = this.g, fb = f.bx;
    fb.state = "getup"; fb.max = Math.max(30, fb.max * 0.8); fb.hp = fb.max * 0.55; fb.stam = Math.max(fb.stam, 60);
    const t = f.anim ? f.anim.play("levantarse") : 1.5;
    this.getupT = Math.max(1.2, t || 1.5);
    g.emit("b", { text: `⬆️ ¡${f.name} SE LEVANTA!`, d: 1000, s: 1 });
    this.count = null;
  }
  finishKO(w, l, text) {
    const g = this.g;
    this.over = true; this.count = null;
    l.bx.state = "ko"; w.bx.state = "win";
    if (l.anim) l.anim.play("knocked", { hold: true });
    this.finale = { w, l, t: 0, ko: true };
    // el ganador queda arriba en las tarjetas
    const wt = w.team;
    if (wt === 0) g.blue = Math.max(g.blue, g.red) + 10; else g.red = Math.max(g.red, g.blue) + 10;
    g.emit("b", { text: `🥊 ${text}\nGANA ${w.name}`, d: 2600, c: wt });
    g.emit("s", { n: "bell" });
    g.narrate("end", { team: g.tn[wt], b: g.blue, r: g.red }, 2);
    this.endT = 8.5;
  }
  endRound() {
    const g = this.g, [a, c] = [this.fighters().find((p) => p.team === 0), this.fighters().find((p) => p.team === 1)];
    if (!a || !c) return;
    // tarjeta de los jueces: 10-9 para quien hizo más daño (las caídas restan un punto)
    let sa = 10, sc = 10;
    const da = a.bx.dmgRound, dc = c.bx.dmgRound;
    if (Math.abs(da - dc) > 4) { if (da > dc) sc = 9; else sa = 9; }
    sa -= c.bx.downs ? 0 : 0; sa -= a.bx.downs; sc -= c.bx.downs;
    this.cards[0] += sa; this.cards[1] += sc;
    g.blue = this.cards[0]; g.red = this.cards[1];
    g.emit("s", { n: "bell" });
    if (this.round >= this.rounds) {
      this.over = true;
      const w = g.blue > g.red ? a : g.red > g.blue ? c : null;
      g.emit("b", { text: w ? `📋 DECISIÓN DE LOS JUECES\n${g.blue} - ${g.red} · GANA ${w.name}` : `📋 DECISIÓN: EMPATE ${g.blue} - ${g.red}`, d: 3000 });
      if (w) { const l = w === a ? c : a; w.bx.state = "win"; l.bx.state = "lose"; this.finale = { w, l, t: 1.2, ko: false }; }
      this.endT = w ? 7.5 : 4;
      return;
    }
    g.emit("b", { text: `🔔 FIN DEL ROUND ${this.round}\nJueces: ${sa}-${sc} · Total ${g.blue}-${g.red}`, d: 2600 });
    this.round++;
    this.rest = 4;
  }
  // ---------------------------------------------------------------- simulación
  clock(dt) {
    const g = this.g;
    if (g.phase === "COUNT") return false; // la cuenta inicial la maneja el motor
    if (this.endT > 0) {
      this.endT -= dt;
      const F = this.finale;
      if (F) {
        F.t += dt;
        // a los 1.5 s el ganador celebra; el que perdió (tras quedar en la lona si fue nocaut) hace la de derrota
        if (F.t >= 1.5 && !F.win) { F.win = true; if (F.w.anim) F.w.anim.loop("victory"); if (!F.ko && F.l.anim) F.l.anim.play("defeat", { hold: true }); }
        if (F.ko && F.t >= 3.6 && !F.lose) { F.lose = true; F.l.bx.state = "lose"; if (F.l.anim) F.l.anim.play("defeat", { hold: true }); }
      }
      if (this.endT <= 0) g.endMatch();
      return true;
    }
    if (this.over) return true;
    if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) { g.resetPositions(); } return true; }
    if (g.phase !== "PLAYING") return true;
    if (this.count) {
      const C = this.count, f = C.who, fb = f.bx;
      C.t += dt;
      if (f.human) {
        fb.rec = Math.max(0, fb.rec - 6 * dt);
        // con la barra llena se levanta en ese momento (antes del 10)
        if (fb.rec >= 100 && C.n >= 1 && C.n < 10) { this.getUp(f); return true; }
      }
      if (C.t >= 0.85) {
        C.t = 0; C.n++;
        g.emit("b", { text: `${C.n}`, d: 700 }); g.emit("s", { n: "click" });
        if (C.n >= C.getUpAt && C.n < 10) this.getUp(f);
        else if (C.n >= 10) this.finishKO(C.by, f, "¡NOCAUT!");
      }
      return true;
    }
    this.roundT -= dt;
    if (this.roundT <= 10.5 && !this.said10) { this.said10 = true; g.emit("s", { n: "click" }); }
    if (this.roundT <= 0) { this.said10 = false; this.endRound(); }
    return true;
  }
  physics(dt) {
    const g = this.g, F = this.fighters();
    this.fx.update(dt);
    for (const p of F) {
      const b = p.bx;
      b.cdAir = Math.max(0, b.cdAir - dt); b.cdDem = Math.max(0, b.cdDem - dt); b.power = Math.max(0, b.power - dt);
      b.stun = Math.max(0, b.stun - dt);
      if (!b.act) b.stam = Math.min(100, b.stam + (b.block ? 5 : 11) * dt);
      if (b.state === "getup") { this.getupT -= dt; if (this.getupT <= 0) b.state = "fight"; }
      if (b.act) {
        const P = b.act.P || PUNCH[b.act.type];
        b.act.t += dt;
        if (!b.act.done && b.act.t >= P.hit) { b.act.done = true; const f = this.foe(p); if (f) this.land(p, f, P); }
        if (b.act.t >= P.dur) b.act = null;
      }
      p.stab = (b.hp / 100) * 100;
    }
    // no atravesarse
    if (F.length === 2) {
      const [a, c] = F;
      const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 1.05) { const k = (1.05 - d) / 2; a.x -= dx / d * k; a.z -= dz / d * k; c.x += dx / d * k; c.z += dz / d * k; }
    }
  }
  move(p, ax, az, dt) {
    const b = p.bx; if (!b) return true;
    const f = this.foe(p);
    let speed = 3.7 * (b.block ? 0.55 : 1) * (b.act ? 0.45 : 1);
    if (b.state !== "fight" || b.stun > 0 || this.g.phase !== "PLAYING" || this.over || this.rest > 0) { ax = 0; az = 0; }
    // en la cuenta: el que tumbó se va a la esquina neutral
    if (this.count && this.count.by === p) { const c = p.team === 0 ? [-3.6, -3.6] : [3.6, 3.6]; ({ ax, az } = this.seek(p, c[0], c[1])); speed = 2.5; }
    p.vx = lerp(p.vx, ax * speed, Math.min(1, dt * 10)); p.vz = lerp(p.vz, az * speed, Math.min(1, dt * 10));
    p.x = clamp(p.x + p.vx * dt, -RING, RING); p.z = clamp(p.z + p.vz * dt, -RING, RING);
    p.cx = p.x; p.cz = p.z;
    if (f && b.state === "fight") this.faceTo(p, f.x, f.z, dt, 12);
    return true;
  }
  bot(p, dt) {
    const b = p.bx, f = this.foe(p);
    if (!b || !f || b.state !== "fight") return { ax: 0, az: 0 };
    const fb = f.bx, sk = this.skill();
    const d = Math.hypot(f.x - p.x, f.z - p.z);
    this.thinkT = this.thinkT || {};
    // poderes
    if (b.cdAir <= 0 && (b.stam < 22 || b.hp < 28)) this.input(p, "chaos");
    if (b.cdDem <= 0 && fb.hp < 55 && Math.random() < 0.01) this.input(p, "extra");
    // bloquear cuando el rival prepara un golpe
    const threat = fb.act && !fb.act.done && d < 2.2;
    // los bots también responden más rápido según la dificultad
    if (threat && !b.act && !b.block && Math.random() < 0.08 * sk) this.input(p, "boost");
    if (b.block && (!threat || Math.random() < 0.02)) this.input(p, "boost");
    // golpear
    if (!b.act && !b.block && fb.state === "fight" && b.stun <= 0) {
      const opts = [];
      if (d < 1.85) opts.push("act", "act", "pass");
      if (d < 1.45) opts.push("turbo");
      if (d < 1.25) opts.push("magnet");
      if (opts.length && Math.random() < 0.06 * sk && b.stam > 18) this.input(p, opts[Math.floor(Math.random() * opts.length)]);
    }
    // moverse: distancia de pelea, retroceder si está cansado, rodear un poco
    const want = b.stam < 25 || b.hp < 25 ? 2.6 : 1.55;
    const ux = (f.x - p.x) / (d || 1), uz = (f.z - p.z) / (d || 1);
    const circle = Math.sin(this.g.time * 0.7 + p.idx) * 0.5;
    const k = clamp((d - want) * 1.4, -1, 1);
    return { ax: ux * k - uz * circle, az: uz * k + ux * circle };
  }
  // ---------------------------------------------------------------- dibujo
  drawPlayer(p, dt) {
    const v = p.v;
    v.chair.visible = false;
    v.root.position.set(p.x, 0, p.z);
    v.root.rotation.y = p.heading;
    v.person.position.set(0, 0, 0);
    v.person.rotation.set(0, 0, 0);
    v.ring.visible = false;
    if (p.anim) {
      const c = Math.cos(p.heading), s = Math.sin(p.heading);
      const lz = p.vx * s + p.vz * c, lx = p.vx * c - p.vz * s;
      p.anim.update(dt, lx, lz);
    }
    return true;
  }
  draw(dt) { if (!this.sim) this.fx.update(dt); }
  camera(dt) {
    const F = this.fighters();
    if (F.length < 2) return false;
    if (this.finale && this.finale.t > 1.2) {
      const { w, l } = this.finale, mx = (w.x + l.x) / 2, mz = (w.z + l.z) / 2, a = this.g.time * 0.25;
      this.camTo(mx + Math.sin(a) * 6.5, 3.2, mz + Math.cos(a) * 6.5, mx, 1.5, mz, dt, 2);
      return true;
    }
    const mx = (F[0].x + F[1].x) / 2, mz = (F[0].z + F[1].z) / 2;
    let ax = F[1].x - F[0].x, az = F[1].z - F[0].z; const sep = Math.hypot(ax, az) || 1; ax /= sep; az /= sep;
    // cámara de transmisión: siempre de lado a la pelea (sin cambiar de lado de golpe)
    let nx = -az, nz = ax;
    if (!this.camN) this.camN = { x: nz > 0 ? nx : -nx, z: Math.abs(nz) > 0.01 ? Math.abs(nz) : 1 };
    if (nx * this.camN.x + nz * this.camN.z < 0) { nx = -nx; nz = -nz; }
    const k = Math.min(1, dt * 1.2);
    this.camN.x += (nx - this.camN.x) * k; this.camN.z += (nz - this.camN.z) * k;
    const l = Math.hypot(this.camN.x, this.camN.z) || 1; this.camN.x /= l; this.camN.z /= l;
    const dist = 7 + sep * 0.8;
    this.camTo(mx + this.camN.x * dist, 3.9 + sep * 0.15, mz + this.camN.z * dist, mx, 1.6, mz, dt, 3);
    return true;
  }
  hud() {
    const L = this.g.local, b = L && L.bx, f = L ? this.foe(L) : null;
    const sec = Math.max(0, this.roundT);
    const clock = `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
    let info = `🥊 ROUND ${this.round}/${this.rounds}`;
    if (b) info += ` · ⚡ ENERGÍA ${Math.round(b.stam)}%` + (b.power > 0 ? " · 💥 LISTO" : "") + (f && f.bx ? ` · RIVAL ❤ ${Math.round(f.bx.hp)}` : "");
    if (b && b.state === "down" && this.count && this.count.who === L) info = `⬇️ ¡TOCA JAB RÁPIDO PARA LEVANTARTE! ${Math.round(b.rec)}%`;
    return {
      info, clock, stage: `ROUND ${this.round} DE ${this.rounds}`, stabLabel: "VIDA",
      stab: b ? b.hp : 100, ghost: b ? b.hp : 100,
      btns: { act: "JAB", pass: "RECTO", boost: b && b.block ? "🛡️ GUARDIA" : "GUARDIA", turbo: ["🪝", "GANCHO"], magnet: ["⬆️", "UPPER"], chaos: ["💨", "2º AIRE"], extra: ["💥", "GOLPAZO"] },
      cd: b ? { turbo: 0, magnet: 0, chaos: b.cdAir, extra: b.cdDem } : null,
      boostOn: !!(b && b.block),
    };
  }
  snap() {
    const F = this.fighters();
    return [this.round, Math.round(this.roundT * 10), this.count ? this.count.n : -1, this.over ? 1 : 0,
      ...F.flatMap((p) => [p.idx, Math.round(p.bx.hp), Math.round(p.bx.stam), p.bx.block ? 1 : 0, p.bx.act ? Object.keys(PUNCH).indexOf(p.bx.act.type) : -1, ["fight", "down", "getup", "ko", "win", "lose"].indexOf(p.bx.state), Math.round(p.bx.cdAir), Math.round(p.bx.cdDem), p.bx.power > 0 ? 1 : 0])];
  }
  apply(x) {
    if (!Array.isArray(x)) return;
    this.round = x[0]; this.roundT = x[1] / 10; this.over = !!x[3];
    for (let i = 4; i + 8 < x.length + 1; i += 9) {
      const p = this.g.players[x[i]]; if (!p) continue;
      if (!p.bx) p.bx = { hp: 100, max: 100, stam: 100, block: false, act: null, stun: 0, state: "fight", downs: 0, downsTot: 0, landed: [0, 0], dmgRound: 0, power: 0, cdAir: 0, cdDem: 0, rec: 0 };
      if (!p.anim && p.v.custom) p.anim = new Stander(p, this.clips, p.idx % 2 === 0 ? 1 : 2);
      const b = p.bx, st = ["fight", "down", "getup", "ko", "win", "lose"][x[i + 5]] || "fight";
      const actType = x[i + 4] >= 0 ? Object.keys(PUNCH)[x[i + 4]] : null;
      // disparar animaciones en el cliente cuando cambia el estado
      if (p.anim) {
        if (actType && (!b.act || b.act.type !== actType)) p.anim.play(PUNCH[actType].anim, { speed: 1.1 });
        if (x[i + 1] < b.hp - 1 && !x[i + 3] && st === "fight") p.anim.play("head_hit", { speed: 1.25 });
        if (st !== b.state) {
          if (st === "down") p.anim.play("caida", { hold: true });
          else if (st === "getup") p.anim.play("levantarse");
          else if (st === "ko") p.anim.play("knocked", { hold: true });
          else if (st === "win") p.anim.loop("victory");
          else if (st === "lose") p.anim.play("defeat", { hold: true });
          else if (st === "fight" && b.state !== "getup") p.anim.stopShot();
        }
      }
      b.hp = x[i + 1]; b.stam = x[i + 2]; b.block = !!x[i + 3]; b.act = actType ? { type: actType, t: 0, done: true } : null; b.state = st;
      b.cdAir = x[i + 6]; b.cdDem = x[i + 7]; b.power = x[i + 8] ? 1 : 0;
      p.stab = b.hp;
    }
  }
  dispose() { for (const p of this.g.players) if (p.anim) p.anim.dispose(); }
}
// las animaciones se cargan antes de empezar (ver main.js)
Boxeo.pack = "boxeo";
export async function preloadBoxeo() { return assets.loadPack("boxeo"); }
