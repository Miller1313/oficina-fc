import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeBasketballTexture, makePuckTexture, makeNumberTex } from "./textures.js";

// ---------- utilidades ----------
const matCache = new Map();
export function mat(color, rough = 0.7, metal = 0.05, extra = null) {
  if (extra) return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const k = `${color}|${rough}|${metal}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return matCache.get(k);
}
const geoCache = new Map();
function G(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

export function mesh(geo, material, parent, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, material);
  o.position.set(x, y, z);
  o.castShadow = shadow; o.receiveShadow = shadow;
  parent.add(o);
  return o;
}
export function box(parent, w, h, d, material, x, y, z, shadow = true) {
  return mesh(G(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), material, parent, x, y, z, shadow);
}
export function rbox(parent, w, h, d, r, material, x, y, z, shadow = true) {
  return mesh(G(`r${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r)), material, parent, x, y, z, shadow);
}
export function cyl(parent, rt, rb, h, seg, material, x, y, z, shadow = true) {
  return mesh(G(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), material, parent, x, y, z, shadow);
}
export function sph(parent, r, material, x, y, z, ws = 12, hs = 10, shadow = true) {
  return mesh(G(`s${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs)), material, parent, x, y, z, shadow);
}
export function cap(r, len, material, parent, pos, rot = {}) {
  const o = mesh(G(`k${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 5, 10)), material, parent, ...pos);
  o.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
  return o;
}

// Une las piezas hijas directas de un grupo que comparten material (menos llamadas de dibujo)
export function mergeChildren(group) {
  const buckets = new Map();
  for (const o of [...group.children]) {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent || o.userData.keep) continue;
    o.updateMatrix();
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    g.applyMatrix4(o.matrix);
    const key = o.material.uuid + (o.castShadow ? "s" : "n");
    if (!buckets.has(key)) buckets.set(key, { m: o.material, geos: [], s: o.castShadow });
    buckets.get(key).geos.push(g);
    group.remove(o);
  }
  for (const { m, geos, s } of buckets.values()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    const mm = new THREE.Mesh(merged, m);
    mm.castShadow = s; mm.receiveShadow = true;
    group.add(mm);
  }
  return group;
}

// ---------- materiales base ----------
export const M = {
  white: mat(0xf3f5ee, 0.4),
  black: mat(0x151b22, 0.5),
  steel: mat(0xb8c4ce, 0.25, 0.85),
  darkSteel: mat(0x4a5560, 0.35, 0.7),
  pants: mat(0x1f2a3a, 0.8),
  shoe: mat(0x121519, 0.45),
  sole: mat(0xe8e8e8, 0.6),
  shirtW: mat(0xf1f0e8, 0.6),
  eyeW: mat(0xffffff, 0.3),
  pupil: mat(0x111418, 0.2),
  mouth: mat(0x7a2a2a, 0.6),
  glasses: mat(0x0d0f12, 0.3, 0.4),
  badge: mat(0xffffff, 0.5),
  lanyard: mat(0xffd166, 0.6),
  fabric: mat(0x1d2733, 0.95),
  plasticDark: mat(0x161b22, 0.55),
  woodStick: mat(0xc9965b, 0.5),
  tapeStick: mat(0x1a1f24, 0.8),
};
const SKINS = [0xe8b896, 0xc98d64, 0x9a6440, 0xf1caa8, 0x7d4e2f, 0xd9a27a].map((c) => mat(c, 0.62));
const HAIRS = [0x241b17, 0x5c3c24, 0x0f0f10, 0xb3863f, 0x7a3b1d, 0x3b3b3b].map((c) => mat(c, 0.85));
export const TEAM = [
  { shirt: mat(0x2f78c6, 0.62), tie: mat(0x0f2547, 0.5), accent: mat(0x58b4fa, 0.5), hex: 0x58b4fa, ring: 0x2b7de9 },
  { shirt: mat(0xc83a3a, 0.62), tie: mat(0x55141b, 0.5), accent: mat(0xff7e7e, 0.5), hex: 0xff7e7e, ring: 0xe63946 },
];

