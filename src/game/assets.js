// Personajes 3D propios (Mixamo). Se cargan desde public/personajes y public/animaciones,
// que aparecen listados en public/modelos.json (se genera solo al compilar).
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

import { setChairModelMaker } from "./models.js";
const fbx = new FBXLoader();
const gltf = new GLTFLoader();
const STAND_HEIGHT = 3.4; // altura del personaje de pie en unidades del juego
const HIPS_ON_SEAT = 0.1; // altura de la cadera sobre el punto de apoyo (encima del cojín)

export const assets = {
  ready: false,
  chars: [],          // plantillas de personaje
  chairs: [],         // sillas 3D propias (public/sillas)
  chairPromise: null,
  getChair(id) { return this.chairs.find((c) => c.id === id) || null; },
  // las sillas se cargan siempre (aunque se usen los muñecos clásicos)
  loadChairs() {
    if (this.chairPromise) return this.chairPromise;
    this.chairPromise = (async () => {
      try {
        const res = await fetch("./modelos.json", { cache: "no-cache" });
        if (!res.ok) return;
        const m = await res.json();
        for (const info of m.sillas || []) {
          try {
            const { scene } = await loadFile(info.file);
            this.chairs.push(Object.assign(prepareChair(scene), info));
          } catch (e) { console.warn("silla", info.file, e); }
        }
      } catch (e) { console.warn("sillas", e); }
    })();
    return this.chairPromise;
  },
  clips: { idle: null, clap: null, laugh: null, thumbs: null, upset: [], celebrate: [] },
  promise: null,
  getChar(id) { return this.chars.find((c) => c.id === id) || null; },
  load() {
    if (this.promise) return this.promise;
    this.promise = (async () => {
      this.loadChairs();
      try {
        const res = await fetch("./modelos.json", { cache: "no-cache" });
        if (!res.ok) return;
        const m = await res.json();
        // animaciones primero (la de sentado sirve para colocar al personaje en la silla)
        for (const url of m.animaciones || []) {
          try {
            const { animations } = await loadFile(url);
            if (!animations || !animations.length) continue;
            const clip = animations[0];
            const name = url.split("/").pop().toLowerCase();
            clip.name = name;
            lockRoot(clip);
            const c = this.clips;
            if (/idle/.test(name)) c.idle = c.idle || clip;
            else if (/thumb/.test(name)) c.thumbs = clip;
            else if (/clap/.test(name)) { c.clap = clip; c.celebrate.push(clip); }
            else if (/laugh/.test(name)) { c.laugh = clip; c.celebrate.push(clip); }
            else if (/disapprov|angry|yell|sad|defeat|upset|enojo|triste/.test(name)) c.upset.push(clip);
            else c.celebrate.push(clip);
          } catch (e) { console.warn("animación", url, e); }
        }
        for (const entry of m.personajes || []) {
          const info = typeof entry === "string" ? { file: entry, id: entry.split("/").pop().replace(/\.\w+$/, "").toLowerCase(), nombre: entry.split("/").pop().replace(/\.\w+$/, ""), precio: 0 } : entry;
          try {
            const { scene, animations } = await loadFile(info.file);
            if (!this.clips.idle && animations && animations.length && /idle|sit/i.test(animations[0].name)) { this.clips.idle = animations[0]; lockRoot(this.clips.idle); }
            this.chars.push(Object.assign(prepare(scene, this.clips.idle), info));
          } catch (e) { console.warn("personaje", info.file, e); }
        }
      } catch (e) { console.warn("modelos", e); }
      await this.chairPromise;
      this.ready = true;
    })();
    return this.promise;
  },
};

async function loadFile(url) {
  if (/\.fbx$/i.test(url)) {
    const obj = await fbx.loadAsync(url);
    return { scene: obj, animations: obj.animations };
  }
  const g = await gltf.loadAsync(url);
  return { scene: g.scene, animations: g.animations };
}

// quita el desplazamiento horizontal de la cadera para que no se salga de la silla
function lockRoot(clip) {
  for (const t of clip.tracks) {
    if (!/\.position$/i.test(t.name)) continue;
    const k = boneKey(t.name.replace(/\.position$/i, ""));
    if (k !== "" && k !== "hips" && k !== "pelvis") continue;
    const v = t.values, x0 = v[0], z0 = v[2];
    for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
  }
}

