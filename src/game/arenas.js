import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mat, M, box, rbox, cyl, sph, mesh } from "./models.js";
import { makeSkyTexture, makeWindowsTexture, makeScreenTexture } from "./textures.js";

export const ARENAS = {
  oficina: { name: "Oficina Central", desc: "Cubículos, papeles y caos corporativo", emoji: "🏢" },
  azotea: { name: "Azotea al Atardecer", desc: "Sobre la ciudad, con luces y aire acondicionado", emoji: "🌇" },
  servidores: { name: "Sala de Servidores", desc: "Noche de neón entre racks parpadeantes", emoji: "🖥️" },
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
  // guirnalda de bombillos
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffe2a0 });
  for (const z of [-14, 14]) for (let i = 0; i <= 30; i++) {
    const x = -18 + i * 1.2, sag = Math.sin((i / 30) * Math.PI) * 0.8;
    sph(group, 0.09, bulb, x, 4.2 - sag, z, 6, 4, false);
  }
  for (const x of [-18, 18]) for (const z of [-14, 14]) cyl(group, 0.07, 0.07, 4.6, 8, dark, x, 1.9, z);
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

export function buildArena(scene, id, quality) {
  const group = new THREE.Group();
  const dyn = [];
  const cfgs = {
    oficina: { bg: 0x1b2631, fog: [0x1b2631, 60, 130], hemi: [0xf2f7ff, 0x3b4854, 1.45], key: [0xfff2dc, 2.3, [-14, 28, 16]], rim: [0x9bd2ff, 0.9, [16, 18, -16]], exposure: 1.12, groundColor: 0x28323c, borderColor: 0x1f2d38 },
    azotea: { bg: 0x3b2a3e, fog: [0x6a3d5c, 70, 150], hemi: [0xffc6a8, 0x3a2b48, 1.25], key: [0xffb36b, 2.6, [-26, 18, -10]], rim: [0x8a7dff, 1.0, [18, 14, 16]], exposure: 1.1, groundColor: 0x4a4440, borderColor: 0x3d3530, neon: [0xffc477, 0xffc477] },
    servidores: { bg: 0x05070d, fog: [0x05070d, 40, 100], hemi: [0x7c9cff, 0x141a28, 1.25], key: [0xbfd6ff, 1.7, [-10, 26, 14]], rim: [0xd946ef, 1.3, [16, 12, -14]], exposure: 1.2, groundColor: 0x0b0f17, borderColor: 0x10151f, neon: [0x00e5ff, 0xff2bd6] },
  };
  const a = cfgs[id] || cfgs.oficina;
  courtShell(group, a);
  if (id === "azotea") buildAzotea(group, dyn, scene);
  else if (id === "servidores") buildServidores(group, dyn);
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