// ---------- personaje de oficina ----------
export function makeCharacter(team, idx, number) {
  const T = TEAM[team];
  const skin = SKINS[(idx * 5 + team * 2) % SKINS.length];
  const hairM = HAIRS[(idx * 3 + team) % HAIRS.length];
  const style = (idx + team * 2) % 5;

  const person = new THREE.Group();
  person.position.set(0, 1.02, 0.05);

  const torso = new THREE.Group();
  person.add(torso);
  cap(0.29, 0.42, T.shirt, torso, [0, 0.36, 0], { x: -0.06 });
  // hombros
  sph(torso, 0.13, T.shirt, -0.3, 0.6, 0);
  sph(torso, 0.13, T.shirt, 0.3, 0.6, 0);
  // cuello de camisa y corbata
  rbox(torso, 0.3, 0.1, 0.1, 0.03, M.shirtW, 0, 0.67, 0.07);
  const tie = mesh(G("tie", () => new THREE.ConeGeometry(0.075, 0.42, 4)), T.tie, torso, 0, 0.42, 0.285);
  tie.rotation.x = Math.PI; tie.rotation.y = Math.PI / 4; tie.scale.z = 0.35;
  sph(torso, 0.045, T.tie, 0, 0.64, 0.24, 8, 6);
  // carnet colgante
  rbox(torso, 0.13, 0.17, 0.02, 0.02, M.badge, 0.17, 0.34, 0.285, false);
  box(torso, 0.09, 0.05, 0.022, T.accent, 0.17, 0.39, 0.287, false);
  // cinturón
  box(torso, 0.56, 0.07, 0.5, M.black, 0, 0.06, 0.0);
  // número en la espalda
  const num = new THREE.Mesh(G("numPlane", () => new THREE.PlaneGeometry(0.34, 0.34)), new THREE.MeshBasicMaterial({ map: makeNumberTex(number, team), transparent: true, depthWrite: false }));
  num.position.set(0, 0.42, -0.31); num.rotation.y = Math.PI;
  torso.add(num);

  // cabeza
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.02);
  torso.add(head);
  cyl(head, 0.1, 0.115, 0.2, 10, skin, 0, 0.06, 0);
  const cranium = sph(head, 0.29, skin, 0, 0.34, 0.02, 18, 14);
  cranium.scale.set(0.95, 1.1, 0.95);
  // orejas, nariz
  for (const s of [-1, 1]) sph(head, 0.065, skin, s * 0.275, 0.33, 0, 8, 6);
  const nose = sph(head, 0.05, skin, 0, 0.3, 0.29, 8, 6); nose.scale.set(0.9, 1, 1.1);
  // ojos con brillo
  for (const s of [-1, 1]) {
    const ew = sph(head, 0.058, M.eyeW, s * 0.105, 0.38, 0.245, 10, 8, false); ew.scale.set(1, 1.15, 0.55);
    sph(head, 0.03, M.pupil, s * 0.105, 0.375, 0.277, 8, 6, false);
    const brow = box(head, 0.11, 0.025, 0.03, hairM, s * 0.105, 0.47, 0.25, false);
    brow.rotation.z = s * -0.12;
  }
  // boca (sonrisa)
  const smile = mesh(G("smile", () => new THREE.TorusGeometry(0.06, 0.014, 6, 12, Math.PI)), M.mouth, head, 0, 0.215, 0.268, false);
  smile.rotation.z = Math.PI;
  // pelo según estilo
  if (style === 0) { const h = sph(head, 0.305, hairM, 0, 0.47, -0.02, 16, 10); h.scale.set(1, 0.55, 1.02); }
  else if (style === 1) {
    const h = sph(head, 0.3, hairM, 0, 0.46, -0.02, 14, 10); h.scale.set(1, 0.5, 1);
    for (let i = 0; i < 6; i++) { const sp = mesh(G("spike", () => new THREE.ConeGeometry(0.07, 0.2, 5)), hairM, head, -0.18 + i * 0.07, 0.6, 0.06 - (i % 2) * 0.1); sp.rotation.x = -0.4; sp.rotation.z = (i - 2.5) * 0.15; }
  } else if (style === 2) {
    const h = sph(head, 0.31, hairM, 0, 0.46, -0.03, 16, 10); h.scale.set(1.02, 0.62, 1.04);
    sph(head, 0.13, hairM, 0, 0.42, -0.3, 10, 8);
  } else if (style === 3) {
    for (const s of [-1, 1]) { const sd = sph(head, 0.16, hairM, s * 0.2, 0.36, -0.08, 8, 6); sd.scale.set(0.5, 0.9, 1.1); }
    const beard = rbox(head, 0.36, 0.14, 0.18, 0.06, hairM, 0, 0.16, 0.17, false);
    beard.rotation.x = 0.2;
  } else {
    const h = sph(head, 0.32, hairM, 0, 0.44, -0.04, 16, 10); h.scale.set(1.04, 0.72, 1.06);
    const fringe = rbox(head, 0.44, 0.1, 0.16, 0.05, hairM, 0.02, 0.55, 0.18, false); fringe.rotation.z = -0.15;
  }
  // lentes
  if ((idx + team) % 3 === 1) {
    for (const s of [-1, 1]) {
      const ring = mesh(G("lens", () => new THREE.TorusGeometry(0.068, 0.012, 6, 16)), M.glasses, head, s * 0.105, 0.38, 0.29, false);
      ring.scale.y = 0.85;
    }
    box(head, 0.06, 0.015, 0.015, M.glasses, 0, 0.385, 0.295, false);
  }

  // brazos
  const arms = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.34, 0.56, 0.02);
    torso.add(shoulder);
    cap(0.085, 0.26, T.shirt, shoulder, [0, -0.16, 0.04], { x: 0.25, z: -s * 0.14 });
    const elbow = new THREE.Group();
    elbow.position.set(s * 0.04, -0.31, 0.1);
    shoulder.add(elbow);
    cap(0.088, 0.06, M.shirtW, elbow, [0, -0.02, 0.02], { x: 0.75 }); // puño de camisa remangada
    cap(0.068, 0.24, skin, elbow, [0, -0.14, 0.1], { x: 0.75 });
    const hand = sph(elbow, 0.088, skin, 0, -0.27, 0.22, 10, 8); hand.scale.set(0.9, 1, 1.1);
    arms.push({ shoulder, elbow, side: s });
  }

  // palo de hockey
  const stickGroup = new THREE.Group();
  stickGroup.position.set(0.28, 0.26, 0.32);
  torso.add(stickGroup);
  const shaft = box(stickGroup, 0.055, 1.35, 0.055, M.woodStick, 0, -0.15, 0.25);
  shaft.rotation.x = 0.65;
  const blade = box(stickGroup, 0.06, 0.14, 0.44, M.tapeStick, 0, -0.74, 0.78);
  blade.rotation.y = 0.22;
  stickGroup.visible = false;

  // piernas
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.17, 0.02, 0.08);
    person.add(hip);
    cap(0.115, 0.34, M.pants, hip, [0, -0.02, 0.22], { x: 1.35 });
    const knee = new THREE.Group();
    knee.position.set(0, -0.08, 0.44);
    hip.add(knee);
    cap(0.095, 0.3, M.pants, knee, [0, -0.2, 0.04], { x: -0.15 });
    rbox(knee, 0.22, 0.13, 0.38, 0.05, M.shoe, 0, -0.38, 0.12);
    box(knee, 0.23, 0.035, 0.39, M.sole, 0, -0.45, 0.12, false);
    legs.push({ hip, knee, side: s });
  }
  for (const g of [torso, head, stickGroup, ...arms.flatMap((a) => [a.shoulder, a.elbow]), ...legs.flatMap((l) => [l.hip, l.knee])]) mergeChildren(g);
  return { person, torso, head, arms, legs, stickGroup };
}