// nombres de huesos de Mixamo, 3ds Max Biped y Blender llevados a un nombre común
const boneKey = (n) => n.replace(/^(mixamorig\d*|bip0*1?|biped|armature)[\s:_|]*/i, "").replace(/[\s:_.|-]/g, "").toLowerCase();
const ALIAS = {
  hips: ["hips", "pelvis", "hip"],
  spine: ["spine"], spine1: ["spine1", "spine2", "chest"],
  head: ["head"], headtop_end: ["headtopend", "headnub", "headend", "headtop"],
  rightarm: ["rightarm", "rupperarm", "upperarmr", "rightupperarm"],
  leftarm: ["leftarm", "lupperarm", "upperarml", "leftupperarm"],
  rightforearm: ["rightforearm", "rforearm", "forearmr", "lowerarmr"],
  leftforearm: ["leftforearm", "lforearm", "forearml", "lowerarml"],
  rightupleg: ["rightupleg", "rthigh", "thighr", "upperlegr", "rightthigh"],
  leftupleg: ["leftupleg", "lthigh", "thighl", "upperlegl", "leftthigh"],
  rightleg: ["rightleg", "rcalf", "calfr", "lowerlegr", "shinr", "rightcalf"],
  leftleg: ["leftleg", "lcalf", "calfl", "lowerlegl", "shinl", "leftcalf"],
};
export function findBones(root) {
  const raw = {};
  root.traverse((o) => { if (o.isBone || o.type === "Bone") { const k = boneKey(o.name); if (k && !raw[k]) raw[k] = o; } });
  const b = {};
  for (const [name, list] of Object.entries(ALIAS)) for (const a of list) if (raw[a]) { b[name] = raw[a]; break; }
  return b;
}

function prepare(src, idle) {
  src.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((m) => { if (m.map) m.map.colorSpace = THREE.SRGBColorSpace; if (m.shininess !== undefined) m.shininess = 8; });
    }
  });
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const h = Math.max(0.001, box.max.y - box.min.y);
  const scale = STAND_HEIGHT / h;
  // dónde queda la cadera cuando está sentado
  const probe = SkeletonUtils.clone(src);
  const holder = new THREE.Group();
  holder.scale.setScalar(scale);
  holder.add(probe);
  const bones = findBones(probe);
  const off = new THREE.Vector3();
  if (idle && bones.hips) {
    const mx = new THREE.AnimationMixer(probe);
    mx.clipAction(idle).play();
    mx.update(0.01);
  } else if (bones.hips) sitStatic(bones, null);
  holder.updateMatrixWorld(true);
  if (bones.hips) {
    const hp = bones.hips.getWorldPosition(new THREE.Vector3());
    off.set(-hp.x, -hp.y, -hp.z);
  } else off.set(0, -h * scale * 0.5, 0);
  return { src, scale, off, hasIdle: !!idle };
}

// postura sentada hecha a mano si no hay animación de sentado
const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
function sitStatic(b, root) {
  rotBone(b.rightupleg, AX, -Math.PI / 2, root); rotBone(b.leftupleg, AX, -Math.PI / 2, root);
  rotBone(b.rightleg, AX, Math.PI / 2, root); rotBone(b.leftleg, AX, Math.PI / 2, root);
  rotBone(b.rightarm, AZ, Math.PI * 0.42, root); rotBone(b.leftarm, AZ, -Math.PI * 0.42, root);
}

// gira un hueso alrededor de un eje expresado en el espacio del personaje
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3();
export function rotBone(bone, axis, angle, root) {
  if (!bone || !angle) return;
  if (bone.parent) bone.parent.updateWorldMatrix(true, false);
  _v.copy(axis);
  if (root) _v.applyQuaternion(root.getWorldQuaternion(_q2));
  const pq = bone.parent ? bone.parent.getWorldQuaternion(_q) : _q.identity();
  _v.applyQuaternion(pq.invert()).normalize();
  bone.quaternion.premultiply(_q2.setFromAxisAngle(_v, angle));
}

// crea un personaje listo para el juego (misma forma que makeCharacter)
// materiales con un leve brillo del color del equipo (para distinguir equipos sin gorras)
const teamMats = new Map();
function tintFor(m, teamHex) {
  const k = m.uuid + "|" + teamHex;
  if (!teamMats.has(k)) {
    const c = m.clone();
    if (c.emissive) { c.emissive = new THREE.Color(teamHex); c.emissiveIntensity = 0.22; }
    teamMats.set(k, c);
  }
  return teamMats.get(k);
}

