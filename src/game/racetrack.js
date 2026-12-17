// Pista grande para la Carrera de sillas: circuito cerrado con horquillas, chicanas,
// curvas en S, turbos en el piso y obstáculos. La cámara sigue al jugador desde atrás.
import * as THREE from "three";

export const TRACK_W = 7.2;      // ancho de la pista
export const LAPS = 1;
const FLOOR = -0.28;
// trazado (x, z); se suaviza con una curva Catmull-Rom cerrada
// un trazado por escenario (x, z); se suaviza con una curva Catmull-Rom cerrada
export const LAYOUTS = {
  oficina: { name: "Circuito Central", pts: [
    [0, 40], [12, 41], [18, 33], [26, 32], [32, 41], [44, 41], [56, 35], [61, 23], [56, 12], [43, 9], [34, -1], [39, -13],
    [51, -20], [60, -32], [54, -45], [38, -49], [24, -40], [28, -30], [20, -22], [8, -30], [-4, -24], [-16, -33],
    [-26, -47], [-44, -51], [-59, -42], [-61, -27], [-48, -18], [-38, -8], [-48, 1], [-40, 10], [-52, 17], [-60, 30],
    [-48, 41], [-30, 43], [-14, 40]] },
  azotea: { name: "Vuelta a la Azotea", pts: [
    [0, 38], [30, 38], [48, 34], [55, 20], [46, 10], [30, 12], [18, 4], [22, -8], [40, -10], [54, -18], [56, -34],
    [42, -44], [20, -44], [10, -36], [-2, -44], [-20, -44], [-34, -36], [-30, -22], [-16, -16], [-26, -4], [-44, -8],
    [-56, 4], [-54, 22], [-40, 34], [-20, 38]] },
  servidores: { name: "Laberinto de Racks", pts: [
    [0, 36], [16, 36], [22, 28], [16, 20], [24, 12], [38, 14], [46, 24], [56, 22], [58, 6], [48, -4], [36, -2], [28, -12],
    [36, -22], [50, -20], [58, -32], [48, -44], [30, -42], [20, -32], [8, -40], [-8, -40], [-14, -30], [-6, -20], [-12, -10],
    [-26, -14], [-34, -28], [-48, -32], [-58, -20], [-50, -6], [-40, 4], [-52, 14], [-56, 28], [-42, 38], [-26, 30], [-14, 38]] },
  cafeteria: { name: "Ruta del Café", pts: [
    [0, 34], [24, 34], [40, 30], [50, 18], [44, 4], [52, -10], [44, -24], [26, -26], [16, -16], [4, -24], [8, -38],
    [-8, -44], [-26, -38], [-28, -24], [-16, -14], [-30, -4], [-46, -10], [-54, 6], [-46, 22], [-28, 22], [-20, 32]] },
  estacionamiento: { name: "Sótano Derrapes", pts: [
    [0, 40], [40, 40], [56, 32], [58, 18], [44, 14], [20, 16], [10, 8], [18, 0], [44, 0], [58, -8], [58, -26], [44, -32],
    [18, -30], [8, -38], [16, -46], [44, -48], [56, -54], [40, -60], [-20, -60], [-48, -54], [-58, -40], [-46, -30],
    [-20, -30], [-10, -20], [-22, -10], [-48, -10], [-60, 4], [-58, 26], [-42, 38], [-20, 40]] },
  merida: { name: "Subida al Teleférico", pts: [
    [0, 44], [20, 42], [34, 34], [30, 22], [16, 20], [8, 10], [16, 0], [32, 2], [44, 10], [56, 4], [58, -12], [46, -22],
    [32, -18], [22, -28], [30, -40], [46, -42], [54, -54], [36, -62], [12, -56], [4, -44], [-8, -36], [-20, -46], [-38, -50],
    [-52, -40], [-48, -26], [-34, -22], [-30, -8], [-44, -2], [-56, 10], [-52, 28], [-38, 40], [-18, 44]] },
};

