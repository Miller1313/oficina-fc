import * as THREE from "three";
import { buildRaceTrack } from "./racetrack.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mat, M, box, rbox, cyl, sph, mesh } from "./models.js";
import { makeSkyTexture, makeWindowsTexture, makeScreenTexture } from "./textures.js";

export const ARENAS = {
  oficina: { name: "Oficina Central", desc: "Cubículos, papeles y caos corporativo", emoji: "🏢" },
  azotea: { name: "Azotea al Atardecer", desc: "Sobre la ciudad, con luces y aire acondicionado", emoji: "🌇" },
  servidores: { name: "Sala de Servidores", desc: "Noche de neón entre racks parpadeantes", emoji: "🖥️" },
  cafeteria: { name: "Cafetería", desc: "Entre la cafetera, las máquinas y las mesas", emoji: "☕" },
  estacionamiento: { name: "Estacionamiento", desc: "De noche entre los carros de la oficina", emoji: "🚗" },
  merida: { name: "Mérida", desc: "Al aire libre, con montañas y el teleférico", emoji: "🚡" },
};

// Une todas las piezas estáticas que comparten material en una sola malla (menos trabajo para el teléfono)
function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map();
  const remove = [];
  group.traverse((o) => {
    if (!o.isMesh || o.userData.dynamic || Array.isArray(o.material) || o.material.transparent) return;
    let p = o.parent, dyn = false;
    while (p && p !== group) { if (p.userData.dynamic) dyn = true; p = p.parent; }
    if (dyn) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const keepUv = !!(o.material.map || o.material.emissiveMap);
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && !(keepUv && k === "uv")) g.deleteAttribute(k);
    if (keepUv && !g.attributes.uv) return;
    g.applyMatrix4(o.matrixWorld);
    const key = o.material.uuid + (keepUv ? "u" : "") + (o.castShadow ? "s" : "n");
    if (!buckets.has(key)) buckets.set(key, { material: o.material, geos: [], shadow: o.castShadow });
    buckets.get(key).geos.push(g);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  for (const { material, geos, shadow } of buckets.values()) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, material);
    m.castShadow = shadow; m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
}

function rng(seed) {
  return (o) => { const s = Math.sin((seed + 1) * 91.7 + o * 37.3) * 43758.5453; return s - Math.floor(s); };
}

// ---------- piezas de oficina ----------
let screenMats = null;
function getScreenMats() {
  if (!screenMats) screenMats = [0, 1, 2, 3].map((i) => new THREE.MeshStandardMaterial({ map: makeScreenTexture(i), emissive: 0xffffff, emissiveMap: makeScreenTexture(i), emissiveIntensity: 0.7, roughness: 0.3 }));
  return screenMats;
}
const W = {
  deskWood: mat(0x8c5a32, 0.6), deskMetal: mat(0x34424e, 0.4, 0.6), board: mat(0x1f2d38, 0.6),
  plant: mat(0x2e7d47, 0.75), plant2: mat(0x3f9a58, 0.75), pot: mat(0x9c5234, 0.8), folderY: mat(0xe0a938, 0.7), folderB: mat(0x3a7ca5, 0.7),
  chairSeat: mat(0x243342, 0.7), chairBack: mat(0x314659, 0.7), mug: mat(0x246bb3, 0.6), screenOff: mat(0x0f1722, 0.35),
};