// ---------- silla de oficina ----------
// El cojín y el respaldo van del color del equipo; el marco depende de la silla comprada en la tienda.
const FABRIC = [0x1f5aa0, 0xa32a2a];
export function makeChair(team, skin) {
  if (skin && skin.model && chairModelMaker) {
    const c = chairModelMaker(team, skin.model);
    if (c) return { chair: c, wheels: [] };
  }
  const T = TEAM[team];
  skin = skin || { frame: 0x161b22, metal: 0x4a5560 };
  const frame = mat(skin.frame, 0.5, skin.metalness ? skin.metalness * 0.6 : 0.1);
  const metal = skin.emissive ? new THREE.MeshStandardMaterial({ color: skin.metal, emissive: skin.emissive, emissiveIntensity: 0.9, roughness: 0.3 }) : mat(skin.metal, 0.25, skin.metalness || 0.8);
  const fabric = mat(FABRIC[team], 0.85);
  const fabricDark = mat(team === 0 ? 0x173f70 : 0x6e1c1c, 0.9);
  const chair = new THREE.Group();
  cyl(chair, 0.13, 0.16, 0.12, 12, metal, 0, 0.26, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const dx = Math.cos(a), dz = Math.sin(a);
    const leg = rbox(chair, 0.62, 0.07, 0.1, 0.03, frame, dx * 0.32, 0.24, dz * 0.32);
    leg.rotation.y = -a;
    box(chair, 0.06, 0.1, 0.08, metal, dx * 0.6, 0.17, dz * 0.6);
    const w = cyl(chair, 0.075, 0.075, 0.07, 12, M.black, dx * 0.6, 0.09, dz * 0.6 + 0.03);
    w.rotation.x = Math.PI / 2; w.rotation.z = Math.PI / 2;
  }
  cyl(chair, 0.06, 0.06, 0.42, 12, M.steel, 0, 0.5, 0);
  cyl(chair, 0.09, 0.1, 0.18, 12, frame, 0, 0.38, 0);
  rbox(chair, 0.98, 0.1, 0.9, 0.04, frame, 0, 0.78, 0);
  const seat = rbox(chair, 1.0, 0.16, 0.94, 0.08, fabric, 0, 0.9, 0.02);
  seat.rotation.x = 0.04;
  const back = new THREE.Group();
  back.position.set(0, 1.46, -0.43);
  back.rotation.x = -0.1;
  chair.add(back);
  rbox(back, 0.98, 1.0, 0.12, 0.05, frame, 0, 0, -0.03);
  rbox(back, 0.92, 0.94, 0.14, 0.08, fabric, 0, 0, 0.02);
  for (const s of [-1, 1]) box(back, 0.06, 0.86, 0.02, T.accent, s * 0.3, 0, 0.095, false);
  rbox(back, 0.58, 0.24, 0.14, 0.07, fabricDark, 0, 0.62, 0.02);
  box(chair, 0.1, 0.5, 0.06, metal, 0, 1.05, -0.47);
  for (const s of [-1, 1]) {
    box(chair, 0.07, 0.42, 0.07, metal, s * 0.52, 1.08, -0.08);
    rbox(chair, 0.14, 0.07, 0.46, 0.03, frame, s * 0.52, 1.32, 0.02);
  }
  mergeChildren(back);
  mergeChildren(chair);
  return { chair, wheels: [] };
}

