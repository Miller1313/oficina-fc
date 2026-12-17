// BÉISBOL DE OFICINA: un equipo batea y el otro lanza y atrapa.
// 3 strikes = out, 3 outs = cambio. Atrapar la bola en el aire es out; si cae, es hit
// (sencillo, doble o triple según hasta dónde llegó) y por encima del muro es jonrón.
import * as THREE from "three";
import { Mode, clamp, lerp, r2 } from "./base.js";

const H = new THREE.Vector3(-13.6, 0, 0);       // home
const MOUND = new THREE.Vector3(-8.6, 0, 0);
const BASES = [[-9.1, 4.5], [-4.6, 0], [-9.1, -4.5]];
const WALL = 16.6, G = 13;
const FIELD = [[-8.4, 0], [3, -4.4], [3, 4.4]];   // lanzador y dos jardineros

export class Beisbol extends Mode {
  constructor(g) {
    super(g);
    const m = g.minutes || 3;
    this.innings = m <= 2 ? 2 : m >= 5 ? 4 : 3;
    this.inning = 1; this.half = 0; this.outs = 0; this.strikes = 0; this.bases = [false, false, false];
    this.state = "pitch"; this.wait = 2; this.ball = new THREE.Vector3(0, -5, 0); this.vel = new THREE.Vector3();
    this.bat = [0, 0]; this.batter = null; this.pitcher = null; this.swingT = 0; this.bounced = false; this.extra = 0;
  }
  get batTeam() { return this.half; }          // arriba batea el equipo 0, abajo el 1
  get fieldTeam() { return 1 - this.half; }
  build() {
    const g = this.g, S = g.scene;
    const white = 0xf4f4f4;
    this.box(0.7, 0.04, 0.7, white, H.x, -0.26, H.z).rotation.y = Math.PI / 4;
    for (const [x, z] of BASES) this.box(0.6, 0.08, 0.6, white, x, -0.24, z);
    this.cyl(0.9, 1.1, 0.12, 0xb7875a, MOUND.x, -0.22, MOUND.z);
    // muro del fondo con carteles
    for (let z = -8.5; z <= 8.5; z += 3.4) this.box(0.3, 1.3, 3.3, z % 6.8 === 0 ? 0x2a9d8f : 0x264653, WALL + 0.4, 0.37, z);
    const ballM = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    ballM.castShadow = true; this.ballM = ballM; S.add(ballM);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; this.shadow = sh; S.add(sh);
    // bate: rollo de papel
    const bat = new THREE.Group(); const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 1.25, 10), new THREE.MeshStandardMaterial({ color: 0xf5f0e1, roughness: 0.8 }));
    roll.rotation.z = Math.PI / 2; roll.position.x = 0.62; bat.add(roll); bat.castShadow = true; this.batM = bat; S.add(bat);
    // aro que se cierra cuando la bola llega: batea cuando toque el plato
    const ringM = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 40), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    ringM.rotation.x = -Math.PI / 2; ringM.position.set(H.x - 0.6, -0.24, 0); S.add(ringM); this.timeRing = ringM;
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.5, 30), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35, depthWrite: false }));
    core.rotation.x = -Math.PI / 2; core.position.set(H.x - 0.6, -0.245, 0); S.add(core); this.timeCore = core;
    this.runM = BASES.map(() => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 10), new THREE.MeshStandardMaterial({ color: 0xffd166 })); c.visible = false; S.add(c); return c; });
  }
  reset() {
    // al empezar y tras cada cambio de entrada
    this.setupHalf();
    this.g.emit("st", { text: `⚾ ${this.inning}ª ENTRADA · BATEA ${this.g.tn[this.batTeam]}` });
  }
  setupHalf() {
    const g = this.g;
    const bat = g.players.filter((p) => p.active && !p.empty && p.team === this.batTeam);
    const fld = g.players.filter((p) => p.active && !p.empty && p.team === this.fieldTeam);
    fld.sort((a, b) => (b.human ? 1 : 0) - (a.human ? 1 : 0));
    this.pitcher = fld[0] || null;
    fld.forEach((p, k) => { const [x, z] = FIELD[Math.min(k, 2)]; p.x = p.cx = x; p.z = p.cz = z; p.vx = p.vz = 0; p.heading = -Math.PI / 2; p.home = [x, z]; });
    this.nextBatter();
    bat.forEach((p) => { if (p !== this.batter) { const k = bat.indexOf(p); p.x = p.cx = -12 + k * 1.8; p.z = p.cz = -8.6; p.heading = 0; p.vx = p.vz = 0; } });
    this.state = "pitch"; this.wait = this.pitcher && this.pitcher.human ? 12 : 1.6 + Math.random();
    this.ball.set(MOUND.x, 1.3, 0); this.vel.set(0, 0, 0);
  }
  nextBatter() {
    const g = this.g;
    const bat = g.players.filter((p) => p.active && !p.empty && p.team === this.batTeam);
    if (!bat.length) return;
    const b = bat[this.bat[this.batTeam]++ % bat.length];
    this.batter = b; this.strikes = 0;
    b.x = b.cx = H.x - 0.6; b.z = b.cz = -0.95; b.heading = Math.PI / 2; b.vx = b.vz = 0;
    // los demás del equipo al banco
    bat.forEach((p, k) => { if (p !== b) { p.x = p.cx = -12 + k * 1.8; p.z = p.cz = -8.6; p.heading = 0; } });
  }
  canCharge(p) { return !!(p && p === this.pitcher && this.state === "pitch" && this.g.phase === "PLAYING"); }
  axes(p) { return p.isLocal ? this.g.localAxes() : p.human ? p.net : { ax: 0, az: 0 }; }
  input(p, kind, pw = 0) {
    if (kind !== "act" || this.g.phase !== "PLAYING") return;
    if (p === this.pitcher && this.state === "pitch") this.pitch(clamp(pw || 0.5, 0, 1), clamp(this.axes(p).ax * 0.5, -0.5, 0.5));
    else if (p === this.batter && this.state === "flight" && this.swingT <= 0) this.swing(p);
  }
  pitch(pw, aimZ) {
    const g = this.g;
    this.state = "flight"; this.swung = false; this.swingT = 0;
    // más lento contra personas (y según la dificultad) para que se pueda batear
    const human = this.batter && this.batter.human, diff = this.g.diff;
    const speed = human ? (9 + pw * 7) * (diff === "facil" ? 0.85 : diff === "dificil" ? 1.15 : 1) : 13 + pw * 11;
    this.ball.set(MOUND.x - 0.6, 1.3, 0);
    const tx = H.x - 0.6, tz = aimZ * 0.6, dx = tx - this.ball.x, dz = tz - this.ball.z, d = Math.hypot(dx, dz), T = d / speed;
    this.vel.set(dx / T, (1.0 - 1.3) / T + 0.5 * 3 * T, dz / T);
    this.pitchT = 0; this.arrive = T;
    g.emit("s", { n: "swoosh" });
    if (this.batter && !this.batter.human) {
      const sk = this.skill();
      this.botSwingAt = Math.random() < 0.1 ? 99 : T - 0.06 + (Math.random() - 0.5) * 0.3 / sk;
    }
  }
  swing(p) {
    const g = this.g;
    this.swingT = 0.32; this.swung = true;
    g.emit("s", { n: "swoosh" });
    // se compara el momento del swing con el momento en que la bola llega al plato
    // (ventana de ±0.2 s; perfecto en el centro)
    const err = (this.pitchT + 0.06) - this.arrive, W = p.human ? 0.21 : 0.17;
    if (Math.abs(err) > W) return;
    const q = 1 - Math.abs(err) / W, e = -err * 4;
    this.lastQ = q;
    const aim = this.axes(p).az * -0.35;
    let vAng = q > 0.35 ? (12 + q * 22 + (Math.random() - 0.5) * 12) : (Math.random() < 0.5 ? -4 + Math.random() * 8 : 50 + Math.random() * 20);
    vAng *= Math.PI / 180;
    const hAng = clamp(e * 0.9 + aim + (Math.random() - 0.5) * 0.25, -1.1, 1.1);
    const sp = 12 + q * 22 + Math.random() * 2;
    this.vel.set(Math.cos(vAng) * Math.cos(hAng) * sp, Math.sin(vAng) * sp, Math.cos(vAng) * Math.sin(hAng) * sp);
    this.ball.set(H.x + 0.3, 1.0, this.ball.z * 0.5);
    this.state = "play"; this.bounced = false; this.playT = 0;
    g.emit("s", { n: "bat" });
    if (q > 0.8) { g.emit("b", { text: "💥 ¡BATAZO PERFECTO!", d: 800, s: 1 }); g.shake = 0.3; }
    else if (p.human) g.emit("b", { text: err < 0 ? "⚾ ¡Un poco temprano!" : "⚾ ¡Un poco tarde!", d: 700, s: 1 });
  }
  physics(dt) {
    const g = this.g;
    if (this.swingT > 0) this.swingT -= dt;
    if (g.phase !== "PLAYING") return;
    if (this.state === "pitch") {
      this.ball.set(MOUND.x - 0.4, 1.3 + Math.sin(g.time * 3) * 0.05, 0.3);
      this.wait -= dt;
      if (this.wait <= 0 && this.pitcher) this.pitch(this.pitcher.human ? 0.4 : 0.3 + Math.random() * 0.7 * this.skill(), (Math.random() - 0.5) * 0.8);
      return;
    }
    if (this.state === "flight") {
      this.pitchT += dt;
      this.vel.y -= 3 * dt;
      this.ball.addScaledVector(this.vel, dt);
      if (this.batter && !this.batter.human && !this.swung && this.pitchT >= this.botSwingAt) this.swing(this.batter);
      if (this.state === "flight" && this.pitchT > this.arrive + 0.3) this.strike(this.swung ? "¡ABANICÓ!" : "¡STRIKE!");
      return;
    }
    if (this.state === "play") {
      this.playT += dt;
      this.vel.y -= G * dt;
      this.ball.addScaledVector(this.vel, dt);
      const ang = Math.atan2(this.ball.z, this.ball.x - H.x);
      if (this.ball.y <= 0.2) {
        this.ball.y = 0.2;
        if (!this.bounced) {
          this.bounced = true;
          if (Math.abs(ang) > 0.8 || this.ball.x < H.x) { this.foul(); return; }
        }
        this.vel.y = Math.abs(this.vel.y) > 1.5 ? -this.vel.y * 0.35 : 0;
        this.vel.x *= Math.pow(0.3, dt); this.vel.z *= Math.pow(0.3, dt);
      }
      // jonrón por encima del muro; abajo rebota
      if (this.ball.x > WALL) {
        if (this.ball.y > 1.1 && !this.bounced && Math.abs(ang) <= 0.8) { this.hit(4); return; }
        this.ball.x = WALL; this.vel.x = -Math.abs(this.vel.x) * 0.4;
      }
      if (Math.abs(this.ball.z) > 9.1) { if (!this.bounced) { this.foul(); return; } this.ball.z = Math.sign(this.ball.z) * 9.1; this.vel.z *= -0.4; }
      // atrapar o recoger
      for (const p of g.players) {
        if (!p.active || p.empty || p.team !== this.fieldTeam) continue;
        const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
        if (!this.bounced && this.ball.y < 2.4 && d < 1.3) { this.out(`🧤 ¡ATRAPADA POR ${p.name}!`); p.st.knocks++; return; }
        if (this.bounced && d < 1.25 && this.ball.y < 1.5) {
          const dist = Math.hypot(this.ball.x - H.x, this.ball.z - H.z);
          this.hit(dist < 13 && this.playT < 3.2 ? 1 : dist < 21 ? 2 : 3);
          return;
        }
      }
      if (this.playT > 9) this.hit(2);
      return;
    }
    if (this.state === "dead") {
      this.wait -= dt;
      this.ball.y = Math.max(0.2, this.ball.y);
      if (this.wait <= 0) {
        if (this.outs >= 3) { this.switchHalf(); return; }
        if (this.newBatter) { this.newBatter = false; this.nextBatter(); }
        this.state = "pitch"; this.wait = this.pitcher && this.pitcher.human ? 12 : 1.3 + Math.random();
        for (const p of g.players) if (p.home && p.team === this.fieldTeam) { p.x = p.cx = p.home[0]; p.z = p.cz = p.home[1]; p.vx = p.vz = 0; }
      }
    }
  }
  dead(text, t = 1.8) { this.state = "dead"; this.wait = t; this.g.emit("b", { text, d: Math.round(t * 800) }); }
  strike(text) {
    this.strikes++;
    this.g.emit("s", { n: "fault" });
    if (this.strikes >= 3) { this.out("⚾ ¡PONCHADO!"); return; }
    this.dead(`${text} · ${this.strikes} STRIKE${this.strikes > 1 ? "S" : ""}`, 1.2);
  }
  foul() {
    if (this.strikes < 2) this.strikes++;
    this.g.emit("s", { n: "fault" });
    this.dead(`🚫 FOUL · ${this.strikes} STRIKE${this.strikes > 1 ? "S" : ""}`, 1.4);
  }
  out(text) {
    this.outs++; this.newBatter = true;
    this.g.emit("s", { n: "whistle" });
    this.dead(`${text}\nOUT ${this.outs}`, 1.8);
  }
  hit(n) {
    const g = this.g;
    let runs = 0;
    const nb = [false, false, false];
    for (let i = 2; i >= 0; i--) if (this.bases[i]) { const to = i + n; if (to >= 3) runs++; else nb[to] = true; }
    if (n >= 4) runs++; else nb[n - 1] = true;
    this.bases = nb; this.newBatter = true;
    if (runs) { if (this.batTeam === 0) g.blue += runs; else g.red += runs; }
    if (this.batter) { this.batter.st.goals += runs; this.batter.goals += runs; }
    const name = ["", "SENCILLO", "DOBLE", "TRIPLE", "¡JONRÓN!"][n];
    if (n === 4) { g.emit("s", { n: "goal" }); g.emit("g", { team: this.batTeam, x: WALL, z: this.ball.z, fx: this.batter ? this.batter.fx : "confeti" }); g.narrate("goal", { name: this.batter ? this.batter.name : "", team: g.tn[this.batTeam] }, 2); }
    else g.emit("s", { n: "bounce" });
    this.dead(`⚾ ${name}${runs ? `\n+${runs} CARRERA${runs > 1 ? "S" : ""}` : ""}`, n === 4 ? 2.6 : 1.8);
  }
  switchHalf() {
    const g = this.g;
    this.outs = 0; this.strikes = 0; this.bases = [false, false, false];
    if (this.half === 1) {
      if (this.inning >= this.innings) {
        if (g.blue !== g.red || this.extra >= 2) { g.endMatch(); return; }
        this.extra++; g.emit("b", { text: "⚾ ¡EMPATE! ENTRADA EXTRA", d: 1600 });
      }
      this.inning++;
    }
    this.half = 1 - this.half;
    g.emit("b", { text: `🔄 CAMBIO · ${this.inning}ª ENTRADA\nBATEA ${g.tn[this.batTeam]}`, d: 1800 });
    g.phase = "GOAL"; g.phaseTimer = 1.6; g.goldenEnd = false;   // el motor llama a reset()
  }
  clock() { return this.g.phase === "PLAYING" || this.g.phase === "END" ? true : false; }
  move(p, ax, az, dt) {
    const g = this.g;
    const fielding = p.team === this.fieldTeam && p !== this.pitcher;
    if (p === this.batter || (p === this.pitcher && this.state !== "play") || (!fielding && p !== this.pitcher)) {
      p.vx = p.vz = 0;
      if (p === this.batter) p.heading = Math.PI / 2; else if (p === this.pitcher) p.heading = -Math.PI / 2;
      return true;
    }
    return false;   // los jardineros se mueven como siempre
  }
  bot(p) {
    if (p.team !== this.fieldTeam || p === this.batter) return { ax: 0, az: 0 };
    if (this.state !== "play") return p.home ? this.seek(p, p.home[0], p.home[1]) : { ax: 0, az: 0 };
    // ir adonde va a caer la bola (o a la bola si ya rueda)
    let tx = this.ball.x, tz = this.ball.z;
    if (!this.bounced) {
      const vy = this.vel.y, y = this.ball.y, t = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0, y - 1.2))) / G;
      tx = this.ball.x + this.vel.x * t; tz = this.ball.z + this.vel.z * t;
    }
    // solo el más cercano corre; el otro cubre
    const mates = this.g.players.filter((q) => q.active && q.team === this.fieldTeam && !q.empty);
    const close = mates.reduce((a, b) => (Math.hypot(a.x - tx, a.z - tz) < Math.hypot(b.x - tx, b.z - tz) ? a : b));
    if (close !== p && !(close.human)) return p.home ? this.seek(p, p.home[0], p.home[1]) : { ax: 0, az: 0 };
    return this.seek(p, clamp(tx, -15, 16), clamp(tz, -9, 9), 0.6);
  }
  draw(dt) {
    const b = this.ball;
    this.ballM.position.copy(b); this.ballM.visible = this.state !== "pitch" || true;
    this.shadow.position.set(b.x, -0.26, b.z); this.shadow.scale.setScalar(clamp(1.4 - b.y * 0.08, 0.5, 1.4));
    const show = this.state === "flight" && this.batter && this.batter.isLocal;
    this.timeRing.visible = this.timeCore.visible = !!show;
    if (show) {
      const left = Math.max(0, this.arrive - this.pitchT);
      const k = 0.5 + left * 3.2;
      this.timeRing.scale.setScalar(k);
      this.timeRing.material.color.setHex(left < 0.2 ? 0x22c55e : 0xffd166);
    }
    const bt = this.batter;
    if (bt && bt.v) {
      this.batM.visible = true;
      this.batM.position.set(bt.x + 0.3, 1.55, bt.z + 0.35);
      const sw = this.swingT > 0 ? 1 - this.swingT / 0.32 : 0;
      this.batM.rotation.set(0, lerp(2.2, -1.2, sw), 0.35 - sw * 0.3);
      bt.kick = this.swingT > 0 ? 0.2 : 0;
    } else this.batM.visible = false;
    this.bases.forEach((on, i) => { const m = this.runM[i]; m.visible = on; m.material.color.setHex(this.batTeam === 0 ? 0x58b4fa : 0xff6b6b); m.position.set(BASES[i][0], 0.15 + Math.abs(Math.sin(this.g.time * 3 + i)) * 0.1, BASES[i][1]); });
  }
  camera(dt) {
    const b = this.ball;
    if (this.state === "play" || (this.state === "dead" && this.bounced !== undefined && b.x > H.x + 2)) {
      const dx = b.x - H.x, dz = b.z - H.z, d = Math.hypot(dx, dz) || 1;
      this.camTo(b.x - (dx / d) * 9, 6.5 + b.y * 0.4, b.z - (dz / d) * 9, b.x, Math.max(0.5, b.y * 0.6), b.z, dt, 3.2);
    } else this.camTo(-19.5, 3.6, 0.2, -7, 1.1, 0, dt, 3);
    return true;
  }
  hud() {
    const L = this.g.local;
    const dots = (n, max) => "●".repeat(n) + "○".repeat(Math.max(0, max - n));
    const bases = this.bases.map((on, i) => (on ? ["1B", "2B", "3B"][i] : "")).filter(Boolean).join(" ") || "VACÍAS";
    const role = L === this.batter ? "BATEAR" : L === this.pitcher ? "LANZAR" : null;
    return {
      info: `⚾ ${this.inning}ª ${this.half ? "▼" : "▲"} · OUTS ${dots(this.outs, 3)} · STRIKES ${dots(this.strikes, 3)} · BASES ${bases}` + (this.batter ? ` · BATEA ${this.batter.name}` : ""),
      clock: `${this.inning}ª ${this.half ? "▼" : "▲"}`, stage: `ENTRADA ${this.inning} DE ${this.innings}`,
      btns: { act: role, pass: null, boost: null, turbo: null, magnet: null, chaos: null, extra: null }, hideStab: true,
    };
  }
  snap() {
    return [["pitch", "flight", "play", "dead"].indexOf(this.state), this.inning, this.half, this.outs, this.strikes, (this.bases[0] ? 1 : 0) | (this.bases[1] ? 2 : 0) | (this.bases[2] ? 4 : 0),
      r2(this.ball.x), r2(this.ball.y), r2(this.ball.z), this.batter ? this.batter.idx : -1, this.pitcher ? this.pitcher.idx : -1, Math.round(this.swingT * 100), this.bounced ? 1 : 0, r2(this.pitchT || 0), r2(this.arrive || 0)];
  }
  apply(x) {
    if (!Array.isArray(x)) return;
    this.state = ["pitch", "flight", "play", "dead"][x[0]]; this.inning = x[1]; this.half = x[2]; this.outs = x[3]; this.strikes = x[4];
    this.bases = [!!(x[5] & 1), !!(x[5] & 2), !!(x[5] & 4)];
    this.ball.set(x[6], x[7], x[8]); this.batter = this.g.players[x[9]] || null; this.pitcher = this.g.players[x[10]] || null; this.swingT = x[11] / 100; this.bounced = !!x[12]; this.pitchT = x[13] || 0; this.arrive = x[14] || 0;
  }
}