function workstation(parent, x, z, rotY, hasLamp, seed) {
  const r = rng(seed);
  const ws = new THREE.Group();
  ws.position.set(x + (r(1) - 0.5) * 1.1, -0.4, z + (r(2) - 0.5) * 0.9);
  ws.rotation.y = rotY + (r(3) - 0.5) * 0.48;
  parent.add(ws);
  const d = new THREE.Group(); d.rotation.z = (r(4) - 0.5) * 0.045; ws.add(d);
  rbox(d, 3.1, 0.12, 1.45, 0.03, W.deskWood, 0, 1.35, 0);
  for (const lx of [-1.4, 1.4]) for (const lz of [-0.6, 0.6]) box(d, 0.1, 1.35, 0.1, W.deskMetal, lx, 0.67, lz);
  box(d, 0.75, 1.15, 1.25, W.deskMetal, 1.0 + (r(6) - 0.5) * 0.18, 0.62, 0);
  const mon = new THREE.Group();
  mon.position.set(-0.15 + (r(8) - 0.5) * 0.45, 1.41, -0.2);
  mon.rotation.y = (r(10) - 0.5) * 0.65;
  d.add(mon);
  box(mon, 0.45, 0.05, 0.35, M.black, 0, 0.02, 0);
  box(mon, 0.12, 0.35, 0.1, M.black, 0, 0.19, -0.05);
  rbox(mon, 1.35, 0.82, 0.08, 0.02, M.black, 0, 0.61, -0.02);
  box(mon, 1.25, 0.72, 0.02, r(12) > 0.2 ? getScreenMats()[seed % 4] : W.screenOff, 0, 0.61, 0.03, false);
  box(d, 0.38, 0.78, 0.75, M.black, -1.15, 0.39, -0.1);
  const kb = box(d, 0.68, 0.03, 0.24, M.black, -0.15, 1.42, 0.25 + (r(15) - 0.5) * 0.2); kb.rotation.y = (r(16) - 0.5) * 0.55;
  box(d, 0.12, 0.04, 0.18, M.black, 0.35, 1.42, 0.25);
  const n = 2 + Math.floor(r(18) * 3);
  for (let s = 0; s < n; s++) {
    const sh = box(d, 0.44, 0.035, 0.34, s % 2 === 0 ? M.white : (s % 3 === 0 ? W.folderY : W.folderB), 0.85 + (r(19 + s) - 0.5) * 0.55, 1.43 + s * 0.032, 0.12 + (r(25 + s) - 0.5) * 0.4);
    sh.rotation.y = (r(30 + s) - 0.5) * 0.85;
  }
  cyl(d, 0.08, 0.07, 0.16, 10, W.mug, 0.62, 1.49, 0.35);
  if (hasLamp) {
    cyl(d, 0.16, 0.18, 0.05, 12, W.deskMetal, -1.15, 1.43, -0.35);
    const a = box(d, 0.05, 0.55, 0.05, W.deskMetal, -1.15, 1.68, -0.35); a.rotation.z = -0.25;
    const h = mesh(new THREE.ConeGeometry(0.18, 0.24, 12), W.deskMetal, d, -0.98, 1.92, -0.35); h.rotation.z = 0.6;
  }
  // silla abandonada
  const ch = new THREE.Group();
  ch.position.set(-0.1 + (r(39) - 0.5) * 1.1, 0, 1.15 + (r(40) - 0.5) * 0.9);
  ch.rotation.y = Math.PI + (r(41) - 0.5) * 2.4;
  ws.add(ch);
  cyl(ch, 0.08, 0.1, 0.55, 8, M.steel, 0, 0.35, 0);
  rbox(ch, 0.85, 0.12, 0.82, 0.04, W.chairSeat, 0, 0.68, 0);
  rbox(ch, 0.82, 0.85, 0.12, 0.04, W.chairBack, 0, 1.15, -0.36);
  for (let p = 0; p < 2; p++) {
    const sh = box(ws, 0.34, 0.012, 0.26, p ? W.folderY : M.white, (r(43 + p) - 0.5) * 2.4, 0.01, 0.7 + r(46 + p) * 1.4, false);
    sh.rotation.y = r(49 + p) * 6.28;
  }
}

function cabinetPlant(parent, x, z, rotY, seed) {
  const r = rng(seed + 11);
  const g = new THREE.Group();
  g.position.set(x + (r(1) - 0.5) * 0.85, -0.4, z + (r(2) - 0.5) * 0.75);
  g.rotation.y = rotY + (r(3) - 0.5) * 0.36;
  parent.add(g);
  rbox(g, 1.1, 2.3, 0.85, 0.03, W.deskMetal, 0, 1.15, 0);
  for (let y = 0.45; y <= 1.95; y += 0.5) {
    const pull = r(4 + y) > 0.65 ? 0.14 : 0;
    box(g, 0.96, 0.42, 0.05, W.board, 0, y, 0.43 + pull);
    box(g, 0.22, 0.04, 0.04, M.steel, 0, y + 0.08, 0.47 + pull);
  }
  cyl(g, 0.28, 0.2, 0.48, 12, W.pot, 0.95, 0.24, 0.1);
  mesh(new THREE.DodecahedronGeometry(0.45, 1), W.plant, g, 0.95, 0.72, 0.1);
  mesh(new THREE.DodecahedronGeometry(0.32, 1), W.plant2, g, 0.85, 1.05, 0.15);
}

function whiteboard(parent, x, z, rotY) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f7f9fa"; ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(20, 100); ctx.lineTo(70, 70); ctx.lineTo(120, 85); ctx.lineTo(180, 30); ctx.lineTo(230, 20); ctx.stroke();
  ctx.fillStyle = "#dc2626"; ctx.font = "bold 18px Arial"; ctx.fillText("Q4: ¡GANAR!", 20, 30);
  ctx.strokeStyle = "#16a34a"; ctx.strokeRect(150, 70, 80, 40);
  ctx.fillStyle = "#16a34a"; ctx.font = "14px Arial"; ctx.fillText("3 vs 3", 165, 95);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(); g.position.set(x, -0.4, z); g.rotation.y = rotY; parent.add(g);
  box(g, 3.2, 1.7, 0.08, M.steel, 0, 2.1, 0);
  box(g, 3.0, 1.5, 0.02, new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), 0, 2.1, 0.05, false);
  for (const s of [-1, 1]) box(g, 0.06, 2.1, 0.06, W.deskMetal, s * 1.4, 1.05, 0);
}