// las sillas 3D propias se registran desde assets.js (evita dependencia circular)
let chairModelMaker = null;
export function setChairModelMaker(f) { chairModelMaker = f; }

// ---------- balones ----------
export function makeBalls(parent) {
  const g = new THREE.Group();
  parent.add(g);

  // Balón de fútbol: 12 pentágonos negros sobre esfera blanca (colores por vértice)
  const sGeo = new THREE.SphereGeometry(0.42, 40, 28);
  const phi = (1 + Math.sqrt(5)) / 2;
  const ico = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]].map((v) => new THREE.Vector3(...v).normalize());
  const cols = [], pv = sGeo.attributes.position, n = new THREE.Vector3();
  for (let i = 0; i < pv.count; i++) {
    n.fromBufferAttribute(pv, i).normalize();
    let best = -1;
    for (const v of ico) best = Math.max(best, n.dot(v));
    const ang = Math.acos(Math.min(1, best));
    const c = ang < 0.31 ? 0.06 : (ang < 0.335 ? 0.4 : 0.96);
    cols.push(c, c, c);
  }
  sGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  const soccer = new THREE.Mesh(sGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }));
  soccer.castShadow = true;
  g.add(soccer);

  const basket = new THREE.Mesh(new THREE.SphereGeometry(0.38, 32, 22), new THREE.MeshStandardMaterial({ map: makeBasketballTexture(), roughness: 0.75 }));
  basket.castShadow = true;
  g.add(basket);

  // Voleibol: 18 paneles (6 grupos de 3 franjas)
  const vGeo = new THREE.SphereGeometry(0.39, 36, 26);
  const vcols = [], vp = vGeo.attributes.position;
  const palette = [[0.97, 0.97, 0.95], [0.12, 0.33, 0.85], [0.98, 0.8, 0.1]];
  for (let i = 0; i < vp.count; i++) {
    n.fromBufferAttribute(vp, i).normalize();
    const a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    const ax = a.indexOf(Math.max(...a));
    const other = [n.x, n.y, n.z][(ax + 1) % 3] / (a[ax] + 1e-6);
    const band = other < -0.33 ? 0 : (other > 0.33 ? 2 : 1);
    const c = palette[(band + ax) % 3];
    vcols.push(...c);
  }
  vGeo.setAttribute("color", new THREE.Float32BufferAttribute(vcols, 3));
  const volley = new THREE.Mesh(vGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }));
  volley.castShadow = true;
  g.add(volley);

  const puckTop = new THREE.MeshStandardMaterial({ map: makePuckTexture(), roughness: 0.3, metalness: 0.2 });
  const puckSide = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.35, metalness: 0.3 });
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 28), [puckSide, puckTop, puckTop]);
  puck.castShadow = true;
  g.add(puck);

  // balonmano: paneles rojo, blanco y azul
  const hGeo = new THREE.SphereGeometry(0.36, 30, 22);
  const hc = [], hp = hGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    n.fromBufferAttribute(hp, i).normalize();
    const band = Math.floor((Math.atan2(n.z, n.x) + Math.PI) / (Math.PI / 3) + n.y * 1.5) % 3;
    hc.push(...[[0.86, 0.15, 0.2], [0.97, 0.97, 0.95], [0.15, 0.35, 0.8]][(band + 3) % 3]);
  }
  hGeo.setAttribute("color", new THREE.Float32BufferAttribute(hc, 3));
  const hand = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  hand.castShadow = true; g.add(hand);

  // quemado: pelota de goma roja con franja
  const dodge = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.36, 26, 18), new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.45 }), dodge, 0, 0, 0);
  const st = mesh(new THREE.TorusGeometry(0.362, 0.03, 6, 28), M.white, dodge, 0, 0, 0, false);
  st.rotation.x = Math.PI / 2;
  g.add(dodge);

  // bola de bolos
  const bowl = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.42, 28, 20), new THREE.MeshStandardMaterial({ color: 0x1b2a6b, roughness: 0.15, metalness: 0.3 }), bowl, 0, 0, 0);
  for (const [hx, hy] of [[-0.1, 0.36], [0.1, 0.36], [0, 0.22]]) { const h = mesh(new THREE.CircleGeometry(0.055, 10), M.black, bowl, hx, hy, 0.0, false); h.position.z = Math.sqrt(Math.max(0, 0.42 * 0.42 - hx * hx - hy * hy)) + 0.002; }
  g.add(bowl);

  return { group: g, soccer, basket, volley, puck, hand, dodge, bowl };
}