const cache = {};
export function trackData(id = "oficina") {
  if (!LAYOUTS[id]) id = "oficina";
  if (cache[id]) return cache[id];
  const CTRL = LAYOUTS[id].pts;
  const curve = new THREE.CatmullRomCurve3(CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
  const len = curve.getLength();
  const N = Math.round(len / 0.8);
  const S = [];
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const p = curve.getPointAt(t), tg = curve.getTangentAt(t);
    S.push({ x: p.x, z: p.z, tx: tg.x, tz: tg.z, nx: tg.z, nz: -tg.x, d: (len * i) / N });
  }
  // curvatura (para turbos en rectas y obstáculos en curvas suaves)
  for (let i = 0; i < N; i++) {
    const a = S[(i - 6 + N) % N], b = S[(i + 6) % N];
    S[i].k = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz));
  }
  // turbos: en rectas; obstáculos: cajas y dispensadores pegados a un lado
  const pads = [], obstacles = [];
  let lastPad = -99;
  for (let i = 30; i < N - 20; i += 3) {
    if (S[i].k < 0.16 && i - lastPad > 55) { pads.push({ i, lat: ((pads.length % 3) - 1) * 2.2 }); lastPad = i; }
  }
  const obsAt = [0.07, 0.13, 0.19, 0.25, 0.31, 0.37, 0.43, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 0.86, 0.92];
  obsAt.forEach((f, k) => {
    const i = Math.round(f * N);
    if (pads.some((p) => Math.abs(p.i - i) < 12)) return;
    const lat = (k % 2 ? 1 : -1) * (1.3 + (k % 3) * 0.6);
    const s = S[i];
    obstacles.push({ i, x: s.x + s.nx * lat, z: s.z + s.nz * lat, r: 0.85, kind: k % 3 });
  });
  for (const p of pads) { const s = S[p.i]; p.x = s.x + s.nx * p.lat; p.z = s.z + s.nz * p.lat; }
  cache[id] = { id, name: LAYOUTS[id].name, S, N, len, pads, obstacles };
  return cache[id];
}