function waterCooler(parent, x, z) {
  const g = new THREE.Group(); g.position.set(x, -0.4, z); parent.add(g);
  rbox(g, 0.6, 1.2, 0.6, 0.05, M.white, 0, 0.6, 0);
  const bottle = cyl(g, 0.24, 0.24, 0.7, 16, new THREE.MeshStandardMaterial({ color: 0x7cc7ff, roughness: 0.05, transparent: true, opacity: 0.55 }), 0, 1.6, 0, false);
  bottle.userData.dynamic = true;
  box(g, 0.1, 0.06, 0.06, mat(0x2563eb, 0.4), -0.1, 0.95, 0.31);
  box(g, 0.1, 0.06, 0.06, mat(0xdc2626, 0.4), 0.1, 0.95, 0.31);
}

function courtShell(group, a) {
  box(group, 90, 1.4, 70, mat(a.groundColor, 0.9), 0, -1.1, 0, false);
  const glass = new THREE.MeshStandardMaterial({ color: 0xaad4e6, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.18 });
  const border = mat(a.borderColor, 0.55, 0.2);
  for (const z of [-10.8, 10.8]) {
    rbox(group, 36, 0.85, 0.3, 0.06, border, 0, 0.05, z);
    box(group, 35.6, 1.15, 0.05, glass, 0, 1.05, z, false);
  }
  for (const x of [-17.8, 17.8]) rbox(group, 0.3, 0.85, 21.6, 0.06, border, x, 0.05, 0);
  if (a.neon) {
    const neonA = new THREE.MeshBasicMaterial({ color: a.neon[0] }), neonB = new THREE.MeshBasicMaterial({ color: a.neon[1] });
    for (const z of [-10.62, 10.62]) box(group, 35.6, 0.06, 0.04, z < 0 ? neonA : neonB, 0, 0.42, z, false);
    for (const x of [-17.62, 17.62]) box(group, 0.04, 0.06, 21.2, x < 0 ? neonA : neonB, x, 0.42, 0, false);
  }
}

// ---------- arenas ----------
function buildOficina(group, dyn) {
  const wall = mat(0x3a4a58, 0.9);
  box(group, 64, 8, 0.6, wall, 0, 3.4, -20, false);
  box(group, 0.6, 8, 42, wall, -27, 3.4, 0, false);
  box(group, 0.6, 8, 42, wall, 27, 3.4, 0, false);
  // alfombra alrededor de la cancha
  box(group, 52, 0.05, 38, mat(0x47515c, 0.95), 0, -0.39, 0, false);
  // ventanales con ciudad de día
  const city = new THREE.MeshStandardMaterial({ color: 0x9fd3ff, emissive: 0x3c7fc0, emissiveIntensity: 0.55, roughness: 0.1 });
  for (let wx = -22; wx <= 22; wx += 11) {
    box(group, 8, 3.6, 0.15, city, wx, 4.2, -19.6, false);
    box(group, 8.2, 0.16, 0.3, W.deskMetal, wx, 6.05, -19.6, false);
    box(group, 8.2, 0.16, 0.3, W.deskMetal, wx, 2.35, -19.6, false);
    box(group, 0.12, 3.6, 0.3, W.deskMetal, wx, 4.2, -19.6, false);
  }
  let seed = 0;
  for (let x = -16; x <= 16; x += 6.4) workstation(group, x, -14.4, 0, true, seed++);
  for (let x = -19; x <= 19; x += 9.5) cabinetPlant(group, x, -18.2, 0, seed++);
  for (let z = -8; z <= 8; z += 5.4) { workstation(group, -22.2, z, Math.PI / 2, true, seed++); workstation(group, 22.2, z, -Math.PI / 2, true, seed++); }
  cabinetPlant(group, -22.5, -13.2, Math.PI / 2, seed++); cabinetPlant(group, 22.5, -13.2, -Math.PI / 2, seed++);
  cabinetPlant(group, -22.5, 13.2, Math.PI / 2, seed++); cabinetPlant(group, 22.5, 13.2, -Math.PI / 2, seed++);
  for (const x of [-15, -5, 5, 15]) workstation(group, x, 15.2, Math.PI, false, seed++);
  whiteboard(group, -8, -18.9, 0);
  waterCooler(group, 6, -17.6);
  waterCooler(group, -24.5, 2.6);
  // repetidores wifi con luz pulsante
  const led = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.8 });
  for (const [x, z, ry] of [[0, -14.3, 0], [22.1, 0, -Math.PI / 2]]) {
    const rep = new THREE.Group(); rep.position.set(x, 1.03, z); rep.rotation.y = ry; group.add(rep);
    box(rep, 0.75, 0.14, 0.48, M.white, 0, 0, 0);
    for (const ax of [-0.28, -0.1, 0.1, 0.28]) { const an = box(rep, 0.035, 0.46, 0.035, M.white, ax, 0.24, -0.18); an.rotation.x = -0.22; }
    const l = box(rep, 0.44, 0.03, 0.02, led, 0, 0.01, 0.245, false); l.userData.dynamic = true;
    const ring = mesh(new THREE.RingGeometry(0.35, 0.42, 24, 1, 0.35, Math.PI - 0.7), led, rep, 0, 0.58, 0, false);
    ring.userData.dynamic = true;
  }
  dyn.push((t) => { led.opacity = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.008)); });
}