// ---------- carrito de gavetas (voleibol) ----------
export function makeCart(scene) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const body = new THREE.Group(); root.add(body);
  const mk = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, transparent: true, opacity: 1 });
  const steel = mk(0x9aaab8, 0.32, 0.72), drawer = mk(0x3b4d5e, 0.45, 0.45), handle = mk(0x182028, 0.4, 0.6), wheel = mk(0x161b22, 0.65, 0.2), paper = mk(0xf4f6f0, 0.7, 0.05), folder = mk(0xe0a938, 0.65, 0.05), warn = mk(0xffbe0b, 0.5, 0.1);
  const materials = [steel, drawer, handle, wheel, paper, folder, warn];
  box(body, 1.08, 0.07, 1.38, steel, 0, 0.78, 0);
  box(body, 1.02, 0.72, 1.32, steel, 0, 0.41, 0);
  for (const [d, dy] of [0.63, 0.41, 0.19].entries()) {
    const pull = d === 0 ? 0.06 : 0;
    for (const sz of [1, -1]) {
      box(body, 0.92, 0.17, 0.04, drawer, 0, dy, sz * (0.67 + (sz > 0 ? pull : 0)));
      box(body, 0.34, 0.03, 0.04, handle, 0, dy + 0.03, sz * (0.7 + (sz > 0 ? pull : 0)));
    }
  }
  box(body, 1.04, 0.05, 0.05, warn, 0, 0.05, 0.69);
  box(body, 1.04, 0.05, 0.05, warn, 0, 0.05, -0.69);
  const s1 = box(body, 0.38, 0.025, 0.28, paper, -0.2, 0.825, 0.15); s1.rotation.y = 0.22;
  const s2 = box(body, 0.36, 0.03, 0.26, folder, 0.22, 0.83, -0.18); s2.rotation.y = -0.35;
  box(body, 0.04, 0.24, 0.86, handle, 0.57, 0.91, 0);
  const swivels = [], rollers = [];
  for (const [wx, wz] of [[-0.44, -0.54], [0.44, -0.54], [-0.44, 0.54], [0.44, 0.54]]) {
    const sw = new THREE.Group(); sw.position.set(wx, -0.13, wz); body.add(sw);
    box(sw, 0.09, 0.08, 0.09, handle, 0, 0.08, 0);
    const r = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.085, 14), wheel, sw, 0, 0, 0);
    r.rotation.z = Math.PI / 2;
    swivels.push(sw); rollers.push(r);
  }
  return { root, body, swivels, rollers, setOpacity(a) { for (const m of materials) m.opacity = Math.max(0, Math.min(1, a)); } };
}

// ---------- estructuras de cada deporte ----------
export function buildGoalFrame(parent, x, side, widthZ, heightY, depthX, color) {
  const g = new THREE.Group(); g.position.set(x, -0.28, 0); parent.add(g);
  const postMat = mat(color, 0.3, 0.3);
  const outX = side * depthX, r = 0.08;
  cyl(g, r, r, heightY, 10, postMat, 0, heightY / 2, -widthZ);
  cyl(g, r, r, heightY, 10, postMat, 0, heightY / 2, widthZ);
  const bar = cyl(g, r, r, widthZ * 2 + r * 2, 10, postMat, 0, heightY, 0); bar.rotation.x = Math.PI / 2;
  box(g, Math.abs(outX), r * 1.5, r * 1.5, postMat, outX / 2, r, -widthZ);
  box(g, Math.abs(outX), r * 1.5, r * 1.5, postMat, outX / 2, r, widthZ);
  box(g, Math.abs(outX) * 0.75, r * 1.4, r * 1.4, postMat, outX * 0.375, heightY, -widthZ);
  box(g, Math.abs(outX) * 0.75, r * 1.4, r * 1.4, postMat, outX * 0.375, heightY, widthZ);
  box(g, r * 1.5, r * 1.5, widthZ * 2, postMat, outX, r, 0);
  box(g, r * 1.5, r * 1.5, widthZ * 2, postMat, outX * 0.75, heightY, 0);
  for (const z of [-widthZ, widthZ]) {
    const len = Math.hypot(outX * 0.25, heightY);
    const bp = box(g, r * 1.4, len, r * 1.4, postMat, outX * 0.875, heightY / 2, z);
    bp.rotation.z = side * Math.atan2(outX * 0.25, heightY);
  }
  const pts = [];
  for (let z = -widthZ; z <= widthZ + 0.01; z += 0.24) {
    pts.push(new THREE.Vector3(0, heightY, z), new THREE.Vector3(outX * 0.75, heightY, z));
    pts.push(new THREE.Vector3(outX * 0.75, heightY, z), new THREE.Vector3(outX, r, z));
  }
  for (const z of [-widthZ, widthZ]) for (let y = r; y <= heightY + 0.01; y += 0.22) {
    pts.push(new THREE.Vector3(0, y, z), new THREE.Vector3(THREE.MathUtils.lerp(outX, outX * 0.75, y / heightY), y, z));
  }
  for (let y = r; y <= heightY + 0.01; y += 0.22) {
    const bx = THREE.MathUtils.lerp(outX, outX * 0.75, y / heightY);
    pts.push(new THREE.Vector3(bx, y, -widthZ), new THREE.Vector3(bx, y, widthZ));
  }
  const net = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe6f0ef, transparent: true, opacity: 0.5 }));
  g.add(net);
  return { group: g, net };
}