// índice de la muestra más cercana, buscando cerca del último conocido
export function nearestIdx(T, x, z, hint = -1) {
  const { S, N } = T;
  let best = 0, bd = Infinity;
  if (hint >= 0) {
    for (let o = -25; o <= 25; o++) {
      const i = (hint + o + N) % N, s = S[i], d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    if (bd < (TRACK_W * 1.2) ** 2) return best;
  }
  for (let i = 0; i < N; i++) { const s = S[i], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}

// ---------- escenario ----------
function gridTex(base, line) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function asphaltTex() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#3a4048"; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${Math.random() * 0.08})`; g.fillRect(Math.random() * 64, Math.random() * 256, 1.5, 1.5); }
  g.fillStyle = "#ffffffcc"; g.fillRect(30, 0, 4, 120);       // línea central discontinua
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function checkerTex() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#111" : "#fff"; g.fillRect(x * 32, y * 32, 32, 32); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function arrowTex() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#ffbe0b"; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#1a1a1a";
  for (const y of [18, 62]) { g.beginPath(); g.moveTo(20, y + 44); g.lineTo(64, y); g.lineTo(108, y + 44); g.lineTo(88, y + 44); g.lineTo(64, y + 20); g.lineTo(40, y + 44); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildRaceTrack(group, cfg, dyn, id) {
  const T = trackData(id);
  const { S, N, pads, obstacles } = T;
  const W = TRACK_W;
  // piso de la oficina (enorme)
  const floorT = gridTex("#" + new THREE.Color(cfg.groundColor).offsetHSL(0, 0, 0.05).getHexString(), "rgba(0,0,0,0.18)");
  floorT.repeat.set(70, 70);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(300, 0.2, 300), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.95 }));
  ground.position.y = FLOOR - 0.12; ground.receiveShadow = true; group.add(ground);
  // asfalto: cinta a lo largo del trazado
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const s = S[i % N], v = (i * 0.8) / 6;
    pos.push(s.x + s.nx * W / 2, FLOOR + 0.012, s.z + s.nz * W / 2, s.x - s.nx * W / 2, FLOOR + 0.012, s.z - s.nz * W / 2);
    uv.push(0, v, 1, v);
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  rg.setIndex(idx); rg.computeVertexNormals();
  const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.8, side: THREE.DoubleSide }));
  road.receiveShadow = true; group.add(road);
  // bordillos rojo/blanco y paneles de cubículo como muros
  const curbGeo = new THREE.BoxGeometry(0.55, 0.1, 0.84), wallGeo = new THREE.BoxGeometry(0.22, 0.95, 0.86);
  const curbs = new THREE.InstancedMesh(curbGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), N * 2);
  const walls = new THREE.InstancedMesh(wallGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), N * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const wallCol = [new THREE.Color(0x5b6b7a), new THREE.Color(0x4a5866)];
  let wi = 0;
  for (let i = 0; i < N; i++) {
    const s = S[i];
    q.setFromAxisAngle(up, Math.atan2(s.tx, s.tz));
    for (const sd of [1, -1]) {
      const k = i * 2 + (sd > 0 ? 0 : 1);
      m.compose(new THREE.Vector3(s.x + s.nx * sd * (W / 2 + 0.2), FLOOR + 0.05, s.z + s.nz * sd * (W / 2 + 0.2)), q, sc);
      curbs.setMatrixAt(k, m); curbs.setColorAt(k, c.setHex(Math.floor(i / 3) % 2 ? 0xffffff : 0xe63946));
      // muro solo donde no choca con otra parte de la pista
      const wx = s.x + s.nx * sd * (W / 2 + 1.0), wz = s.z + s.nz * sd * (W / 2 + 1.0);
      let clear = true;
      for (let j = 0; j < N; j += 2) { if (Math.abs(j - i) < 12 || Math.abs(j - i) > N - 12) continue; if ((S[j].x - wx) ** 2 + (S[j].z - wz) ** 2 < (W / 2 + 0.6) ** 2) { clear = false; break; } }
      if (!clear) continue;
      m.compose(new THREE.Vector3(wx, FLOOR + 0.47, wz), q, sc);
      walls.setMatrixAt(wi, m); walls.setColorAt(wi, wallCol[Math.floor(i / 2) % 2]); wi++;
    }
  }
  walls.count = wi;
  curbs.receiveShadow = true; walls.castShadow = true; walls.receiveShadow = true;
  group.add(curbs, walls);
  // línea de meta y postes con banderas
  const s0 = S[0];
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6), new THREE.MeshStandardMaterial({ map: checkerTex(), roughness: 0.7 }));
  fin.rotation.x = -Math.PI / 2; fin.rotation.z = -Math.atan2(s0.tx, s0.tz) + Math.PI / 2;
  fin.position.set(s0.x, FLOOR + 0.02, s0.z); group.add(fin);
  for (const sd of [1, -1]) {
    const px = s0.x + s0.nx * sd * (W / 2 + 1.4), pz = s0.z + s0.nz * sd * (W / 2 + 1.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.2, 10), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.3 }));
    pole.position.set(px, FLOOR + 2.1, pz); pole.castShadow = true; group.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshStandardMaterial({ map: checkerTex(), side: THREE.DoubleSide }));
    flag.position.set(px, FLOOR + 3.6, pz); group.add(flag);
    dyn.push((t) => { flag.rotation.y = Math.sin(t * 3 + sd) * 0.35; });
  }
  // turbos en el piso
  const padMat = new THREE.MeshStandardMaterial({ map: arrowTex(), emissive: 0xffaa00, emissiveIntensity: 0.35, roughness: 0.5 });
  for (const p of pads) {
    const s = S[p.i];
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.6), padMat);
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.atan2(s.tx, s.tz) + Math.PI;
    pad.position.set(p.x, FLOOR + 0.025, p.z); group.add(pad);
  }
  dyn.push((t) => { padMat.emissiveIntensity = 0.25 + Math.abs(Math.sin(t * 4)) * 0.45; });
  // obstáculos: cajas de papel, dispensadores de agua y conos
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xc8a06a, roughness: 0.9 });
  const coolMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.4 }), water = new THREE.MeshStandardMaterial({ color: 0x5fb4ff, transparent: true, opacity: 0.75, roughness: 0.1 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.6 });
  for (const o of obstacles) {
    const g = new THREE.Group(); g.position.set(o.x, FLOOR, o.z);
    if (o.kind === 0) { for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.8), boxMat); b.position.set((k - 1) * 0.35, 0.35 + (k === 1 ? 0.7 : 0), (k % 2) * 0.2); b.rotation.y = k * 0.4; b.castShadow = true; g.add(b); } }
    else if (o.kind === 1) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.3, 0.75), coolMat); body.position.y = 0.65; body.castShadow = true; g.add(body);
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.8, 14), water); bottle.position.y = 1.7; g.add(bottle);
    } else for (let k = 0; k < 3; k++) { const cn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 12), coneMat); cn.position.set(Math.cos(k * 2.1) * 0.45, 0.4, Math.sin(k * 2.1) * 0.45); cn.castShadow = true; g.add(cn); }
    group.add(g);
  }
  // decoración fuera de la pista: escritorios, plantas, archivadores
  const deskTop = new THREE.MeshStandardMaterial({ color: 0xb98b5e, roughness: 0.6 }), metal = new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.5, metalness: 0.5 });
  const pot = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7 }), leaf = new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.8 });
  const screen = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, emissive: 0x1d4ed8, emissiveIntensity: 0.6 });
  const deskG = new THREE.BoxGeometry(2.6, 0.12, 1.3), legG = new THREE.BoxGeometry(2.4, 0.75, 1.1), monG = new THREE.BoxGeometry(1.0, 0.65, 0.08);
  const potG = new THREE.CylinderGeometry(0.4, 0.32, 0.6, 12), leafG = new THREE.IcosahedronGeometry(0.75, 0), cabG = new THREE.BoxGeometry(0.9, 1.4, 0.7);
  const items = [];
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 900 && items.length < 140; k++) {
    const x = (rnd() - 0.5) * 120, z = (rnd() - 0.5) * 95;
    let dmin = Infinity;
    for (let j = 0; j < N; j += 3) { const d = (S[j].x - x) ** 2 + (S[j].z - z) ** 2; if (d < dmin) dmin = d; }
    if (dmin < (W / 2 + 3.2) ** 2 || dmin > 22 ** 2) continue;
    if (items.some((it) => (it.x - x) ** 2 + (it.z - z) ** 2 < 9)) continue;
    items.push({ x, z, r: rnd() * Math.PI, t: Math.floor(rnd() * 3) });
  }
  const inst = (geo, mat, list, y, rotY = true) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((it, k) => { m.compose(new THREE.Vector3(it.x, FLOOR + y, it.z), q.setFromAxisAngle(up, rotY ? it.r : 0), sc); im.setMatrixAt(k, m); });
    im.count = list.length; im.castShadow = true; im.receiveShadow = true; group.add(im);
  };
  const desks = items.filter((i) => i.t === 0), plants = items.filter((i) => i.t === 1), cabs = items.filter((i) => i.t === 2);
  inst(deskG, deskTop, desks, 0.8); inst(legG, metal, desks, 0.37);
  inst(monG, screen, desks.map((d) => ({ ...d, x: d.x + Math.sin(d.r) * -0.35, z: d.z + Math.cos(d.r) * -0.35 })), 1.2);
  inst(potG, pot, plants, 0.3); inst(leafG, leaf, plants, 1.15);
  inst(cabG, metal, cabs, 0.7);
  return T;
}