function buildAzotea(group, dyn, scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), new THREE.MeshBasicMaterial({ map: makeSkyTexture([[0, "#2a1f4a"], [0.35, "#7b3f7a"], [0.55, "#f2785c"], [0.68, "#ffc477"], [1, "#3b2a3e"]]), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.userData.dynamic = true;
  scene.add(sky);
  group.userData.extra = [sky];
  // sol
  const sun = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: 0xffd08a, fog: false }));
  sun.position.set(-70, 16, -110); sun.lookAt(0, 0, 0); scene.add(sun); group.userData.extra.push(sun);
  // techo de concreto
  box(group, 60, 0.05, 44, mat(0x6b6560, 0.95), 0, -0.39, 0, false);
  const parapet = mat(0x8a8178, 0.9);
  box(group, 60, 1.2, 0.6, parapet, 0, 0.2, -22, false);
  box(group, 60, 1.2, 0.6, parapet, 0, 0.2, 22, false);
  box(group, 0.6, 1.2, 44, parapet, -30, 0.2, 0, false);
  box(group, 0.6, 1.2, 44, parapet, 30, 0.2, 0, false);
  // edificios de la ciudad
  const winTex = makeWindowsTexture(0.5);
  const bmat = new THREE.MeshStandardMaterial({ color: 0x2a3245, map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.9, roughness: 0.8 });
  const r = rng(7);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + r(i) * 0.1;
    const dist = 55 + r(i + 100) * 28;
    const h = 8 + r(i + 200) * 30, w = 5 + r(i + 300) * 7;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist * 0.85 - 6;
    if (z > 30) continue;
    const b = box(group, w, h, w, bmat, x, h / 2 - 14, z, false);
    b.lookAt(0, h / 2 - 14, 0);
  }
  // equipos del techo
  const metal = mat(0xa7b0b8, 0.45, 0.6), dark = mat(0x3d454e, 0.6, 0.4);
  for (const [x, z] of [[-24, -16], [-19, -17], [22, -16], [25, 12], [-25, 13]]) {
    rbox(group, 2.6, 1.6, 1.8, 0.06, metal, x, 0.4, z);
    cyl(group, 0.6, 0.6, 0.08, 18, dark, x, 1.24, z);
  }
  // tanque de agua
  const tank = new THREE.Group(); tank.position.set(16, 0, -18); group.add(tank);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(tank, 0.15, 3, 0.15, dark, lx, 1.1, lz);
  cyl(tank, 1.8, 1.8, 3, 18, mat(0x8b5e3c, 0.8), 0, 4, 0);
  mesh(new THREE.ConeGeometry(1.95, 1, 18), dark, tank, 0, 6, 0);
  // antena con luz
  cyl(group, 0.08, 0.12, 9, 8, dark, -16, 4, -19);
  const beacon = sph(group, 0.22, new THREE.MeshBasicMaterial({ color: 0xff3b3b }), -16, 8.6, -19, 10, 8, false);
  beacon.userData.dynamic = true;
  dyn.push((t) => { beacon.visible = Math.sin(t * 0.004) > 0; });
  // plantas en materos
  for (const [x, z] of [[-26, 0], [26, 0], [-26, -7], [26, 7]]) {
    rbox(group, 1.4, 0.8, 1.4, 0.06, mat(0x5b4636, 0.9), x, 0, z);
    mesh(new THREE.DodecahedronGeometry(0.8, 1), W.plant, group, x, 1.0, z);
  }
}