export function buildHoop(parent, x, side) {
  const g = new THREE.Group(); g.position.set(x, -0.28, 0); parent.add(g);
  const outX = side * 1.15, hoopX = -side * 0.88, rimY = 2.95, rimRadius = 0.66;
  const pole = mat(0x23313d, 0.4, 0.6);
  rbox(g, 0.28, 3.9, 0.28, 0.05, pole, outX, 1.95, 0);
  rbox(g, 0.9, 0.5, 1.4, 0.08, mat(0x1d4e89, 0.6), outX + side * 0.2, 0.25, 0); // base acolchada
  const arm = box(g, Math.abs(outX) + 0.3, 0.2, 0.2, pole, outX / 2 - side * 0.1, 3.45, 0); arm.rotation.z = side * 0.15;
  const boardX = -side * 0.12;
  box(g, 0.08, 1.45, 2.3, new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.4 }), boardX, 3.48, 0, false);
  box(g, 0.11, 0.07, 2.36, M.white, boardX, 4.2, 0);
  box(g, 0.11, 0.07, 2.36, M.white, boardX, 2.76, 0);
  box(g, 0.11, 1.45, 0.07, M.white, boardX, 3.48, -1.15);
  box(g, 0.11, 1.45, 0.07, M.white, boardX, 3.48, 1.15);
  const orange = mat(0xff5722, 0.4, 0.3);
  const sqX = boardX - side * 0.045;
  box(g, 0.02, 0.05, 0.76, orange, sqX, 3.55, 0); box(g, 0.02, 0.05, 0.76, orange, sqX, 3.02, 0);
  box(g, 0.02, 0.54, 0.05, orange, sqX, 3.28, -0.36); box(g, 0.02, 0.54, 0.05, orange, sqX, 3.28, 0.36);
  box(g, 0.28, 0.08, 0.18, orange, (boardX + hoopX) / 2 + side * 0.18, rimY, 0);
  const rim = mesh(new THREE.TorusGeometry(rimRadius, 0.042, 10, 36), orange, g, hoopX, rimY, 0); rim.rotation.x = Math.PI / 2;
  const netGroup = new THREE.Group(); netGroup.position.set(hoopX, rimY, 0); g.add(netGroup);
  const pts = [], segs = 16;
  for (let i = 0; i < segs; i++) {
    const a1 = (i / segs) * Math.PI * 2, a2 = ((i + 1) / segs) * Math.PI * 2, am = (a1 + a2) / 2;
    const top = (a) => new THREE.Vector3(Math.cos(a) * (rimRadius - 0.02), 0, Math.sin(a) * (rimRadius - 0.02));
    const mid = new THREE.Vector3(Math.cos(am) * rimRadius * 0.74, -0.32, Math.sin(am) * rimRadius * 0.74);
    const bot = new THREE.Vector3(Math.cos(a1) * rimRadius * 0.55, -0.66, Math.sin(a1) * rimRadius * 0.55);
    pts.push(top(a1), mid, top(a2), mid, mid, bot);
  }
  netGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })));
  return { side, x: x + hoopX, y: -0.28 + rimY, z: 0, boardX: x + boardX, radius: rimRadius, netGroup, swishTimer: 0 };
}

