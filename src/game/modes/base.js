// Base de los modos nuevos: cada deporte nuevo es una clase que se engancha al motor (game.js)
// sin tocar la lógica de los deportes de siempre.
import * as THREE from "three";

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const r2 = (v) => Math.round(v * 100) / 100;
export const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export class Mode {
  constructor(g) {
    this.g = g;
    this.perTeam = 3;        // jugadores por equipo
    this.ownWorld = false;   // true: no se dibuja la sala ni la cancha (el modo construye su mundo)
    this.hideFloor = false;  // true: se quita el piso de la cancha
    this.noCollide = false;  // true: el modo maneja los choques
    this.holdBoost = false;  // true: el botón de IMPULSO se mantiene (bloquear)
    this.standing = false;   // personajes de pie (sin silla)
    this.hideBars = true;    // sin barra de equilibrio sobre la cabeza
    this.hideTags = false;   // sin nombres sobre la cabeza
  }
  get players() { return this.g.players.filter((p) => p.active && !p.empty); }
  get sim() { return this.g.mode !== "client"; }
  skill() { return this.g.botSkill(); }
  build() {}
  reset() {}
  input() {}
  bot() { return { ax: 0, az: 0 }; }
  move() { return false; }
  physics() {}
  draw() {}
  drawPlayer() { return false; }
  camera() { return false; }
  hud() { return {}; }
  snap() { return 0; }
  apply() {}
  canCharge() { return false; }
  dispose() {}
  // utilidades
  add(obj) { this.g.scene.add(obj); (this.objs = this.objs || []).push(obj); return obj; }
  box(w, h, d, color, x, y, z, parent, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    (parent || this.g.scene).add(m);
    return m;
  }
  cyl(rt, rb, h, color, x, y, z, parent, opts = {}, seg = 16) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts }));
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    (parent || this.g.scene).add(m);
    return m;
  }
  // cámara suave
  camTo(px, py, pz, lx, ly, lz, dt, k = 4) {
    const c = this.g.camera;
    if (!this.camL) { this.camL = new THREE.Vector3(lx, ly, lz); c.position.set(px, py, pz); }
    const t = Math.min(1, dt * k);
    c.position.x = lerp(c.position.x, px, t); c.position.y = lerp(c.position.y, py, t); c.position.z = lerp(c.position.z, pz, t);
    this.camL.x = lerp(this.camL.x, lx, t); this.camL.y = lerp(this.camL.y, ly, t); this.camL.z = lerp(this.camL.z, lz, t);
    if (this.g.shake > 0) { this.g.shake -= dt; c.position.x += (Math.random() - 0.5) * this.g.shake * 0.4; c.position.y += (Math.random() - 0.5) * this.g.shake * 0.4; }
    c.lookAt(this.camL);
  }
  // giro de un jugador (heading) hacia un punto
  faceTo(p, x, z, dt, k = 10) {
    const want = Math.atan2(x - p.x, z - p.z);
    p.heading += angDiff(want, p.heading) * Math.min(1, dt * k);
  }
  // un bot se mueve hacia un punto
  seek(p, x, z, slow = 1.5) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return { ax: 0, az: 0 };
    const k = Math.min(1, d / slow);
    return { ax: (dx / d) * k, az: (dz / d) * k };
  }
}

// plumas / chispas: partículas sencillas que vuelan y caen
export class Burst {
  constructor(scene, n = 160, size = 0.16) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3).fill(-99); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size, transparent: true, opacity: 0.95, depthWrite: false }));
    this.pts.frustumCulled = false; scene.add(this.pts); this.i = 0; this.n = n;
  }
  emit(x, y, z, count = 20, sp = 4, color) {
    if (color !== undefined) this.pts.material.color.setHex(color);
    for (let k = 0; k < count; k++) {
      const i = (this.i = (this.i + 1) % this.n);
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = (Math.random() - 0.5) * sp; this.vel[i * 3 + 1] = Math.random() * sp * 0.8; this.vel[i * 3 + 2] = (Math.random() - 0.5) * sp;
      this.life[i] = 1.2 + Math.random() * 0.8;
    }
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= 3.5 * dt;
      this.vel[i * 3] *= Math.pow(0.4, dt); this.vel[i * 3 + 2] *= Math.pow(0.4, dt);
      this.pos[i * 3] += this.vel[i * 3] * dt + Math.sin(this.life[i] * 7 + i) * dt * 0.6;
      this.pos[i * 3 + 1] = Math.max(-0.26, this.pos[i * 3 + 1] + Math.max(this.vel[i * 3 + 1], -1.2) * dt);
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.life[i] <= 0) this.pos[i * 3 + 1] = -99;
    }
    if (any) this.pts.geometry.attributes.position.needsUpdate = true;
  }
}