function buildServidores(group, dyn) {
  box(group, 60, 0.05, 44, mat(0x1b2230, 0.6, 0.3), 0, -0.39, 0, false);
  // baldosas elevadas
  const lineM = mat(0x0d1119, 0.8);
  for (let x = -29; x <= 29; x += 2) box(group, 0.04, 0.02, 44, lineM, x, -0.36, 0, false);
  for (let z = -21; z <= 21; z += 2) box(group, 60, 0.02, 0.04, lineM, 0, -0.36, z, false);
  const wall = mat(0x121826, 0.85);
  box(group, 64, 9, 0.6, wall, 0, 3.8, -21, false);
  box(group, 0.6, 9, 44, wall, -28, 3.8, 0, false);
  box(group, 0.6, 9, 44, wall, 28, 3.8, 0, false);
  // racks
  const rackM = mat(0x0c0f15, 0.45, 0.5), frameM = mat(0x2a3140, 0.4, 0.7);
  const ledPos = [];
  const placeRack = (x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, -0.4, z); g.rotation.y = ry; group.add(g);
    rbox(g, 1.3, 4, 1.4, 0.04, rackM, 0, 2, 0);
    box(g, 1.34, 0.08, 1.44, frameM, 0, 4.02, 0);
    for (let s = 0; s < 9; s++) box(g, 1.18, 0.02, 0.02, frameM, 0, 0.4 + s * 0.4, 0.71, false);
    g.updateMatrixWorld(true);
    for (let s = 0; s < 9; s++) for (let k = 0; k < 4; k++) {
      const v = new THREE.Vector3(-0.45 + k * 0.12, 0.55 + s * 0.4, 0.72).applyMatrix4(g.matrixWorld);
      ledPos.push(v);
    }
  };
  for (let x = -22; x <= 22; x += 1.45) placeRack(x, -18.6, 0);
  for (let z = -14; z <= 14; z += 1.5) { placeRack(-25.4, z, Math.PI / 2); placeRack(25.4, z, -Math.PI / 2); }
  for (let x = -20; x <= 20; x += 1.45) if (Math.abs(x) > 3) placeRack(x, 16.4, Math.PI);
  // LEDs parpadeantes (instanciados)
  const ledGeo = new THREE.BoxGeometry(0.06, 0.04, 0.02);
  const leds = new THREE.InstancedMesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), ledPos.length);
  leds.userData.dynamic = true;
  const dm = new THREE.Object3D(), col = new THREE.Color();
  const palette = [0x22ff88, 0x22ff88, 0x38bdf8, 0xffbe0b, 0xff3b6b];
  ledPos.forEach((p, i) => { dm.position.copy(p); dm.updateMatrix(); leds.setMatrixAt(i, dm.matrix); leds.setColorAt(i, col.setHex(palette[i % 5])); });
  group.add(leds);
  let acc = 0;
  dyn.push((t, dt) => {
    acc += dt;
    if (acc < 0.18) return;
    acc = 0;
    for (let k = 0; k < 40; k++) {
      const i = Math.floor(Math.random() * ledPos.length);
      leds.setColorAt(i, col.setHex(Math.random() < 0.3 ? 0x05070a : palette[Math.floor(Math.random() * 5)]));
    }
    leds.instanceColor.needsUpdate = true;
  });
  // pantalla gigante de monitoreo
  const scr = box(group, 12, 3.4, 0.1, getScreenMats()[1], 0, 5.6, -20.6, false);
  scr.userData.dynamic = true;
}

function buildCafeteria(group, dyn) {
  // piso de cuadros blanco y negro
  const tileA = mat(0xe9e4da, 0.6), tileB = mat(0x2b2b2e, 0.6);
  for (let x = -27; x < 27; x += 3) for (let z = -20; z < 20; z += 3) {
    if (Math.abs(x + 1.5) < 18.5 && Math.abs(z + 1.5) < 11.5) continue;
    box(group, 3, 0.05, 3, ((x + z) / 3) % 2 === 0 ? tileA : tileB, x + 1.5, -0.39, z + 1.5, false);
  }
  const wall = mat(0xb5603d, 0.85);
  box(group, 60, 8, 0.6, wall, 0, 3.4, -20, false);
  box(group, 0.6, 8, 42, mat(0xd9c3a5, 0.9), -27, 3.4, 0, false);
  box(group, 0.6, 8, 42, mat(0xd9c3a5, 0.9), 27, 3.4, 0, false);
  // mostrador con cafeteras
  const counter = mat(0x6b4226, 0.6), top = mat(0xdedede, 0.3, 0.2), steelM = mat(0xb8c4ce, 0.25, 0.85);
  rbox(group, 22, 1.6, 1.6, 0.06, counter, 0, 0.4, -17.6);
  box(group, 22.4, 0.1, 1.8, top, 0, 1.25, -17.6);
  for (const x of [-8, -4, 4]) { rbox(group, 1.4, 1.5, 1.0, 0.08, steelM, x, 2.0, -17.9); cyl(group, 0.12, 0.12, 0.25, 10, M.black, x, 1.4, -17.4); }
  for (let i = 0; i < 6; i++) cyl(group, 0.18, 0.15, 0.3, 10, mat([0xffffff, 0xe63946, 0x1d4ed8][i % 3], 0.5), -1 + i * 0.6, 1.45, -17.3);
  // pizarra del menú
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const x = c.getContext("2d"); x.fillStyle = "#1f2a24"; x.fillRect(0, 0, 256, 128);
  x.fillStyle = "#fff"; x.font = "bold 20px Arial"; x.fillText("MENÚ DEL DÍA", 50, 28);
  x.font = "16px Arial"; ["Café con leche .... 2$", "Cachito .......... 1$", "Pastelito ........ 1$", "Malta ............ 1$"].forEach((t, i) => x.fillText(t, 20, 56 + i * 18));
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  box(group, 6, 3, 0.1, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 }), 0, 4.2, -19.6, false);
  // máquinas expendedoras
  const glow = new THREE.MeshStandardMaterial({ color: 0x88e1ff, emissive: 0x2a9fd6, emissiveIntensity: 0.8 });
  for (const [vx, col] of [[13, 0xd62828], [15.4, 0x1d4ed8], [-13, 0x2a9d8f]]) {
    rbox(group, 2, 3.4, 1.4, 0.08, mat(col, 0.5, 0.2), vx, 1.3, -18);
    box(group, 1.4, 2.2, 0.05, glow, vx - 0.15, 1.6, -17.28, false);
  }
  // mesas redondas y banquitos a los lados
  const wood = mat(0x8c5a32, 0.6), red = mat(0xc0392b, 0.6);
  const table = (tx2, tz2) => {
    cyl(group, 0.9, 0.9, 0.08, 18, wood, tx2, 1.0, tz2); cyl(group, 0.08, 0.12, 1.2, 8, steelM, tx2, 0.4, tz2);
    for (let k = 0; k < 3; k++) { const a = k * 2.1; cyl(group, 0.3, 0.3, 0.12, 12, red, tx2 + Math.cos(a) * 1.4, 0.55, tz2 + Math.sin(a) * 1.4); cyl(group, 0.05, 0.05, 0.6, 6, steelM, tx2 + Math.cos(a) * 1.4, 0.2, tz2 + Math.sin(a) * 1.4); }
  };
  for (const z of [-9, -3, 3, 9]) { table(-22.5, z); table(22.5, z); }
  for (const xx of [-14, -4, 6, 16]) table(xx, 15.5);
  for (const [px, pz] of [[-25, -17], [25, -17], [-25, 16], [25, 16]]) { cyl(group, 0.5, 0.4, 0.8, 12, mat(0x9c5234, 0.8), px, 0, pz); mesh(new THREE.DodecahedronGeometry(0.9, 1), mat(0x2e7d47, 0.75), group, px, 1.1, pz); }
}