export const VOLLEY_NET_TOP = 2.45;
export const VOLLEY_NET_BOTTOM = 1.15;
export function buildVolleyNet(parent) {
  const g = new THREE.Group(); g.position.set(0, -0.28, 0); parent.add(g);
  const halfZ = 10.4;
  for (const sz of [-halfZ, halfZ]) {
    cyl(g, 0.11, 0.13, 3.05, 12, M.steel, 0, 1.52, sz);
    cyl(g, 0.3, 0.34, 0.16, 16, M.black, 0, 0.08, sz);
  }
  box(g, 0.08, 0.12, halfZ * 2, M.white, 0, VOLLEY_NET_TOP + 0.28, 0);
  box(g, 0.06, 0.07, halfZ * 2, M.white, 0, VOLLEY_NET_BOTTOM + 0.28, 0);
  for (const sz of [-9.8, 9.8]) {
    const ant = new THREE.Group(); ant.position.set(0, VOLLEY_NET_TOP + 0.55, sz); g.add(ant);
    for (let i = 0; i < 9; i++) cyl(ant, 0.025, 0.025, 0.2, 6, i % 2 ? M.white : mat(0xe63946, 0.4), 0, -0.9 + i * 0.205, 0, false);
  }
  const pts = [], y0 = VOLLEY_NET_BOTTOM + 0.28, y1 = VOLLEY_NET_TOP + 0.28;
  for (let z = -halfZ; z <= halfZ + 0.01; z += 0.22) pts.push(new THREE.Vector3(0, y0, z), new THREE.Vector3(0, y1, z));
  for (let y = y0; y <= y1 + 0.01; y += 0.2) pts.push(new THREE.Vector3(0, y, -halfZ), new THREE.Vector3(0, y, halfZ));
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.7 })));
  return g;
}

// ---------- accesorios (tamaño 1 = radio de la cabeza; mirando a +z) ----------
export const ACCESSORIES = [
  { id: "gorra", slot: "cabeza", name: "Gorra", price: 800, icon: "🧢", desc: "Gorra deportiva con visera" },
  { id: "casco", slot: "cabeza", name: "Casco de Obra", price: 1200, icon: "⛑️", desc: "Seguridad industrial ante todo" },
  { id: "audifonos", slot: "cabeza", name: "Audífonos", price: 1500, icon: "🎧", desc: "Para no oír al jefe" },
  { id: "vaquero", slot: "cabeza", name: "Sombrero Vaquero", price: 2200, icon: "🤠", desc: "El sheriff de la oficina" },
  { id: "corona", slot: "cabeza", name: "Corona", price: 5000, icon: "👑", desc: "El rey del departamento" },
  { id: "lentes", slot: "cara", name: "Lentes de Sol", price: 900, icon: "🕶️", desc: "Demasiado cool para trabajar" },
  { id: "nerd", slot: "cara", name: "Lentes de Contador", price: 700, icon: "🤓", desc: "Revisa cada número" },
  { id: "bigote", slot: "cara", name: "Bigote", price: 1100, icon: "🥸", desc: "Bigote de gerente de los 80" },
  { id: "corbata", slot: "cuello", name: "Corbata Roja", price: 600, icon: "👔", desc: "Para el lunes de reuniones" },
  { id: "corbatin", slot: "cuello", name: "Corbatín", price: 900, icon: "🎀", desc: "Elegante hasta en la cancha" },
  { id: "medalla", slot: "cuello", name: "Medalla de Oro", price: 3000, icon: "🥇", desc: "Empleado del mes" },
];
export function makeAccessory(id) {
  const g = new THREE.Group();
  const M2 = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); k.castShadow = true; g.add(k); return k; };
  if (id === "gorra") {
    const m = M2(0xe63946);
    add(new THREE.SphereGeometry(1.04, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 0.12, 0);
    add(new THREE.CylinderGeometry(0.75, 0.75, 0.07, 20, 1, false, -Math.PI / 2, Math.PI), m, 0, 0.15, 0.55, 0.12, 0, 0).scale.set(1, 1, 1.1);
    add(new THREE.SphereGeometry(0.12, 8, 6), M2(0xffffff), 0, 1.15, 0);
  } else if (id === "casco") {
    const m = M2(0xffc300, { roughness: 0.3 });
    add(new THREE.SphereGeometry(1.08, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 0.15, 0);
    add(new THREE.CylinderGeometry(1.3, 1.3, 0.08, 24), m, 0, 0.15, 0.08);
    add(new THREE.BoxGeometry(0.18, 0.2, 2.0), m, 0, 0.98, 0, 0, 0, 0);
  } else if (id === "audifonos") {
    const m = M2(0x1f1f24, { roughness: 0.35 }), cup = M2(0x58b4fa, { roughness: 0.3 });
    add(new THREE.TorusGeometry(1.08, 0.09, 8, 24, Math.PI), m, 0, 0.05, 0);
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16), cup, s * 1.05, -0.05, 0, 0, 0, Math.PI / 2);
  } else if (id === "vaquero") {
    const m = M2(0x8b5a2b, { roughness: 0.8 });
    add(new THREE.CylinderGeometry(1.75, 1.75, 0.08, 28), m, 0, 0.42, 0).scale.set(1, 1, 0.9);
    add(new THREE.CylinderGeometry(0.85, 1.0, 0.95, 20), m, 0, 0.85, 0);
    add(new THREE.CylinderGeometry(1.01, 1.01, 0.16, 20), M2(0x2b1a0e), 0, 0.48, 0);
  } else if (id === "corona") {
    const m = M2(0xffd166, { metalness: 0.9, roughness: 0.2, emissive: 0x553300, emissiveIntensity: 0.3 });
    add(new THREE.CylinderGeometry(0.82, 0.86, 0.38, 20, 1, true), m, 0, 0.95, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(new THREE.ConeGeometry(0.16, 0.42, 6), m, Math.sin(a) * 0.82, 1.32, Math.cos(a) * 0.82); add(new THREE.SphereGeometry(0.08, 8, 6), M2(i % 2 ? 0xe63946 : 0x3a86ff, { emissive: i % 2 ? 0x550000 : 0x001a55 }), Math.sin(a) * 0.86, 0.95, Math.cos(a) * 0.86); }
  } else if (id === "lentes" || id === "nerd") {
    const frame = M2(id === "lentes" ? 0x111111 : 0x5a3a1a, { roughness: 0.3 });
    const glass = id === "lentes" ? M2(0x101418, { roughness: 0.05, metalness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.35, roughness: 0.05 });
    for (const s of [-1, 1]) {
      if (id === "lentes") add(new THREE.BoxGeometry(0.5, 0.32, 0.06), glass, s * 0.33, 0.12, 0.98);
      else { add(new THREE.TorusGeometry(0.24, 0.045, 8, 18), frame, s * 0.33, 0.12, 0.98); add(new THREE.CircleGeometry(0.23, 16), glass, s * 0.33, 0.12, 0.985); }
      add(new THREE.BoxGeometry(0.06, 0.06, 0.9), frame, s * 0.86, 0.14, 0.55);
    }
    add(new THREE.BoxGeometry(0.22, 0.06, 0.06), frame, 0, 0.18, 1.0);
  } else if (id === "bigote") {
    const m = M2(0x2b1a0e, { roughness: 0.9 });
    for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.1, 0.32, 4, 8), m, s * 0.2, -0.3, 0.97, 0, 0, s * 1.25);
  } else if (id === "corbata") {
    const m = M2(0xc1121f);
    add(new THREE.BoxGeometry(0.26, 0.2, 0.12), m, 0, 0, 0);
    add(new THREE.ConeGeometry(0.22, 1.3, 4), m, 0, -0.78, 0.05, Math.PI, Math.PI / 4, 0).scale.set(1, 1, 0.35);
  } else if (id === "corbatin") {
    const m = M2(0x111111, { roughness: 0.4 });
    for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.22, 0.42, 4), m, s * 0.2, 0, 0, 0, Math.PI / 4, s * Math.PI / 2).scale.set(1, 1, 0.4);
    add(new THREE.SphereGeometry(0.1, 8, 6), m, 0, 0, 0.03);
  } else if (id === "medalla") {
    const rib = M2(0x2563eb), gold = M2(0xffd166, { metalness: 0.9, roughness: 0.2, emissive: 0x442200, emissiveIntensity: 0.3 });
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.14, 0.75, 0.04), rib, s * 0.25, -0.3, 0, 0, 0, s * 0.45);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 20), gold, 0, -0.72, 0.03, Math.PI / 2, 0, 0);
  }
  return g;
}

