// Personajes 3D propios (Mixamo). Se cargan desde public/personajes y public/animaciones,
// que aparecen listados en public/modelos.json (se genera solo al compilar).
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

import { setChairModelMaker } from "./models.js";
// las texturas que el FBX trae con rutas de otra computadora se buscan junto a los personajes
const texManager = new THREE.LoadingManager();
texManager.setURLModifier((url) => {
  if (/^(data|blob):/i.test(url) || !/\.(png|jpe?g|tga|bmp|webp)$/i.test(url)) return url;
  return "./personajes/" + url.split(/[\\/]/).pop();
});
let texPending = 0, texWait = [];
texManager.onStart = () => {};
texManager.itemStart = ((f) => (u) => { texPending++; f(u); })(texManager.itemStart.bind(texManager));
texManager.itemEnd = ((f) => (u) => { texPending--; f(u); if (texPending <= 0) { texWait.forEach((r) => r()); texWait = []; } })(texManager.itemEnd.bind(texManager));
texManager.itemError = ((f) => (u) => { f(u); })(texManager.itemError.bind(texManager));
const texturesSettled = () => (texPending <= 0 ? Promise.resolve() : Promise.race([new Promise((r) => texWait.push(r)), new Promise((r) => setTimeout(r, 6000))]));
// si una textura no existe, se quita para que el personaje no salga negro
function dropMissingMaps(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.map && !(m.map.image && (m.map.image.width || m.map.image.videoWidth))) {
        m.map = null;
        if (m.color && m.color.getHex() === 0x000000) m.color.setHex(0xbfc6cf);
        m.needsUpdate = true;
      }
    }
  });
}
const fbx = new FBXLoader(texManager);
const gltf = new GLTFLoader();
const STAND_HEIGHT = 3.4; // altura del personaje de pie en unidades del juego
const HIPS_ON_SEAT = 0.1; // altura de la cadera sobre el punto de apoyo (encima del cojín)