function buildEstacionamiento(group, dyn) {
  box(group, 70, 0.05, 50, mat(0x2a2d31, 0.95), 0, -0.39, 0, false);
  const line = mat(0xf2f2f2, 0.7), yellow = mat(0xf4c430, 0.7);
  for (let x = -24; x <= 24; x += 4) { box(group, 0.12, 0.02, 5, line, x, -0.35, -16.5, false); box(group, 0.12, 0.02, 5, line, x, -0.35, 16.5, false); }
  for (let z = -10; z <= 10; z += 4) { box(group, 5, 0.02, 0.12, line, -23.5, -0.35, z, false); box(group, 5, 0.02, 0.12, line, 23.5, -0.35, z, false); }
  box(group, 46, 0.02, 0.25, yellow, 0, -0.35, -13.2, false);
  const colors = [0xd62828, 0x1d4ed8, 0xf1f1f1, 0x222222, 0x2a9d8f, 0xf4a261, 0x6c757d];
  let ci = 0;
  const car = (cx, cz, ry) => {
    const g = new THREE.Group(); g.position.set(cx, -0.4, cz); g.rotation.y = ry; group.add(g);
    const body = mat(colors[ci++ % colors.length], 0.35, 0.5), glass = mat(0x1c2733, 0.1, 0.6);
    rbox(g, 1.9, 0.75, 3.9, 0.2, body, 0, 0.75, 0);
    rbox(g, 1.6, 0.6, 2.0, 0.18, glass, 0, 1.35, -0.2);
    for (const [wx, wz] of [[-0.85, -1.25], [0.85, -1.25], [-0.85, 1.25], [0.85, 1.25]]) { const w = cyl(g, 0.38, 0.38, 0.3, 14, M.black, wx, 0.38, wz); w.rotation.z = Math.PI / 2; }
    box(g, 1.5, 0.15, 0.05, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), 0, 0.85, 1.96, false);
  };
  for (let x = -22; x <= 22; x += 4) { if (Math.random() < 0.8) car(x, -17, 0); if (Math.random() < 0.6) car(x, 17.5, Math.PI); }
  for (let z = -8; z <= 8; z += 4) { if (Math.random() < 0.7) car(-24, z, Math.PI / 2); if (Math.random() < 0.7) car(24, z, -Math.PI / 2); }
  // postes de luz (fuera de la cancha) y columnas
  const pole = mat(0x3d454e, 0.5, 0.6), lamp = new THREE.MeshBasicMaterial({ color: 0xffc46b });
  for (const [lx, lz] of [[-20, -13], [20, -13], [-20, 13.5], [20, 13.5], [0, -14]]) {
    cyl(group, 0.12, 0.16, 7, 8, pole, lx, 3.1, lz);
    box(group, 1.2, 0.18, 0.5, pole, lx, 6.6, lz);
    box(group, 1.0, 0.06, 0.4, lamp, lx, 6.5, lz, false);
  }
  const conc = mat(0x8d8d8d, 0.9);
  for (const x of [-26, -13, 13, 26]) box(group, 1.2, 9, 1.2, conc, x, 4, -21, false);
  box(group, 64, 9, 0.6, mat(0x5a5f66, 0.95), 0, 4, -22, false);
  for (let i = 0; i < 12; i++) { const cone = mesh(new THREE.ConeGeometry(0.25, 0.7, 10), mat(0xff6b1a, 0.6), group, -19 + i * 3.4, -0.05, 12.8); cone.castShadow = true; }
}