// pone los accesorios elegidos ({cabeza, cara, cuello}) a un personaje
export function dressCharacter(ch, acc) {
  if (!acc || !ch) return;
  const ids = ["cabeza", "cara", "cuello"].map((k) => acc[k]).filter((id) => id && ACCESSORIES.find((a) => a.id === id));
  if (!ids.length) return;
  if (ch.custom) {
    const R = ch.custom.headR;
    const head = new THREE.Group(), neck = new THREE.Group();
    head.scale.setScalar(R); neck.scale.setScalar(R);
    for (const id of ids) {
      const slot = ACCESSORIES.find((a) => a.id === id).slot, a = makeAccessory(id);
      if (slot === "cara") a.position.y = -0.3;   // los ojos quedan algo más abajo del centro de la cabeza
      (slot === "cuello" ? neck : head).add(a);
    }
    ch.person.add(head, neck);
    ch.custom.accHead = head.children.length ? head : null;
    ch.custom.accNeck = neck.children.length ? neck : null;
  } else {
    for (const id of ids) {
      const a = makeAccessory(id), slot = ACCESSORIES.find((x) => x.id === id).slot;
      a.scale.setScalar(0.29);
      if (slot === "cuello") { a.position.set(0, 0.66, 0.27); ch.torso.add(a); }
      else { a.position.set(0, 0.34, 0.02); ch.head.add(a); }
    }
  }
}