export function makeCustomCharacter(team, charId, teamHex) {
  const tpl = assets.getChar(charId) || assets.chars[0];
  const person = new THREE.Group();
  person.position.set(0, 1.02, 0.05);
  const holder = new THREE.Group();
  holder.scale.setScalar(tpl.scale);
  holder.position.set(tpl.off.x, tpl.off.y + 0.08, tpl.off.z);
  person.add(holder);
  const model = SkeletonUtils.clone(tpl.src);
  holder.add(model);
  const bones = findBones(model);
  const bind = new Map();
  model.traverse((o) => { if (o.isBone) bind.set(o, o.quaternion.clone()); });


  // palo de hockey en la mano
  const stickGroup = new THREE.Group();
  stickGroup.position.set(0.28, 0.4, 0.4);
  const wood = new THREE.MeshStandardMaterial({ color: 0xc9965b, roughness: 0.5 }), tape = new THREE.MeshStandardMaterial({ color: 0x1a1f24, roughness: 0.8 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.35, 0.055), wood); shaft.position.set(0, -0.15, 0.25); shaft.rotation.x = 0.65;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.44), tape); blade.position.set(0, -0.74, 0.78); blade.rotation.y = 0.22;
  stickGroup.add(shaft, blade);
  stickGroup.visible = false;
  person.add(stickGroup);

  // "articulaciones" de mentira: el juego les pone ángulos y aquí se pasan a los huesos
  const fake = () => new THREE.Object3D();
  const torso = fake(), head = fake();
  const arms = [-1, 1].map((s) => ({ shoulder: fake(), elbow: fake(), side: s }));
  const legs = [-1, 1].map((s) => ({ hip: fake(), knee: fake(), side: s }));

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const C = assets.clips;
  let idleA = null;
  if (C.idle) { idleA = mixer.clipAction(C.idle); idleA.play(); idleA.time = Math.random() * C.idle.duration; }
  const custom = { model, holder, bones, bind, mixer, idleA, actions, cur: null, curEnd: 0, hasIdle: !!C.idle, fitted: false };
  return { person, torso, head, arms, legs, stickGroup, custom };
}

// reproduce una animación corta (celebrar, enojarse, emote) y vuelve a la de sentado
export function playCustomClip(c, clip, now) {
  if (!c || !clip || !c.idleA) return;
  let a = c.actions[clip.name];
  if (!a) { a = c.mixer.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; c.actions[clip.name] = a; }
  if (c.cur && c.cur !== a) c.cur.fadeOut(0.2);
  a.reset().fadeIn(0.25).play();
  c.idleA.fadeOut(0.25);
  c.cur = a;
  c.curEnd = now + Math.min(clip.duration, 3.2);
}

const AY = new THREE.Vector3(0, 1, 0);
export function updateCustom(v, dt, now, state) {
  const c = v.custom;
  if (!c) return;
  if (c.cur && now >= c.curEnd) { c.cur.fadeOut(0.35); c.idleA.reset().fadeIn(0.35).play(); c.cur = null; }
  if (c.hasIdle) c.mixer.update(dt);
  else { for (const [b, q] of c.bind) b.quaternion.copy(q); sitStatic(c.bones, c.holder); }
  const b = c.bones, r = c.holder;
  // la primera vez: medir dónde quedó la cadera y subir/bajar al personaje para que quede sentado sobre el cojín
  if (!c.fitted && b.hips && r.parent) {
    r.parent.updateMatrixWorld(true);
    const hp = r.parent.worldToLocal(b.hips.getWorldPosition(new THREE.Vector3()));
    r.position.y += HIPS_ON_SEAT - hp.y;
    r.position.z += 0.02 - hp.z;
    r.position.x -= hp.x;
    c.fitY = r.position.y;
    c.fitted = true;
  }
  // al correr a buscar la silla se pone de pie
  c.stand = THREE.MathUtils.lerp(c.stand || 0, state === "recovering" ? 1 : 0, Math.min(1, dt * 8));
  if (c.fitted) r.position.y = c.fitY + c.stand * 0.75;
  r.updateMatrixWorld(true);
  // torso y cabeza
  rotBone(b.spine, AX, v.torso.rotation.x * 0.8, r);
  rotBone(b.spine1 || b.spine, AY, v.torso.rotation.y, r);
  rotBone(b.head, AY, v.head.rotation.y, r);
  // brazos: ángulo negativo = hacia delante/arriba
  const armR = v.arms[1].shoulder.rotation.x, armL = v.arms[0].shoulder.rotation.x;
  rotBone(b.rightarm, AX, (armR + 0.3) * 0.85, r);
  rotBone(b.leftarm, AX, (armL + 0.3) * 0.85, r);
  rotBone(b.rightforearm, AX, v.arms[1].elbow.rotation.x * 0.8, r);
  rotBone(b.leftforearm, AX, v.arms[0].elbow.rotation.x * 0.8, r);
  // piernas: patada y carrera
  const legR = v.legs[1].hip.rotation.x, legL = v.legs[0].hip.rotation.x;
  const st = c.stand || 0;
  rotBone(b.rightupleg, AX, legR * 0.7 + st * Math.PI * 0.45, r);
  rotBone(b.leftupleg, AX, legL * 0.7 + st * Math.PI * 0.45, r);
  rotBone(b.rightleg, AX, legR * 0.9 * (1 - st) - st * Math.PI * 0.4 + (st > 0.5 ? Math.max(0, -legR) * 0.8 : 0), r);
  rotBone(b.leftleg, AX, legL * 0.9 * (1 - st) - st * Math.PI * 0.4 + (st > 0.5 ? Math.max(0, -legL) * 0.8 : 0), r);
}