function buildMerida(group, dyn, scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), new THREE.MeshBasicMaterial({ map: makeSkyTexture([[0, "#2f6fb5"], [0.45, "#7fb6e8"], [0.62, "#cfe6f5"], [1, "#3d6b2e"]]), side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky);
  group.userData.extra = [sky];
  // grama alrededor
  box(group, 90, 0.05, 70, mat(0x4f8f3a, 0.95), 0, -0.39, 0, false);
  // montañas con nieve (Sierra Nevada)
  const rock = mat(0x5d6b5a, 0.95), snow = mat(0xf4f8fb, 0.6), green = mat(0x3f7a35, 0.95);
  const r = rng(21);
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI * 0.92 + (i / 13) * Math.PI * 0.84;
    const dist = 80 + r(i) * 25, h = 26 + r(i + 40) * 26, w = 18 + r(i + 80) * 14;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist * 0.9;
    mesh(new THREE.ConeGeometry(w, h, 7), r(i + 9) > 0.4 ? rock : green, group, x, h / 2 - 2, z, false);
    if (h > 34) mesh(new THREE.ConeGeometry(w * 0.32, h * 0.3, 7), snow, group, x, h - 2 - h * 0.15 + 0.5, z, false);
  }
  for (let i = 0; i < 10; i++) mesh(new THREE.SphereGeometry(10 + r(i + 200) * 8, 12, 8), green, group, -50 + i * 11, -6, -46 - r(i + 300) * 8, false);
  // teleférico: torres, cables y cabinas rojas
  const steel = mat(0x9aa4ad, 0.4, 0.7), cab = mat(0xd62828, 0.45), win = mat(0x1c2733, 0.2, 0.5);
  const towers = [[-40, 6, -38], [-12, 14, -52], [16, 24, -66], [44, 34, -80]];
  for (const [tx, h, tz] of towers) {
    box(group, 0.8, h, 0.8, steel, tx, h / 2 - 0.4, tz, false);
    box(group, 4, 0.5, 0.6, steel, tx, h - 0.2, tz, false);
  }
  const cableM = mat(0x222222, 0.6);
  for (let i = 0; i < towers.length - 1; i++) {
    const [ax, ah, az] = towers[i], [bx, bh, bz] = towers[i + 1];
    for (const off of [-1.6, 1.6]) {
      const A = new THREE.Vector3(ax + off, ah, az), B = new THREE.Vector3(bx + off, bh, bz);
      const len = A.distanceTo(B);
      const c2 = mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 4), cableM, group, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, false);
      c2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    }
  }
  const cabins = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.userData.dynamic = true; group.add(g);
    rbox(g, 2.2, 2.0, 2.2, 0.25, cab, 0, -1.6, 0, false);
    box(g, 2.25, 0.7, 1.6, win, 0, -1.3, 0, false);
    box(g, 0.1, 1.2, 0.1, steel, 0, -0.3, 0, false);
    cabins.push({ g, t: i / 4 });
  }
  const pathPt = (t) => {
    const n = towers.length - 1, f = t * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const [ax, ah, az] = towers[i], [bx, bh, bz] = towers[i + 1];
    return [ax + (bx - ax) * k + 1.6, ah + (bh - ah) * k - Math.sin(k * Math.PI) * 1.5, az + (bz - az) * k];
  };
  dyn.push((t, dt) => { for (const c of cabins) { c.t = (c.t + dt * 0.02) % 1; const [x, y, z] = pathPt(c.t); c.g.position.set(x, y, z); } });
  // casitas coloniales a los lados
  const wallsC = [0xf2e8cf, 0xe9c46a, 0x8ecae6, 0xf4a261, 0xffffff], roof = mat(0xb5532c, 0.8);
  let k = 0;
  const house = (hx, hz, ry) => {
    const g = new THREE.Group(); g.position.set(hx, -0.4, hz); g.rotation.y = ry; group.add(g);
    box(g, 5, 3, 4, mat(wallsC[k++ % wallsC.length], 0.9), 0, 1.5, 0);
    const rf = mesh(new THREE.CylinderGeometry(0.01, 3.3, 1.6, 4, 1), roof, g, 0, 3.8, 0); rf.rotation.y = Math.PI / 4; rf.scale.set(1.1, 1, 0.85);
    box(g, 1, 1.8, 0.1, mat(0x5b3a22, 0.7), 0, 0.9, 2.02);
    for (const s2 of [-1.6, 1.6]) box(g, 0.9, 0.9, 0.1, win, s2, 1.9, 2.02);
  };
  for (const z of [-14, -6, 2, 10]) { house(-25, z, Math.PI / 2); house(25, z, -Math.PI / 2); }
  for (const x of [-14, -4, 6, 16]) house(x, -19, 0);
  // árboles
  const trunk = mat(0x6b4226, 0.8), leaf = mat(0x2e7d32, 0.8);
  for (let i = 0; i < 16; i++) {
    const tx = (r(i + 500) - 0.5) * 56, tz = 15 + r(i + 600) * 8;
    cyl(group, 0.2, 0.28, 2.4, 6, trunk, tx, 0.8, tz);
    mesh(new THREE.DodecahedronGeometry(1.3, 0), leaf, group, tx, 2.6, tz);
  }
}