export const assets = {
  ready: false,
  chars: [],          // plantillas de personaje
  chairs: [],         // sillas 3D propias (public/sillas)
  chairPromise: null,
  getChair(id) { return this.chairs.find((c) => c.id === id) || null; },
  // paquetes de animaciones de pie (boxeo, almohadas…): nombre del archivo -> animación
  packs: {}, packData: {},
  loadPack(name) {
    if (this.packs[name]) return this.packs[name];
    this.packs[name] = (async () => {
      const out = {};
      try {
        const res = await fetch("./modelos.json", { cache: "no-cache" });
        const m = await res.json();
        for (const url of (m.paquetes && m.paquetes[name]) || []) {
          try {
            const { scene, animations } = await loadFile(url);
            if (!animations || !animations.length) continue;
            const clip = animations[0];
            clip.name = name + ":" + url.split("/").pop().replace(/\.[a-z]+$/i, "").toLowerCase();
            clip.userData = { rig: scene };
            lockRoot(clip);
            out[clip.name.split(":")[1]] = clip;
          } catch (e) { console.warn("anim", url, e); }
        }
      } catch (e) { console.warn("paquete", name, e); }
      this.packData[name] = out;
      return out;
    })();
    return this.packs[name];
  },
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
  clips: { idle: null, clap: null, laugh: null, thumbs: null, run: null, upset: [], celebrate: [] },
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
            const { scene: aScene, animations } = await loadFile(url);
            if (!animations || !animations.length) continue;
            if (!this.animRig && aScene) this.animRig = aScene;
            const clip = animations[0];
            const name = url.split("/").pop().toLowerCase();
            clip.name = name;
            clip.userData = { rig: aScene };   // esqueleto de la animación (para adaptarla a otros)
            lockRoot(clip);
            const c = this.clips;
            if (/run|correr|corre|jog|sprint/.test(name)) c.run = c.run || clip;
            else if (/idle/.test(name)) c.idle = c.idle || clip;
            else if (/thumb/.test(name)) c.thumbs = clip;
            else if (/clap/.test(name)) { c.clap = clip; c.celebrate.push(clip); }
            else if (/laugh/.test(name)) { c.laugh = clip; c.celebrate.push(clip); }
            else if (/disapprov|angry|yell|sad|defeat|upset|enojo|triste/.test(name)) c.upset.push(clip);
            else c.celebrate.push(clip);
          } catch (e) { console.warn("animación", url, e); }
        }
        const pending = [];
        for (const entry of m.personajes || []) {
          const info = typeof entry === "string" ? { file: entry, id: entry.split("/").pop().replace(/\.\w+$/, "").toLowerCase(), nombre: entry.split("/").pop().replace(/\.\w+$/, ""), precio: 0 } : entry;
          try {
            const { scene, animations } = await loadFile(info.file);
            if (!this.clips.idle && animations && animations.length && /idle|sit/i.test(animations[0].name)) { this.clips.idle = animations[0]; lockRoot(this.clips.idle); }
            // el primer personaje que encaja con las animaciones sirve de molde para adaptarlas a los demás
            if (!this.srcRig && this.clips.idle && clipFits(this.clips.idle, scene)) this.srcRig = SkeletonUtils.clone(scene);
            pending.push({ scene, info });
          } catch (e) { console.warn("personaje", info.file, e); }
        }
        await texturesSettled();
        for (const { scene } of pending) dropMissingMaps(scene);
        // si ningún personaje encaja, se usa el esqueleto que viene dentro de la animación
        if (!this.srcRig && this.animRig) this.srcRig = this.animRig;
        for (const { scene, info } of pending) {
          try {
            const clips = clipsFor(scene, this.srcRig);
            this.chars.push(Object.assign(prepare(scene, clips ? clips.idle : this.clips.idle), info, { clips }));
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
// esqueleto completo con nombres comunes (para pasar animaciones de un esqueleto a otro)
const side = (l, r) => ({ l, r });
const CANON = {
  hips: ["hips", "pelvis", "hip"], spine: ["spine"], spine1: ["spine1"], spine2: ["spine2", "chest"], neck: ["neck", "neck1"], head: ["head"],
};
for (const [k, [L, R]] of Object.entries({
  shoulder: [["leftshoulder", "lclavicle", "shoulderl", "claviclel"], ["rightshoulder", "rclavicle", "shoulderr", "clavicler"]],
  arm: [["leftarm", "lupperarm", "upperarml", "leftupperarm"], ["rightarm", "rupperarm", "upperarmr", "rightupperarm"]],
  forearm: [["leftforearm", "lforearm", "forearml", "lowerarml"], ["rightforearm", "rforearm", "forearmr", "lowerarmr"]],
  hand: [["lefthand", "lhand", "handl"], ["righthand", "rhand", "handr"]],
  upleg: [["leftupleg", "lthigh", "thighl", "upperlegl", "leftthigh"], ["rightupleg", "rthigh", "thighr", "upperlegr", "rightthigh"]],
  leg: [["leftleg", "lcalf", "calfl", "shinl", "lowerlegl", "leftcalf"], ["rightleg", "rcalf", "calfr", "shinr", "lowerlegr", "rightcalf"]],
  foot: [["leftfoot", "lfoot", "footl"], ["rightfoot", "rfoot", "footr"]],
  toe: [["lefttoebase", "ltoe0", "toel", "toebasel", "lefttoe"], ["righttoebase", "rtoe0", "toer", "toebaser", "righttoe"]],
})) { CANON["l" + k] = L; CANON["r" + k] = R; }
export function canonBones(root) {
  const raw = {};
  root.traverse((o) => { if (o.isBone || o.type === "Bone") { const k = boneKey(o.name); if (k && !raw[k]) raw[k] = o; } });
  const b = {};
  for (const [name, list] of Object.entries(CANON)) for (const a of list) if (raw[a]) { b[name] = raw[a]; break; }
  // esqueleto de Blender (Rigify): "spine" es la cadera y spine.001… sube hasta la cabeza
  if (!raw.hips && !raw.pelvis && raw.spine && raw.spine003) {
    b.hips = raw.spine; b.spine = raw.spine001; b.spine1 = raw.spine002; b.spine2 = raw.spine003;
    b.neck = raw.spine004 || b.neck; b.head = raw.spine006 || raw.spine005 || b.head;
  }
  for (const k of Object.keys(b)) if (!b[k]) delete b[k];
  return b;
}
export function findBones(root) {
  const c = canonBones(root);
  return {
    hips: c.hips, spine: c.spine, spine1: c.spine1 || c.spine2, head: c.head,
    rightarm: c.rarm, leftarm: c.larm, rightforearm: c.rforearm, leftforearm: c.lforearm,
    rightupleg: c.rupleg, leftupleg: c.lupleg, rightleg: c.rleg, leftleg: c.lleg,
  };
}

// ¿la animación usa los mismos nombres de huesos que este personaje?
export function clipFits(clip, root) {
  const names = new Set();
  root.traverse((o) => names.add(o.name));
  const tr = clip.tracks.filter((t) => /\.quaternion$/.test(t.name));
  if (!tr.length) return true;
  const ok = tr.filter((t) => names.has(t.name.replace(/\.quaternion$/, ""))).length;
  return ok / tr.length > 0.5;
}
// Pasa una animación de un esqueleto (src, en pose T) a otro (dst, en pose T) comparando
// las rotaciones de cada hueso en el espacio del personaje. Se calcula una sola vez al cargar.
export function retargetClip(clip, src, dst) {
  const S = canonBones(src), D = canonBones(dst);
  const depth = (o) => { let d = 0; for (let p = o.parent; p; p = p.parent) d++; return d; };
  const keys = Object.keys(D).filter((k) => S[k]).sort((a, b) => depth(D[a]) - depth(D[b]));
  if (keys.length < 6) return null;
  src.updateMatrixWorld(true); dst.updateMatrixWorld(true);
  const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
  const S0i = {}, D0 = {}, Drest = {};
  for (const k of keys) { S0i[k] = wq(S[k]).invert(); D0[k] = wq(D[k]); Drest[k] = D[k].quaternion.clone(); }
  // si un esqueleto está en pose A y el otro en pose T, alinear la dirección de cada hueso en reposo
  const CHILD = { spine: "spine1", spine1: "spine2", neck: "head" };
  for (const sd of ["l", "r"]) Object.assign(CHILD, { [sd + "shoulder"]: sd + "arm", [sd + "arm"]: sd + "forearm", [sd + "forearm"]: sd + "hand", [sd + "upleg"]: sd + "leg", [sd + "leg"]: sd + "foot" });
  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  for (const k of keys) {
    const ch = CHILD[k];
    if (!ch || !S[ch] || !D[ch]) continue;
    const ds = wp(S[ch]).sub(wp(S[k])), dd = wp(D[ch]).sub(wp(D[k]));
    if (ds.lengthSq() < 1e-10 || dd.lengthSq() < 1e-10) continue;
    D0[k] = new THREE.Quaternion().setFromUnitVectors(dd.normalize(), ds.normalize()).multiply(D0[k]);
  }
  const srcRest = [];
  src.traverse((o) => { if (o.isBone || o.type === "Bone") srcRest.push([o, o.quaternion.clone(), o.position.clone()]); });
  const mixer = new THREE.AnimationMixer(src);
  mixer.clipAction(clip).play();
  const fps = 30, n = Math.max(2, Math.ceil(clip.duration * fps) + 1);
  const times = new Float32Array(n), vals = {};
  for (const k of keys) vals[k] = new Float32Array(n * 4);
  const pw = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const t = Math.min(clip.duration, i / fps);
    times[i] = t;
    mixer.setTime(t);
    src.updateMatrixWorld(true);
    for (const k of keys) {
      const want = wq(S[k]).multiply(S0i[k]).multiply(D0[k]);
      const b = D[k];
      if (b.parent) { b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(pw); } else pw.identity();
      b.quaternion.copy(pw.invert().multiply(want));
      b.updateMatrixWorld(true);
      b.quaternion.toArray(vals[k], i * 4);
    }
  }
  mixer.stopAllAction(); mixer.uncacheRoot(src);
  for (const [o, q, p] of srcRest) { o.quaternion.copy(q); o.position.copy(p); }
  for (const k of keys) D[k].quaternion.copy(Drest[k]);
  src.updateMatrixWorld(true); dst.updateMatrixWorld(true);
  const tracks = keys.map((k) => new THREE.QuaternionKeyframeTrack(D[k].name + ".quaternion", times, vals[k]));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}
// copia de las animaciones adaptadas a este personaje (si su esqueleto es distinto)
function clipsFor(scene, src) {
  const C = assets.clips;
  const all = [C.idle, C.clap, C.laugh, C.thumbs, C.run, ...C.upset, ...C.celebrate].filter(Boolean);
  if (!all.length || all.every((c) => clipFits(c, scene))) return null;
  const dst = SkeletonUtils.clone(scene);
  const map = new Map();
  const one = (c) => {
    if (!c) return null;
    if (!map.has(c)) {
      let r = null;
      if (clipFits(c, scene)) r = c;   // mismo esqueleto: se usa tal cual
      else {
        // molde: un personaje con el mismo esqueleto de la animación, o el esqueleto que trae el archivo
        const from = src && clipFits(c, src) ? src : c.userData && c.userData.rig ? SkeletonUtils.clone(c.userData.rig) : null;
        try { r = from ? retargetClip(c, from, dst) : null; } catch (e) { console.warn("retarget", e); }
      }
      map.set(c, r);
    }
    return map.get(c);
  };
  const out = { idle: one(C.idle), clap: one(C.clap), laugh: one(C.laugh), thumbs: one(C.thumbs), run: one(C.run), upset: C.upset.map(one).filter(Boolean), celebrate: C.celebrate.map(one).filter(Boolean) };
  if (!out.idle) return null;
  out.byName = {};
  for (const c of map.values()) if (c) out.byName[c.name] = c;
  return out;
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
  // tamaño de la cabeza (para ponerle accesorios)
  // se miden los vértices de la cabeza (de la base del cráneo hacia arriba) en pose de reposo
  let headR = 0.24, headOff = { x: 0, y: 0.24, z: 0 };
  const cbh = canonBones(src);
  if (cbh.head) {
    src.updateMatrixWorld(true);
    const hp = cbh.head.getWorldPosition(new THREE.Vector3());
    const v = new THREE.Vector3(), lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    src.traverse((o) => {
      if (!o.isMesh) return;
      const pa = o.geometry.attributes.position;
      for (let i = 0; i < pa.count; i += 2) {
        v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
        if (v.y < hp.y || Math.abs(v.x - hp.x) > (box.max.y - hp.y) * 1.2) continue;
        lo.min(v); hi.max(v);
      }
    });
    if (hi.y > hp.y) {
      const hh = (hi.y - hp.y) * scale, hd = (hi.z - lo.z) * scale, hw = (hi.x - lo.x) * scale;
      headR = THREE.MathUtils.clamp(Math.max(hh / 2, hd / 2, hw / 2) * 0.92, 0.12, 0.45);
      headOff = { x: ((lo.x + hi.x) / 2 - hp.x) * scale, y: hh / 2, z: ((lo.z + hi.z) / 2 - hp.z) * scale };
    }
  }
  return { src, scale, off, hasIdle: !!idle, headR, headOff };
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
  const C = tpl.clips || assets.clips;
  let idleA = null;
  if (C.idle) { idleA = mixer.clipAction(C.idle); idleA.play(); idleA.time = Math.random() * C.idle.duration; }
  let runA = null;
  if (C.run && idleA) { runA = mixer.clipAction(C.run); runA.setEffectiveWeight(0); runA.play(); }
  const cb = canonBones(model);
  const custom = { tpl, headR: tpl.headR || 0.24, headOff: tpl.headOff || { x: 0, y: 0.24, z: 0 }, accHead: null, accNeck: null, model, holder, bones, bind, mixer, idleA, runA, runW: 0, lift: 0, feet: [cb.lfoot, cb.rfoot].filter(Boolean), head: cb.head, neck: cb.neck || cb.spine2, actions, cur: null, curEnd: 0, hasIdle: !!C.idle, fitted: false, clips: tpl.clips };
  return { person, torso, head, arms, legs, stickGroup, custom };
}

// reproduce una animación corta (celebrar, enojarse, emote) y vuelve a la de sentado
export function playCustomClip(c, clip, now) {
  if (!c || !clip || !c.idleA) return;
  if (c.clips) { clip = c.clips.byName[clip.name]; if (!clip) return; }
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
  if (c.external) {
    c.mixer.update(dt);
    const r = c.holder;
    if (!c.fitted) { c.fitY = 0; c.fitted = true; r.position.set(0, 0, 0); }
    r.position.y = c.fitY + c.lift;
    r.updateMatrixWorld(true);
    if (c.feet.length && r.parent) {
      let low = Infinity;
      for (const f of [...c.feet, c.head, c.bones.hips]) if (f) low = Math.min(low, r.parent.worldToLocal(f.getWorldPosition(new THREE.Vector3())).y - (f === c.head ? 0.15 : f === c.bones.hips ? 0.12 : 0));
      const floorL = r.parent.worldToLocal(new THREE.Vector3(0, FLOOR_Y + 0.03, 0)).y;
      // solo se sube/baja según el pie más bajo, sin pegarse al piso en los saltos de la animación
      c.lift = THREE.MathUtils.lerp(c.lift, c.lift + (floorL - low), Math.min(1, dt * (c.groundFast ? 30 : 12)));
    }
    followAccessories(c, v);
    return;
  }
  if (c.cur && now >= c.curEnd) { c.cur.fadeOut(0.35); c.idleA.reset().fadeIn(0.35).play(); c.cur = null; }
  // correr: cuando se cae y va a buscar la silla
  if (c.runA) {
    c.runW = THREE.MathUtils.lerp(c.runW, state === "recovering" ? 1 : 0, Math.min(1, dt * 7));
    c.runA.setEffectiveWeight(c.runW);
    if (!c.cur) c.idleA.setEffectiveWeight(1 - c.runW);
  }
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
  followAccessories(c, v);
  const runW = c.runA ? c.runW : 0;
  c.stand = THREE.MathUtils.lerp(c.stand || 0, state === "recovering" && !c.runA ? 1 : 0, Math.min(1, dt * 8));
  if (c.fitted) r.position.y = c.fitY + c.stand * 0.75 + c.lift;
  r.updateMatrixWorld(true);
  // con la animación de correr: apoyar los pies en el piso
  if (c.runA && c.feet.length && r.parent) {
    let low = Infinity;
    for (const f of c.feet) low = Math.min(low, r.parent.worldToLocal(f.getWorldPosition(new THREE.Vector3())).y);
    const floorL = r.parent.worldToLocal(new THREE.Vector3(0, FLOOR_Y + 0.04, 0)).y;
    const want = runW > 0.05 ? c.lift + (floorL - low) * runW : 0;
    c.lift = THREE.MathUtils.lerp(c.lift, want, Math.min(1, dt * 10));
    if (runW > 0.6) return;   // la animación manda: sin poses inventadas encima
  }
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

// los accesorios siguen la cabeza y el cuello del personaje (en el espacio de la persona)
const _hv = new THREE.Vector3();
function followAccessories(c, v) {
  if (!c.accHead && !c.accNeck) return;
  const P = v.person;
  P.updateMatrixWorld(true);
  const o = c.headOff;
  if (c.accHead && c.head) { P.worldToLocal(c.head.getWorldPosition(_hv)); c.accHead.position.set(_hv.x + o.x, _hv.y + o.y, _hv.z + o.z); }
  if (c.accNeck && c.head) { P.worldToLocal(c.head.getWorldPosition(_hv)); c.accNeck.position.set(_hv.x + o.x, _hv.y - c.headR * 0.5, _hv.z + o.z + c.headR * 0.95); }
}

// animación lista para el esqueleto de este personaje (se adapta una vez y se guarda)
export function clipFor(c, clip) {
  if (!c || !clip) return null;
  if (clipFits(clip, c.model)) return clip;
  const tpl = c.tpl;
  if (!tpl) return null;
  tpl._rt = tpl._rt || new Map();
  if (!tpl._rt.has(clip)) {
    let r = null;
    try {
      const from = assets.srcRig && clipFits(clip, assets.srcRig) ? assets.srcRig : clip.userData && clip.userData.rig ? SkeletonUtils.clone(clip.userData.rig) : null;
      if (from) r = retargetClip(clip, from, SkeletonUtils.clone(tpl.src));
    } catch (e) { console.warn("retarget", e); }
    tpl._rt.set(clip, r);
  }
  return tpl._rt.get(clip);
}
// modo "de pie": otro sistema maneja las animaciones; aquí solo se apoyan los pies en el piso
export function setStanding(v, on) {
  const c = v.custom; if (!c) return;
  c.external = on;
  if (on) { if (c.idleA) c.idleA.stop(); if (c.runA) c.runA.stop(); for (const a of Object.values(c.actions || {})) a.stop && a.stop(); c.cur = null; }
}