// ---------- sillas propias ----------
// Acomoda cualquier silla: la gira para que el respaldo quede atrás, la escala para que el
// cojín quede a la altura del personaje y tiñe la tela con el color de cada equipo.
const SEAT_TOP = 0.98;          // altura del cojín en el juego
const FLOOR_Y = -0.28;          // altura del piso de la cancha
const TEAM_TINT = [0x2f78c6, 0xc83a3a];
function prepareChair(model) {
  const holder = new THREE.Group();
  holder.add(model);
  holder.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(model, true), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
  // el respaldo es la parte más alta: su dirección dice dónde está "atrás"
  const v = new THREE.Vector3(), m = new THREE.Vector3(); let n = 0;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y > bb.min.y + sz.y * 0.8) { m.add(v); n++; } }
  });
  if (n) {
    m.divideScalar(n);
    const rot = Math.PI - Math.atan2(m.x - c.x, m.z - c.z);
    holder.rotation.y = Math.round(rot / (Math.PI / 2)) * (Math.PI / 2);
    holder.updateMatrixWorld(true);
  }
  bb = new THREE.Box3().setFromObject(holder, true); sz = bb.getSize(new THREE.Vector3()); c = bb.getCenter(new THREE.Vector3());
  // altura del cojín: rayos hacia abajo un poco delante del centro
  const rc = new THREE.Raycaster(), hits = [];
  let seatMat = null;
  for (const fx of [-0.15, 0, 0.15]) for (const fz of [0.05, 0.15, 0.25]) {
    rc.set(new THREE.Vector3(c.x + fx * sz.x, bb.max.y + 1, c.z + fz * sz.z), new THREE.Vector3(0, -1, 0));
    const h = rc.intersectObject(holder, true).find((h) => h.point.y < bb.min.y + sz.y * 0.75);
    if (h) {
      hits.push(h.point.y - bb.min.y);
      if (fx === 0 && fz === 0.15) { const mt = h.object.material; seatMat = Array.isArray(mt) ? mt[(h.face && h.face.materialIndex) || 0] : mt; }
    }
  }
  hits.sort((a, b) => a - b);
  const seat = hits.length ? hits[Math.floor(hits.length / 2)] : sz.y * 0.45;
  const k = (SEAT_TOP - FLOOR_Y) / Math.max(seat, 1e-6);
  const root = new THREE.Group();
  holder.scale.setScalar(k);
  holder.position.set(-c.x * k, -bb.min.y * k + FLOOR_Y, -c.z * k);
  root.add(holder);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { template: root, seatMat };
}
export function makeModelChair(team, id) {
  const t = assets.getChair(id);
  if (!t) return null;
  const chair = t.template.clone(true);
  // materiales propios por silla; la tela del asiento toma el color del equipo
  const tint = new THREE.Color(TEAM_TINT[team]);
  chair.traverse((o) => {
    if (!o.isMesh) return;
    const fix = (mt) => {
      const c = mt.clone();
      if (mt === t.seatMat && c.color) c.color.lerp(tint, 0.7);
      return c;
    };
    o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
  });
  return chair;
}
setChairModelMaker(makeModelChair);