export function buildArena(scene, id, quality, opts = {}) {
  const group = new THREE.Group();
  const dyn = [];
  const cfgs = {
    oficina: { bg: 0x1b2631, fog: [0x1b2631, 60, 130], hemi: [0xf2f7ff, 0x3b4854, 1.45], key: [0xfff2dc, 2.3, [-14, 28, 16]], rim: [0x9bd2ff, 0.9, [16, 18, -16]], exposure: 1.12, groundColor: 0x28323c, borderColor: 0x1f2d38 },
    azotea: { bg: 0x3b2a3e, fog: [0x6a3d5c, 70, 150], hemi: [0xffc6a8, 0x3a2b48, 1.25], key: [0xffb36b, 2.6, [-26, 18, -10]], rim: [0x8a7dff, 1.0, [18, 14, 16]], exposure: 1.1, groundColor: 0x4a4440, borderColor: 0x3d3530, neon: [0xffc477, 0xffc477] },
    cafeteria: { bg: 0x3a2a22, fog: [0x3a2a22, 60, 130], hemi: [0xfff1dc, 0x5a3b2a, 1.5], key: [0xffe0b8, 2.2, [-12, 26, 14]], rim: [0xffb36b, 0.8, [16, 16, -16]], exposure: 1.1, groundColor: 0x3a2a22, borderColor: 0x6b4226 },
    estacionamiento: { bg: 0x0b0f17, fog: [0x0b0f17, 50, 115], hemi: [0x8aa0c8, 0x1a1a20, 1.05], key: [0xffc98a, 2.0, [-14, 24, 12]], rim: [0x6fa8ff, 1.0, [16, 14, -16]], exposure: 1.15, groundColor: 0x1d2024, borderColor: 0x2b3038, neon: [0xffc46b, 0xffc46b] },
    merida: { bg: 0x7fb6e8, fog: [0xa9cde8, 90, 170], hemi: [0xdfefff, 0x4f7f3a, 1.4], key: [0xfff4d6, 2.6, [-18, 30, 10]], rim: [0xbfe0ff, 0.8, [16, 16, -16]], exposure: 1.05, groundColor: 0x4f8f3a, borderColor: 0x2f4f2a },
    servidores: { bg: 0x05070d, fog: [0x05070d, 40, 100], hemi: [0x7c9cff, 0x141a28, 1.25], key: [0xbfd6ff, 1.7, [-10, 26, 14]], rim: [0xd946ef, 1.3, [16, 12, -14]], exposure: 1.2, groundColor: 0x0b0f17, borderColor: 0x10151f, neon: [0x00e5ff, 0xff2bd6] },
  };
  const a = cfgs[id] || cfgs.oficina;
  let track = null;
  if (opts.race) {
    // carrera: pista gigante (va aparte para no fusionar las instancias)
    const rg = new THREE.Group();
    track = buildRaceTrack(rg, a, dyn, id);
    scene.add(group); scene.add(rg);
    if (quality === "baja") rg.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    return { group, cfg: a, track, update(t, dt) { for (const f of dyn) f(t, dt); } };
  }
  if (opts.bare) {
    // el deporte construye su propio mundo (curling en la azotea)
    scene.add(group);
    return { group, cfg: a, track: null, update(t, dt) { for (const f of dyn) f(t, dt); } };
  }
  courtShell(group, a);
  if (id === "azotea") buildAzotea(group, dyn, scene);
  else if (id === "servidores") buildServidores(group, dyn);
  else if (id === "cafeteria") buildCafeteria(group, dyn);
  else if (id === "estacionamiento") buildEstacionamiento(group, dyn);
  else if (id === "merida") buildMerida(group, dyn, scene);
  else buildOficina(group, dyn);
  mergeStatic(group);
  scene.add(group);
  if (quality === "baja") group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return {
    group, cfg: a,
    update(t, dt) { for (const f of dyn) f(t, dt); },
    dispose() { scene.remove(group); (group.userData.extra || []).forEach((o) => scene.remove(o)); },
  };
}
