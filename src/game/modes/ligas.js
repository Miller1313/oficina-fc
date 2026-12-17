// TIRO CON LIGAS: cada jugador, sentado en la línea de tiro, apunta con el joystick
// (izquierda/derecha y arriba/abajo) y dispara ligas a vasos de café, patitos que se mueven
// en la cinta y al cartón del jefe que aparece de vez en cuando. Más puntos al final del tiempo, gana.
import * as THREE from "three";
import { Mode, clamp, lerp, r2, Burst } from "./base.js";

const LINE = -12, SPEED = 30, GRAV = 6;
export class Ligas extends Mode {
  constructor(g) { super(g); this.hideTags = true;  this.noCollide = true; this.targets = []; this.bands = []; this.fx = new Burst(g.scene, 140, 0.14); this.bossT = 8; }
  build() {
    const S = this.g.scene;
    // estantes al fondo
    for (const y of [0.55, 1.55, 2.55]) this.box(0.8, 0.1, 17, 0x8d6748, 13.5, y - 0.05, 0, S);
    this.box(0.2, 3.3, 17, 0x5b3f2a, 14.1, 1.35, 0, S);
    this.box(2, 0.15, 18, 0x333a42, 9.5, 1.0, 0, S);   // cinta transportadora
    const cupGeo = new THREE.CylinderGeometry(0.2, 0.15, 0.42, 14), duckGeo = new THREE.SphereGeometry(0.28, 14, 10);
    let id = 0;
    for (const y of [0.55, 1.55, 2.55]) for (let z = -7.5; z <= 7.5; z += 1.5) {
      const m = new THREE.Mesh(cupGeo, new THREE.MeshStandardMaterial({ color: [0xffffff, 0xf4a261, 0x8ecae6][id % 3] }));
      m.castShadow = true; S.add(m);
      this.targets.push({ id: id++, kind: "cup", x: 13.3, y: y + 0.21, z, r: 0.28, pts: 1, alive: true, t: 0, m });
    }
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(duckGeo, new THREE.MeshStandardMaterial({ color: 0xffd60a, roughness: 0.4 }));
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xf77f00 })); beak.rotation.z = Math.PI / 2; beak.position.x = -0.3; m.add(beak);
      m.castShadow = true; S.add(m);
      this.targets.push({ id: id++, kind: "duck", x: 9.5, y: 1.35, z: -8 + k * 4, r: 0.36, pts: 2, alive: true, t: 0, m, ph: k * 4 });
    }
    // el jefe (cartón)
    const c = document.createElement("canvas"); c.width = 128; c.height = 192; const x = c.getContext("2d");
    x.fillStyle = "#c9a26b"; x.fillRect(0, 0, 128, 192); x.fillStyle = "#1f2937"; x.fillRect(24, 70, 80, 122); x.fillStyle = "#f2c9a0"; x.beginPath(); x.arc(64, 44, 34, 0, 7); x.fill();
    x.fillStyle = "#111"; x.fillRect(44, 36, 14, 6); x.fillRect(70, 36, 14, 6); x.fillRect(48, 58, 32, 5); x.fillStyle = "#e63946"; x.fillRect(58, 72, 12, 60);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const boss = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1), new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide }));
    boss.rotation.y = -Math.PI / 2; S.add(boss);
    this.targets.push({ id: id++, kind: "boss", x: 11.5, y: 1.0, z: 0, r: 0.75, pts: 5, alive: false, t: 0, m: boss });
    this.bandGeo = new THREE.TorusGeometry(0.12, 0.03, 6, 14);
    this.bandMat = [new THREE.MeshStandardMaterial({ color: 0x4cc9f0 }), new THREE.MeshStandardMaterial({ color: 0xff6b6b })];
    this.dot = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.22, 20), new THREE.MeshBasicMaterial({ color: 0xffd166, depthTest: false, transparent: true }));
    this.dot.renderOrder = 20; S.add(this.dot);
  }
  reset() {
    const P = this.g.players.filter((p) => p.active && !p.empty).sort((a, b) => a.team - b.team || a.slot - b.slot);
    P.forEach((p, k) => {
      p.x = p.cx = LINE; p.z = p.cz = -7.5 + k * (15 / Math.max(1, P.length - 1)); p.heading = Math.PI / 2; p.vx = p.vz = 0;
      p.pitch = 0.08; p.shotCd = 0;
    });
    this.g.emit("st", { text: "🎯 ¡TIRO CON LIGAS! Apunta y dispara" });
  }
  input(p, kind) {
    if (kind !== "act" || this.g.phase !== "PLAYING" || p.shotCd > 0) return;
    p.shotCd = 0.4;
    const dir = this.dir(p);
    const m = new THREE.Mesh(this.bandGeo, this.bandMat[p.team]);
    this.g.scene.add(m);
    this.bands.push({ x: p.x + dir.x * 0.8, y: 1.9, z: p.z + dir.z * 0.8, vx: dir.x * SPEED, vy: dir.y * SPEED, vz: dir.z * SPEED, owner: p, t: 0, m });
    this.g.emit("s", { n: "slap" });
  }
  dir(p) { const c = Math.cos(p.pitch || 0); return { x: Math.sin(p.heading) * c, y: Math.sin(p.pitch || 0), z: Math.cos(p.heading) * c }; }
  move(p, ax, az, dt) {
    if (p.shotCd > 0) p.shotCd -= dt;
    if (p.human) { p.heading = clamp(p.heading - ax * dt * 0.9, Math.PI / 2 - 0.8, Math.PI / 2 + 0.8); p.pitch = clamp((p.pitch || 0) - az * dt * 0.5, -0.12, 0.3); }
    p.vx = p.vz = 0;
    return true;
  }
  physics(dt) {
    const g = this.g;
    this.fx.update(dt);
    // patitos que van y vienen; el jefe aparece de vez en cuando
    for (const t of this.targets) {
      if (t.kind === "duck") { t.ph += dt * 1.6; t.z = Math.sin(t.ph * 0.5) * 8; }
      if (!t.alive && t.kind !== "boss") { t.t -= dt; if (t.t <= 0) t.alive = true; }
    }
    const boss = this.targets.find((t) => t.kind === "boss");
    if (boss.alive) { boss.t -= dt; if (boss.t <= 0) boss.alive = false; }
    else { this.bossT -= dt; if (this.bossT <= 0) { boss.alive = true; boss.t = 3.2; boss.z = (Math.random() - 0.5) * 12; this.bossT = 9 + Math.random() * 6; g.emit("b", { text: "👔 ¡APARECIÓ EL JEFE! (5 puntos)", d: 900, s: 1 }); } }
    // ligas en vuelo
    for (let i = this.bands.length - 1; i >= 0; i--) {
      const b = this.bands[i];
      b.t += dt; b.vy -= GRAV * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      let hit = null;
      if (g.phase === "PLAYING") for (const t of this.targets) if (t.alive && Math.hypot(b.x - t.x, b.y - t.y, b.z - t.z) < t.r + 0.12) { hit = t; break; }
      if (hit) {
        hit.alive = false; hit.t = hit.kind === "boss" ? 0 : 2 + Math.random() * 2;
        if (b.owner.team === 0) g.blue += hit.pts; else g.red += hit.pts;
        b.owner.st.goals += hit.pts; b.owner.goals += hit.pts;
        this.fx.emit(hit.x, hit.y, hit.z, hit.kind === "boss" ? 30 : 12, 4, hit.kind === "duck" ? 0xffd60a : 0xffffff);
        g.emit("s", { n: "pop" });
        if (b.owner.human) g.emit("b", { text: `🎯 +${hit.pts} ${b.owner.name}`, d: 600, s: 1, c: b.owner.team });
        if (hit.kind === "boss") g.narrate("goal", { name: b.owner.name, team: g.tn[b.owner.team] }, 1);
      }
      if (hit || b.y < -0.3 || b.x > 15 || b.t > 2) { g.scene.remove(b.m); this.bands.splice(i, 1); }
    }
  }
  bot(p, dt) {
    const sk = this.skill();
    if (!p.aimAt || !p.aimAt.alive || Math.random() < 0.005) {
      const live = this.targets.filter((t) => t.alive);
      p.aimAt = live.sort((a, b) => b.pts - a.pts + (Math.random() - 0.5) * 3)[0] || null;
      p.aimErr = [(Math.random() - 0.5) * 0.07 / sk, (Math.random() - 0.5) * 0.05 / sk];
    }
    const t = p.aimAt; if (!t) return { ax: 0, az: 0 };
    const dx = t.x - p.x, dz = t.z - p.z, dh = Math.hypot(dx, dz), T = dh / SPEED;
    const wantH = Math.atan2(dx, dz) + p.aimErr[0];
    const wantP = Math.atan2(t.y - 1.9 + 0.5 * GRAV * T * T, dh) + p.aimErr[1];
    p.heading += clamp(wantH - p.heading, -dt * 1.6, dt * 1.6);
    p.pitch = (p.pitch || 0) + clamp(wantP - (p.pitch || 0), -dt, dt);
    if (Math.abs(wantH - p.heading) < 0.02 && p.shotCd <= 0 && Math.random() < 0.05 * sk) this.input(p, "act");
    return { ax: 0, az: 0 };
  }
  draw(dt) {
    if (!this.sim) this.fx.update(dt);
    for (const t of this.targets) {
      t.m.visible = t.alive;
      t.m.position.set(t.x, t.y, t.z);
      if (t.kind === "duck") t.m.rotation.y = (this.sim ? Math.cos(t.ph * 0.5) : t.dirZ || 1) > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    for (const b of this.bands) { b.m.position.set(b.x, b.y, b.z); b.m.rotation.y += dt * 20; }
    // punto de mira: dónde cruza la liga la zona de los blancos
    const L = this.g.local;
    this.dot.visible = !!L;
    if (L) {
      const d = this.dir(L);
      const T = (12.6 - L.x) / (d.x * SPEED || 1);
      this.dot.position.set(12.6, 1.9 + d.y * SPEED * T - 0.5 * GRAV * T * T, L.z + d.z * SPEED * T);
      this.dot.rotation.y = -Math.PI / 2;
    }
  }
  camera(dt) {
    const L = this.g.local;
    if (L) { const d = this.dir(L); this.camTo(L.x - 4.5, 3.4, L.z - d.z * 2, L.x + d.x * 14, 1.6 + d.y * 6, L.z + d.z * 14, dt, 6); }
    else this.camTo(-18, 6, 0, 8, 1, 0, dt, 2);
    return true;
  }
  hud() {
    return { info: "🎯 Joystick: apuntar (↔ lados · ↕ altura) · Vasos 1 · Patitos 2 · Jefe 5", btns: { act: "DISPARAR", pass: null, boost: null, turbo: null, magnet: null, chaos: null, extra: null }, hideStab: true };
  }
  snap() {
    return [this.targets.map((t) => (t.alive ? 1 : 0)).join(""), r2(this.targets.find((t) => t.kind === "boss").z),
      this.bands.slice(-12).map((b) => [r2(b.x), r2(b.y), r2(b.z), b.owner.team]),
      this.g.players.map((p) => r2(p.pitch || 0)), this.targets.filter((t) => t.kind === "duck").map((t) => r2(t.z))];
  }
  apply(x) {
    if (!Array.isArray(x)) return;
    const bits = String(x[0]);
    this.targets.forEach((t, i) => { t.alive = bits[i] === "1"; });
    this.targets.filter((t) => t.kind === "duck").forEach((t, i) => { if (x[4] && x[4][i] !== undefined) { const nz = x[4][i]; t.dirZ = nz - t.z; t.z = nz; } });
    this.targets.find((t) => t.kind === "boss").z = x[1];
    // ligas: se redibujan desde el anfitrión
    for (const b of this.bands) this.g.scene.remove(b.m);
    this.bands = (x[2] || []).map(([bx, by, bz, team]) => { const m = new THREE.Mesh(this.bandGeo, this.bandMat[team]); this.g.scene.add(m); return { x: bx, y: by, z: bz, vx: 0, vy: 0, vz: 0, owner: { team }, t: 0, m }; });
    (x[3] || []).forEach((v, i) => { const p = this.g.players[i]; if (p && !p.isLocal) p.pitch = v; });
  }
}
