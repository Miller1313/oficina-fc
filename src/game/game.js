import * as THREE from "three";
import { sfx, vibrate } from "../audio.js";
import { makeCharacter, makeChair, makeBalls, makeCart, buildGoalFrame, buildHoop, buildVolleyNet, VOLLEY_NET_TOP, VOLLEY_NET_BOTTOM, TEAM, mesh, dressCharacter } from "./models.js";
import { buildArena } from "./arenas.js";
import { TRACK_W, LAPS, nearestIdx } from "./racetrack.js";
import { createMode, MODE_SPORTS, MODE_TARGET } from "./modes/index.js";
import { assets, makeCustomCharacter, playCustomClip, updateCustom } from "./assets.js";
import { makeCourtTexture, createBarCanvas, drawBar, makeNameTag, emojiTex } from "./textures.js";

export const SPORTS = {
  football: { name: "FÚTBOL", emoji: "⚽", action: "PATEAR", radius: 0.42, minY: 0.15, desc: "Patea el balón a la portería rival" },
  basketball: { name: "BALONCESTO", emoji: "🏀", action: "LANZAR", radius: 0.38, minY: 0.12, desc: "Roba, dribla y encesta (2 puntos)" },
  hockey: { name: "HOCKEY", emoji: "🏒", action: "DISPARAR", radius: 0.38, minY: -0.19, desc: "Disco sobre hielo de oficina" },
  volleyball: { name: "VOLEIBOL", emoji: "🏐", action: "VOLEAR", radius: 0.39, minY: 0.13, desc: "3 toques, sin doble toque, ¡y cuidado con el carrito!" },
  handball: { name: "BALONMANO", emoji: "🤾", action: "LANZAR", radius: 0.36, minY: 0.12, desc: "Lleva el balón en la mano y lánzalo a la portería" },
  dodgeball: { name: "QUEMADO", emoji: "🎯", action: "LANZAR", radius: 0.36, minY: 0.12, desc: "Quema a los rivales; gana la ronda el último en pie" },
  carrera: { name: "CARRERA", emoji: "🏁", action: "EMBESTIR", radius: 0.4, minY: 0.15, desc: "Pista gigante con chicanas, turbos y obstáculos; empuja a los rivales" },
  bandera: { name: "BANDERA", emoji: "🚩", action: "EMBESTIR", radius: 0.4, minY: 0.15, desc: "Roba la bandera rival y llévala a tu base" },
  bolos: { name: "BOLOS", emoji: "🎳", action: "LANZAR", radius: 0.42, minY: 0.2, desc: "Tumba las papeleras del rival lanzando la bola" },
  royale: { name: "SILLA ROYALE", emoji: "💥", action: "EMBESTIR", radius: 0.4, minY: 0.15, desc: "Sin balón: tumba a todos los rivales para ganar la ronda" },
};
export const RULES = {
  clasico: { name: "CLÁSICO", desc: "Por tiempo, con desempate y muerte súbita" },
  puntos: { name: "A PUNTOS", desc: "Gana el primero en llegar a la meta" },
  caos: { name: "CAOS", desc: "Habilidades más rápidas, bots con poderes y carrito en todo" },
};
export const EMOTES = ["😂", "🔥", "😡", "👏", "😱", "🤝", "💪", "🥱", "🎉", "🥳", "💃", "🕺", "☕", "📎", "🖨️", "💼", "🇻🇪", "🥟", "🤙", "🫡"];
const TARGET = { football: 5, hockey: 5, handball: 7, basketball: 15, volleyball: 11, dodgeball: 5, royale: 5, carrera: 3, bandera: 3, bolos: 15 };
const HELD = ["basketball", "handball", "dodgeball", "bolos"];
Object.assign(SPORTS, MODE_SPORTS);
Object.assign(TARGET, MODE_TARGET);
const NOBALL = ["royale", "carrera", "bandera", ...Object.keys(MODE_SPORTS)];
// eventos aleatorios de oficina (duran unos segundos)
const EVENTS = [
  { id: "apagon", name: "🔦 ¡SE FUE LA LUZ!", sub: "Juega a oscuras", t: 11 },
  { id: "cafe", name: "☕ ¡CAFÉ DERRAMADO!", sub: "El piso resbala", t: 12 },
  { id: "viento", name: "🌬️ ¡AIRE ACONDICIONADO AL MÁXIMO!", sub: "El viento empuja todo", t: 11 },
  { id: "cafeina", name: "⚡ ¡HORA DEL CAFÉ!", sub: "Todos van más rápido", t: 12 },
  { id: "lunes", name: "🌙 ¡GRAVEDAD DE LUNES!", sub: "El balón flota", t: 12 },
  { id: "papeles", name: "📄 ¡LLUVIA DE PAPELES!", sub: "Alguien abrió la ventana", t: 10 },
];
const DASH = ["royale", "carrera", "bandera"];
function pinLayout(t) {
  const out = [], sx = t === 0 ? -1 : 1, x0 = sx * 12.2;
  let k = 0;
  for (let row = 0; row < 3; row++) for (let i = 0; i <= row; i++) out.push({ owner: t, k: k++, x: x0 + sx * row * 1.0, z: (i - row / 2) * 1.05, down: false, fall: 0, fx: 0, fz: 0 });
  return out;
}
const PH = {
  event: ["¡Atención! {name}", "¡Qué caos! {name}", "¡Esto no estaba en la agenda! {name}"],
  start: ["¡Arranca el partido! Que empiece el caos corporativo.", "¡Bienvenidos a Caos Corporativo! Hoy se juega {sport} y las sillas están calientes.", "¡Pita el árbitro! Nadie trabaja hoy, todos a jugar."],
  goal: ["¡GOOOOL de {name}! ¡Qué golazo, mi pana!", "¡Adentro! {name} la clavó en el ángulo.", "¡Gol, gol, gol! {name} no perdona.", "¡Lo hizo {name}! Golazo para el {team}."],
  goalAnon: ["¡Gol del {team}!", "¡Adentro! Punto para el {team}."],
  own: ["¡Autogol! Eso va directo a recursos humanos.", "¡Ay no! Se la metieron en su propio arco."],
  basket: ["¡Canasta de {name}! Suave como café con leche.", "¡Encestó {name}! Eso sí es productividad."],
  triple: ["¡TRIPLE de {name}! ¡Desde la oficina del gerente!", "¡Tremendo triple de {name}!"],
  volley: ["¡Punto para el {team}!", "¡Bola al piso! Punto {team}.", "¡Qué remate! Punto {team}."],
  round: ["¡Ronda para el {team}!", "¡Se acabó la ronda! Gana el {team}."],
  out: ["¡Quemado {name}! A la banca.", "¡Le dieron a {name}! Eso dolió hasta en contabilidad.", "¡{name} quemado!"],
  knock: ["¡{name} se fue al piso! Sin silla no hay trabajo.", "¡Tremendo choque! {name} salió volando.", "¡Derribado {name}!"],
  steal: ["¡Se la robó {name}!", "¡Qué robo de {name}!"],
  cart: ["¡Cuidado, viene el carrito de gavetas sin frenos!"],
  chaos: ["¡{name} desató el caos corporativo!"],
  ot1: ["¡Empate! Nos vamos al desempate, ¡salen los bots!"],
  ot1solo: ["¡Empate! Desempate de un minuto, dos contra dos."],
  golden: ["¡Muerte súbita! El próximo punto se lleva todo."],
  ten: ["¡Quedan diez segundos!", "¡Diez segundos, se acaba!"],
  end: ["¡Se acabó! Gana el {team}, {b} a {r}. ¡Qué partidazo!", "¡Final del expediente! El {team} se lleva la victoria."],
  tie: ["¡Se acabó! Empate."],
  race: ["¡{name} gana la carrera para el {team}!", "¡Primero en cruzar la meta: {name}!"],
  flag: ["¡{name} capturó la bandera! Punto para el {team}.", "¡Bandera capturada por {name}!"],
  strike: ["¡CHUZA! ¡Tumbaron casi todas las papeleras!", "¡Tremenda chuza!"],
  special: ["¡Tiro especial de {name}! ¡Esa iba con fuego!", "¡Qué cañonazo de {name}!", "¡Disparo de fuego de {name}!"],
};
const HOME = [[-5.5, 0], [-10.5, -5.2], [-10.5, 5.2], [5.5, 0], [10.5, -5.2], [10.5, 5.2]];
const ST = { seated: 0, fallen: 1, recovering: 2 };
const STN = ["seated", "fallen", "recovering"];
const MAX_STAB = 100;
const CD_MAX = { turbo: 7.5, magnet: 9.0, chaos: 11.0 };
let TN = ["AZUL", "ROJO"];
const teamName = (t) => "equipo " + (TN[t] || (t === 0 ? "azul" : "rojo")).toLowerCase();
const VOLLEY_HIT_CD = 0.38;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (v) => Math.round(v * 100) / 100;
const lerp = THREE.MathUtils.lerp;
function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; }

export class Game {
  constructor(opts) {
    this.o = opts;
    this.mode = opts.mode; // "solo" | "host" | "client"
    this.isSim = this.mode !== "client";
    this.sport = opts.sport;
    this.meta = SPORTS[this.sport];
    this.minutes = opts.minutes || 3;
    this.diff = opts.difficulty || "normal";
    this.rules = opts.rules || "clasico";
    this.eventsOn = opts.events !== false && !MODE_SPORTS[this.sport];
    this.ev = null; this.evNext = 28 + Math.random() * 14; this.evVis = 0; this.windX = 0; this.windZ = 0;
    this.tn = (opts.teamNames || ["AZUL", "ROJO"]).map((x, i) => (String(x || "").trim().slice(0, 12).toUpperCase() || (i ? "ROJO" : "AZUL")));
    TN = this.tn;
    this.chairSkins = opts.chairSkins || {};
    this.tourLabel = opts.tourLabel || "";
    this.rec = []; this.recT = 0; this.replay = null; this.fireT = 0; this.charge = null; this.actPow = 0;
    this.target = TARGET[this.sport] || 5;
    this.cdMul = this.rules === "caos" ? 0.45 : 1;
    this.half = this.sport === "volleyball" || this.sport === "dodgeball";
    this.lastNarr = -10; this.said10 = {};
    this.passTo = null; this.passT = 0; this.dLive = null;
    this.settings = opts.settings || {};
    this.session = opts.session || null;
    this.hud = opts.hud;
    this.time = 0;
    this.events = [];
    this.eventId = 0;
    this.seenEvents = new Set();
    this.keys = {};
    this.stick = { x: 0, z: 0 };
    this.pending = { act: 0, boost: 0, turbo: 0, magnet: 0, chaos: 0, pass: 0, extra: 0 };
    this.counters = { a: 0, b: 0, t: 0, m: 0, c: 0, p: 0, e: 0, r: 0, x: 0 };
    this.emoteIdx = 0;
    this.snapSeq = 0;
    this.lastSnapSent = 0;
    this.lastInputSent = 0;
    this.lastSnapRecv = performance.now();
    this.destroyed = false;
    this.ended = false;
    this.shake = 0;

    this.setupRenderer();
    this.M = createMode(this);
    this.arena = buildArena(this.scene, opts.arena || "oficina", this.settings.quality, { race: this.sport === "carrera", bare: !!(this.M && this.M.ownWorld) });
    this.track = this.arena.track || null;
    this.applyArenaLights();
    this.setupCourt();
    this.setupObjects();
    this.setupPlayers(opts.roster);
    this.setupInput();

    // estado del partido
    this.blue = 0; this.red = 0;
    this.seconds = this.minutes * 60;
    this.stage = 0;
    this.phase = "SERVE";
    this.phaseTimer = 0;
    this.serveTeam = 0;
    this.server = null;
    this.serveWait = 0;
    this.vTeam = -1; this.vCount = 0; this.vLast = null; this.vLastHit = -10;
    this.ballHolder = null;
    this.stealCd = 0;
    this.lastToucher = null;
    this.ballPos = new THREE.Vector3(0, 0.15, 0);
    this.prevBall = new THREE.Vector3();
    this.ballVel = new THREE.Vector3();
    this.cart = { active: false, fading: false, fade: 0, spawn: 5 + Math.random() * 3, x: 0, z: 10, vx: 0, vz: -9.6, yaw: 0, ang: 0, tiltX: 0, tiltZ: 0, spin: 0, steer: 0, hit: new Set() };
    this.shock = { t: 0, x: 0, z: 0 };

    if (this.isSim) {
      this.resetPositions();
      this.emit("b", { text: `${this.meta.emoji} ${this.meta.name} · ¡A JUGAR!`, d: 1600 });
      this.emit("s", { n: "whistle" });
      this.narrate("start", {}, 2);
    } else {
      this.session.onSnap((s) => this.applySnap(s));
    }
    if (this.mode === "host") this.session.onInput((uid, inp) => this.onRemoteInput(uid, inp));

    this.resize();
    this.lastT = performance.now();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  // ------------------------------------------------------------------ escena
  setupRenderer() {
    const q = this.settings.quality || "media";
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 320);
    this.renderer = new THREE.WebGLRenderer({ antialias: q !== "baja", powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q === "alta" ? 1.75 : q === "media" ? 1.3 : 1));
    this.renderer.shadowMap.enabled = q !== "baja";
    this.renderer.shadowMap.type = q === "alta" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.o.mount.appendChild(this.renderer.domElement);
    this.onResize = () => this.resize();
    addEventListener("resize", this.onResize);
  }

  applyArenaLights() {
    const a = this.arena.cfg, q = this.settings.quality || "media";
    this.scene.background = new THREE.Color(a.bg);
    this.scene.fog = new THREE.Fog(...a.fog);
    this.renderer.toneMappingExposure = a.exposure;
    this.hemiLight = new THREE.HemisphereLight(...a.hemi); this.hemiBase = a.hemi[2];
    this.scene.add(this.hemiLight);
    const key = new THREE.DirectionalLight(a.key[0], a.key[1]);
    key.position.set(...a.key[2]);
    key.castShadow = q !== "baja";
    const sz = q === "alta" ? 2048 : 1024;
    key.shadow.mapSize.set(sz, sz);
    Object.assign(key.shadow.camera, { left: -26, right: 26, top: 19, bottom: -19, near: 1, far: 90 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);
    this.keyLight = key; this.keyBase = a.key[1]; this.rimLight = null; this.keyOff = new THREE.Vector3(...a.key[2]);
    if (this.track) { this.scene.add(key.target); Object.assign(key.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22 }); }
    const rim = new THREE.DirectionalLight(a.rim[0], a.rim[1]); this.rimLight = rim; this.rimBase = a.rim[1];
    rim.position.set(...a.rim[2]);
    this.scene.add(rim);
  }

  setupCourt() {
    this.floorMat = new THREE.MeshStandardMaterial({ map: makeCourtTexture(this.sport), roughness: this.sport === "hockey" ? 0.15 : 0.72, metalness: this.sport === "hockey" ? 0.1 : 0.02 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.24, 22), this.floorMat);
    floor.position.set(0, -0.4, 0);
    floor.receiveShadow = true;
    if (!this.track && !(this.M && this.M.hideFloor)) this.scene.add(floor);

    this.structures = new THREE.Group();
    this.scene.add(this.structures);
    this.hoops = [];
    if (this.sport === "football") {
      buildGoalFrame(this.structures, -17, -1, 2.35, 2.25, 1.65, 0xf4f6f0);
      buildGoalFrame(this.structures, 17, 1, 2.35, 2.25, 1.65, 0xf4f6f0);
    } else if (this.sport === "hockey") {
      buildGoalFrame(this.structures, -17, -1, 1.85, 1.55, 1.25, 0xe63946);
      buildGoalFrame(this.structures, 17, 1, 1.85, 1.55, 1.25, 0xe63946);
    } else if (this.sport === "handball") {
      buildGoalFrame(this.structures, -17, -1, 1.6, 1.65, 1.2, 0xffd166);
      buildGoalFrame(this.structures, 17, 1, 1.6, 1.65, 1.2, 0xffd166);
    } else if (this.sport === "basketball") {
      this.hoops.push(buildHoop(this.structures, -17, -1), buildHoop(this.structures, 17, 1));
    } else if (this.sport === "volleyball") {
      buildVolleyNet(this.structures);
    } else if (this.M) {
      this.M.build();
    } else if (this.sport === "bandera") {
      this.buildFlags();
    } else if (this.sport === "bolos") {
      this.buildPins();
    }
  }

  buildIsland() {
    const g = new THREE.Group(); this.structures.add(g);
    const wood = new THREE.MeshStandardMaterial({ color: 0x8c5a32, roughness: 0.6 }), metal = new THREE.MeshStandardMaterial({ color: 0x34424e, roughness: 0.4, metalness: 0.6 });
    const scr = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 0.7 });
    mesh(new THREE.BoxGeometry(20.4, 1.0, 6.4), metal, g, 0, 0.1, 0);
    mesh(new THREE.BoxGeometry(21, 0.12, 7), wood, g, 0, 0.66, 0);
    for (let x = -8; x <= 8; x += 4) for (const z of [-1.6, 1.6]) {
      mesh(new THREE.BoxGeometry(1.4, 0.85, 0.1), metal, g, x, 1.15, z);
      mesh(new THREE.BoxGeometry(1.25, 0.72, 0.03), scr, g, x, 1.15, z + (z > 0 ? -0.07 : 0.07), false);
    }
    const stripe = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    mesh(new THREE.BoxGeometry(21.2, 0.08, 0.2), stripe, g, 0, 0.62, 3.6, false);
    mesh(new THREE.BoxGeometry(21.2, 0.08, 0.2), stripe, g, 0, 0.62, -3.6, false);
  }
  buildFlags() {
    this.flagObjs = [];
    for (const t of [0, 1]) {
      const hx = t === 0 ? -14.5 : 14.5;
      const base = mesh(new THREE.RingGeometry(1.6, 2.2, 32), new THREE.MeshBasicMaterial({ color: TEAM[t].ring, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), this.structures, hx, -0.25, 0, false);
      base.rotation.x = -Math.PI / 2;
      const g = new THREE.Group(); this.scene.add(g);
      mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.3 }), g, 0, 1.3, 0);
      const cloth = mesh(new THREE.PlaneGeometry(1.4, 0.9, 6, 2), new THREE.MeshStandardMaterial({ color: t === 0 ? 0x2f78c6 : 0xc83a3a, side: THREE.DoubleSide, roughness: 0.7 }), g, 0.72, 2.4, 0);
      this.flagObjs.push({ g, cloth });
    }
    this.flags = [0, 1].map((t) => ({ t, hx: t === 0 ? -14.5 : 14.5, x: t === 0 ? -14.5 : 14.5, z: 0, carrier: null, downT: 0 }));
  }
  buildPins() {
    this.pins = [...pinLayout(0), ...pinLayout(1)];
    const can = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, metalness: 0.6, roughness: 0.35 });
    this.pinObjs = this.pins.map((pn) => {
      const g = new THREE.Group(); g.position.set(pn.x, -0.28, pn.z); this.scene.add(g);
      const body = new THREE.Group(); g.add(body);
      mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.95, 14, 1, true), can, body, 0, 0.48, 0);
      mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.12, 14), new THREE.MeshStandardMaterial({ color: pn.owner === 0 ? 0x2f78c6 : 0xc83a3a }), body, 0, 0.7, 0);
      return { g, body };
    });
    this.pinReset = [0, 0]; this.combo = 0; this.comboT = 0;
  }
  resetPins(t) { for (const pn of this.pins) if (pn.owner === t) { pn.down = false; pn.fall = 0; } }

  // ---- carrera (pista grande)
  simRace(dt) {
    const T = this.track; if (!T) return;
    for (const p of this.players) {
      if (!p.active || p.empty) continue;
      const prev = p.ti ?? 0;
      p.ti = nearestIdx(T, p.cx, p.cz, prev);
      // turbos del piso
      if (p.state === "seated") for (const pd of T.pads) {
        if ((p.cx - pd.x) ** 2 + (p.cz - pd.z) ** 2 < 1.7 * 1.7 && (p.padCd || 0) <= 0) {
          p.boostT = Math.max(p.boostT, 1.3); p.padCd = 1.5;
          const sp = Math.hypot(p.vx, p.vz) || 1, s0 = T.S[p.ti];
          p.vx = s0.tx * Math.max(sp, 9); p.vz = s0.tz * Math.max(sp, 9);
          if (p.human) { this.emit("s", { n: "turbo" }); this.emit("b", { text: "⚡ ¡TURBO!", d: 600, s: 1 }); }
        }
      }
      if (p.padCd > 0) p.padCd -= dt;
      if (this.phase !== "PLAYING") continue;
      // vueltas: pasar por la mitad y luego cruzar la meta hacia adelante
      if (p.ti > T.N * 0.4 && p.ti < T.N * 0.6) p.half = true;
      if (p.half && prev > T.N * 0.85 && p.ti < T.N * 0.15) {
        p.half = false; p.lap = (p.lap || 0) + 1;
        if (p.lap >= LAPS) {
          p.st.goals++; p.goals++; this.lastToucher = p;
          this.narrate("race", { name: p.name, team: teamName(p.team) }, 2);
          this.scorePoint(p.team, 1, null, `🏁 ¡${p.name} GANA LA CARRERA!`);
          return;
        }
        if (p.human) this.emit("b", { text: `🏁 ÚLTIMA VUELTA · ${p.name}`, d: 1200, s: 1 });
      }
    }
  }
  // mantiene la silla dentro de la pista y la hace rebotar en los muros y obstáculos
  trackConstrain(p, which = "c") {
    const T = this.track; if (!T) return;
    const kx = which === "c" ? "cx" : "x", kz = which === "c" ? "cz" : "z";
    const i = nearestIdx(T, p[kx], p[kz], p.ti ?? -1), s0 = T.S[i];
    const dx = p[kx] - s0.x, dz = p[kz] - s0.z;
    const lat = dx * s0.nx + dz * s0.nz, lim = TRACK_W / 2 - 0.45;
    if (Math.abs(lat) > lim) {
      const sg = Math.sign(lat), push = Math.abs(lat) - lim;
      p[kx] -= s0.nx * sg * push; p[kz] -= s0.nz * sg * push;
      const vn = p.vx * s0.nx + p.vz * s0.nz;
      if (vn * sg > 0) { p.vx -= s0.nx * vn * 1.35; p.vz -= s0.nz * vn * 1.35; p.vx *= 0.86; p.vz *= 0.86; if (p.human && Math.abs(vn) > 4) { this.emit("s", { n: "bounce" }); vibrate(15); } }
    }
    for (const o of T.obstacles) {
      const ox = p[kx] - o.x, oz = p[kz] - o.z, d = Math.hypot(ox, oz), r = o.r + 0.55;
      if (d < r && d > 0.001) {
        p[kx] = o.x + (ox / d) * r; p[kz] = o.z + (oz / d) * r;
        const vn = (p.vx * ox + p.vz * oz) / d;
        if (vn < 0) { p.vx -= (ox / d) * vn * 1.6; p.vz -= (oz / d) * vn * 1.6; p.vx *= 0.6; p.vz *= 0.6; if (Math.abs(vn) > 5) { this.emit("s", { n: "crash" }); if (p.human) vibrate(30); } }
      }
    }
  }
  raceProgress(p) { const T = this.track; return T ? (p.lap || 0) * T.N + (p.ti ?? 0) + (p.half ? 0 : p.ti > T.N * 0.6 ? -T.N : 0) : 0; }
  racePos(p) { const ord = this.players.filter((q) => q.active && !q.empty).sort((a, b) => this.raceProgress(b) - this.raceProgress(a)); return ord.indexOf(p) + 1; }
  raceBot(p) {
    const T = this.track; if (!T) return { ax: 0, az: 0, boost: false };
    const i = p.ti ?? nearestIdx(T, p.cx, p.cz);
    const sp = Math.hypot(p.vx, p.vz);
    const look = Math.round(8 + sp * 1.3);
    const s1 = T.S[(i + look) % T.N];
    // carril propio de cada bot y esquivar obstáculos que vienen
    let lat = ((p.idx % 3) - 1) * 1.6;
    for (const o of T.obstacles) {
      const di = (o.i - i + T.N) % T.N;
      if (di > 2 && di < look + 14) { const olat = (o.x - T.S[o.i].x) * T.S[o.i].nx + (o.z - T.S[o.i].z) * T.S[o.i].nz; lat = olat > 0 ? -2.2 : 2.2; }
    }
    // ir por los turbos si están cerca
    for (const pd of T.pads) { const di = (pd.i - i + T.N) % T.N; if (di > 2 && di < 30 && this.botSkill() > 0.9) lat = pd.lat; }
    const tx = s1.x + s1.nx * lat, tz = s1.z + s1.nz * lat;
    const foe = this.players.find((q) => q.active && q.team !== p.team && q.state === "seated" && Math.hypot(q.cx - p.cx, q.cz - p.cz) < 2.4);
    if (foe && p.dashCd <= 0 && Math.random() < 0.04 * this.botSkill()) { p.heading = Math.atan2(foe.cx - p.cx, foe.cz - p.cz); this.performAction(p); }
    const curve = T.S[(i + look) % T.N].k;
    const wantBoost = p.boostCd <= 0 && curve < 0.15 && Math.random() < 0.02 * this.botSkill();
    return this.steer(p, tx, tz, wantBoost, 1.2, 0.3, false);
  }
  drawRaceMap() {
    const T = this.track; if (!T) return;
    if (!this.mapCv) {
      const cv = document.createElement("canvas"); cv.width = 220; cv.height = 170; cv.className = "race-map";
      document.body.appendChild(cv); this.mapCv = cv;
      const xs = T.S.map((s) => s.x), zs = T.S.map((s) => s.z);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const k = Math.min(200 / (x1 - x0), 150 / (z1 - z0));
      this.mapF = (x, z) => [10 + (x - x0) * k + (200 - (x1 - x0) * k) / 2, 10 + (z - z0) * k + (150 - (z1 - z0) * k) / 2];
    }
    const g = this.mapCv.getContext("2d"), F = this.mapF;
    g.clearRect(0, 0, 220, 170);
    g.lineJoin = "round"; g.lineCap = "round";
    g.beginPath(); T.S.forEach((s, i) => { const [x, y] = F(s.x, s.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    g.strokeStyle = "#0009"; g.lineWidth = 10; g.stroke(); g.strokeStyle = "#cfd8e3"; g.lineWidth = 5; g.stroke();
    const [mx, my] = F(T.S[0].x, T.S[0].z); g.fillStyle = "#fff"; g.fillRect(mx - 4, my - 4, 8, 8);
    for (const p of this.players) {
      if (!p.active || p.empty) continue;
      const [x, y] = F(p.cx, p.cz);
      g.beginPath(); g.arc(x, y, p === this.local ? 6 : 4.2, 0, Math.PI * 2);
      g.fillStyle = p.team === 0 ? "#58b4fa" : "#ff6b6b"; g.fill();
      if (p === this.local) { g.lineWidth = 2.5; g.strokeStyle = "#ffd166"; g.stroke(); }
    }
  }
  // ---- bandera
  simFlags(dt) {
    if (this.phase !== "PLAYING") return;
    for (const f of this.flags) {
      const c = f.carrier;
      if (c) {
        if (!c.active || c.state !== "seated") { f.carrier = null; f.downT = 8; this.emit("b", { text: `🚩 ¡${c.name} SOLTÓ LA BANDERA!`, d: 1000, s: 1 }); continue; }
        f.x = c.x; f.z = c.z;
        const home = this.flags[c.team];
        if (Math.hypot(c.x - home.hx, c.z) < 2.3) {
          f.carrier = null; f.x = f.hx; f.z = 0; f.downT = 0;
          c.st.goals++; c.goals++; this.lastToucher = c;
          this.narrate("flag", { name: c.name, team: teamName(c.team) }, 2);
          this.scorePoint(c.team, 1, null, `🚩 ¡${c.name} CAPTURÓ LA BANDERA!`);
          return;
        }
        continue;
      }
      const atHome = Math.abs(f.x - f.hx) < 0.01 && Math.abs(f.z) < 0.01;
      if (!atHome) { f.downT -= dt; if (f.downT <= 0) { f.x = f.hx; f.z = 0; this.emit("b", { text: "🚩 La bandera volvió a su base", d: 900, s: 1 }); } }
      for (const p of this.players) {
        if (!p.active || p.state !== "seated" || Math.hypot(p.x - f.x, p.z - f.z) > 1.4) continue;
        if (p.team !== f.t && !this.flags.some((o) => o.carrier === p)) { f.carrier = p; this.emit("s", { n: "magnet" }); this.emit("b", { text: `🚩 ¡${p.name} TIENE LA BANDERA!`, d: 1000, s: 1, c: p.team }); break; }
        if (p.team === f.t && !atHome) { f.x = f.hx; f.z = 0; f.downT = 0; this.emit("b", { text: `🚩 ${p.name} recuperó su bandera`, d: 900, s: 1 }); break; }
      }
    }
  }
  flagBot(p) {
    const own = this.flags[p.team], en = this.flags[1 - p.team];
    let tx = own.hx * 0.6, tz = (p.slot - 1) * 4, boost = false;
    const mates = this.players.filter((q) => q.active && q.team === p.team && q.state === "seated");
    if (en.carrier === p) { tx = own.hx; tz = 0; boost = p.boostCd <= 0; }
    else if (own.carrier) {
      const c = own.carrier;
      const chasers = mates.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, 2);
      if (chasers.includes(p)) { tx = c.x; tz = c.z; if (Math.hypot(c.x - p.x, c.z - p.z) < 2.8 && p.dashCd <= 0) { p.heading = Math.atan2(c.x - p.x, c.z - p.z); this.performAction(p); } boost = Math.random() < 0.02; }
      else { tx = own.hx * 0.7; tz = c.z * 0.5; }
    } else if (!en.carrier || en.carrier.team !== p.team) {
      const att = mates.slice().sort((a, b) => Math.hypot(a.x - en.x, a.z - en.z) - Math.hypot(b.x - en.x, b.z - en.z))[0];
      if (att === p || (p.slot === 0 && !mates.some((q) => q.human && Math.hypot(q.x - en.x, q.z - en.z) < Math.hypot(p.x - en.x, p.z - en.z)))) { tx = en.x; tz = en.z; }
      else {
        const threat = this.players.filter((q) => q.active && q.team !== p.team && q.state === "seated").sort((a, b) => Math.abs(a.x - own.hx) - Math.abs(b.x - own.hx))[0];
        if (threat && Math.abs(threat.x - own.hx) < 10) { tx = threat.x; tz = threat.z; if (Math.hypot(threat.x - p.x, threat.z - p.z) < 2.6 && p.dashCd <= 0 && Math.random() < 0.06) { p.heading = Math.atan2(threat.x - p.x, threat.z - p.z); this.performAction(p); } }
      }
    } else { const c = en.carrier; tx = c.x - (p.team === 0 ? -2 : 2); tz = c.z + (p.slot - 1) * 2.5; }
    return this.steer(p, clamp(tx, -16, 16), clamp(tz, -9, 9), boost, 1.6, 0.6, false);
  }
  // ---- bolos
  throwBowl(p, m = 1) {
    const foesPins = this.pins.filter((pn) => pn.owner !== p.team && !pn.down);
    const bp = this.ballPos;
    let tx, tz;
    if (foesPins.length) {
      const hx = Math.sin(p.heading), hz = Math.cos(p.heading);
      const t = foesPins.reduce((a, b) => {
        const sa = p.human ? -((a.x - p.x) * hx + (a.z - p.z) * hz) / (Math.hypot(a.x - p.x, a.z - p.z) || 1) : Math.hypot(a.x - p.x, a.z - p.z);
        const sb = p.human ? -((b.x - p.x) * hx + (b.z - p.z) * hz) / (Math.hypot(b.x - p.x, b.z - p.z) || 1) : Math.hypot(b.x - p.x, b.z - p.z);
        return sa < sb ? a : b;
      });
      const spread = (p.human ? 0.6 : 1.6 / this.botSkill()) * (m > 1.5 ? 0.2 : 1);
      tx = t.x; tz = t.z + (Math.random() - 0.5) * spread;
    } else { tx = bp.x + Math.sin(p.heading) * 10; tz = bp.z + Math.cos(p.heading) * 10; }
    const dx = tx - bp.x, dz = tz - bp.z, d = Math.hypot(dx, dz) || 1, sp = 15 * m;
    bp.y = 0.5;
    this.ballVel.set((dx / d) * sp, 0.6, (dz / d) * sp);
    this.ballHolder = null; this.stealCd = 0.35; this.lastToucher = p; p.kick = 0.3;
    this.combo = 0; this.comboT = 1.6;
    this.emit("s", { n: "kick" });
  }
  simPins(dt) {
    for (const t of [0, 1]) if (this.pinReset[t] > 0) { this.pinReset[t] -= dt; if (this.pinReset[t] <= 0) { this.resetPins(t); this.emit("b", { text: "🎳 Papeleras de nuevo en pie", d: 900, s: 1 }); } }
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0 && this.combo >= 4) { this.narrate("strike", {}, 2); this.emit("b", { text: `🎳 ¡CHUZA! ${this.combo} papeleras`, d: 1400 }); this.emit("s", { n: "goal" }); } }
    // empujar sillas fuera de las papeleras
    for (const pn of this.pins) {
      if (pn.down) continue;
      for (const p of this.players) {
        if (!p.active || p.state !== "seated") continue;
        const dx = p.x - pn.x, dz = p.z - pn.z, d = Math.hypot(dx, dz);
        if (d < 0.85 && d > 0.01) { p.x = pn.x + (dx / d) * 0.85; p.z = pn.z + (dz / d) * 0.85; }
      }
    }
    if (this.phase !== "PLAYING" || this.ballHolder) return;
    const bp = this.ballPos, bv = this.ballVel, sp = Math.hypot(bv.x, bv.z);
    if (sp < 3 || bp.y > 1.2) return;
    for (const pn of this.pins) {
      if (pn.down || Math.hypot(bp.x - pn.x, bp.z - pn.z) > 0.62) continue;
      pn.down = true; pn.fx = bv.x / sp; pn.fz = bv.z / sp;
      bv.multiplyScalar(0.82);
      const team = 1 - pn.owner;
      if (team === 0) this.blue++; else this.red++;
      if (this.lastToucher && this.lastToucher.team === team) { this.lastToucher.goals++; this.lastToucher.st.goals++; }
      this.combo++;
      this.emit("s", { n: "crash" });
      if (this.pins.filter((q) => q.owner === pn.owner).every((q) => q.down)) this.pinReset[pn.owner] = 1.4;
      if (this.rules === "puntos" && (team === 0 ? this.blue : this.red) >= this.target) { this.endMatch(); return; }
    }
  }

  setupObjects() {
    const b = makeBalls(this.scene);
    this.ballGroup = b.group;
    b.soccer.visible = this.sport === "football";
    b.basket.visible = this.sport === "basketball";
    b.volley.visible = this.sport === "volleyball";
    b.puck.visible = this.sport === "hockey";
    b.hand.visible = this.sport === "handball";
    b.dodge.visible = this.sport === "dodgeball";
    this.ballShadow = mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x091118, transparent: true, opacity: 0.35, depthWrite: false }), this.scene, 0, -0.265, 0, false);
    this.ballShadow.rotation.x = -Math.PI / 2;
    if (NOBALL.includes(this.sport)) { this.ballGroup.visible = false; this.ballShadow.visible = false; }
    b.bowl.visible = this.sport === "bolos";
    this.serveRing = mesh(new THREE.RingGeometry(0.84, 1.04, 32), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), this.scene, 0, -0.24, 0, false);
    this.serveRing.rotation.x = -Math.PI / 2;
    this.serveRing.visible = false;
    this.shockMesh = mesh(new THREE.RingGeometry(0.4, 0.85, 40), new THREE.MeshBasicMaterial({ color: 0xffbe0b, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), this.scene, 0, -0.2, 0, false);
    this.shockMesh.rotation.x = -Math.PI / 2;
    this.shockVis = 0;
    this.cartObj = makeCart(this.scene);
    this.cartWarn = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex("⚠️"), depthTest: false, depthWrite: false }));
    this.cartWarn.scale.set(1.3, 1.3, 1); this.cartWarn.position.set(0, 2.4, 0); this.cartWarn.renderOrder = 12;
    this.cartObj.root.add(this.cartWarn);
    const FN = 40, fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(FN * 3), 3));
    this.fire = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xff7a1a, size: 0.42, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.fire.frustumCulled = false; this.fire.visible = false; this.fireIdx = 0;
    this.scene.add(this.fire);
    // estelas de sillas (tienda)
    const TN_ = 260, tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(TN_ * 3).fill(-99), 3));
    tg.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(TN_ * 3), 3));
    this.trailPts = new THREE.Points(tg, new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.trailPts.frustumCulled = false; this.trailIdx = 0; this.trailLife = new Float32Array(TN_); this.trailVy = new Float32Array(TN_);
    this.scene.add(this.trailPts);
    // marcador de aterrizaje del balón (voleibol)
    this.landMark = mesh(new THREE.RingGeometry(0.25, 0.45, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), this.scene, 0, -0.25, 0, false);
    this.landMark.rotation.x = -Math.PI / 2;
    this.landMark.visible = false;
    // papeles en el piso
    this.setupLeaves();
    // confeti
    const N = 160;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    this.confetti = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 1, depthWrite: false }));
    this.confetti.visible = false;
    this.confetti.frustumCulled = false;
    this.confettiVel = new Float32Array(N * 3);
    this.confettiT = 0;
    this.scene.add(this.confetti);
  }

  setupLeaves() {
    const LEAF = this.settings.quality === "baja" ? 26 : 52;
    const geo = new THREE.PlaneGeometry(0.32, 0.24); geo.rotateX(-Math.PI / 2);
    this.leafMesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), LEAF);
    this.leafMesh.receiveShadow = true;
    this.scene.add(this.leafMesh);
    this.leaves = [];
    const c = new THREE.Color();
    const tones = this.sport === "football" ? [0xb58938, 0x8f6b29, 0x5c8a3c, 0xf2f0e6] : this.sport === "hockey" ? [0xf4f8fb, 0xdbeafe, 0xe2e8f0, 0xfef9c3] : [0xf7f5eb, 0xebe6d1, 0xfdf8d6, 0xe3dec8];
    for (let i = 0; i < LEAF; i++) {
      this.leaves.push({ x: (Math.random() - 0.5) * 32, y: -0.272, z: (Math.random() - 0.5) * 18.5, vx: 0, vy: 0, vz: 0, rx: 0, ry: Math.random() * 6.28, rz: 0, vrx: 0, vry: 0, vrz: 0, ph: Math.random() * 6.28, sx: 0.75 + Math.random() * 0.55, sz: 0.75 + Math.random() * 0.55 });
      this.leafMesh.setColorAt(i, c.setHex(tones[i % 4]));
    }
    this.leafDummy = new THREE.Object3D();
  }

  setupPlayers(roster) {
    this.players = [];
    roster.forEach((r, i) => {
      const team = i < 3 ? 0 : 1;
      const root = new THREE.Group();
      this.scene.add(root);
      const { chair, wheels } = makeChair(team, r.chairSkin || null);
      this.scene.add(chair);
      const wantClassic = r.char === "clasico" || this.settings.models === "clasico";
      const useCustom = assets.ready && assets.chars.length > 0 && !wantClassic;
      const ch = useCustom ? makeCustomCharacter(team, r.char, team === 0 ? 0x2f78c6 : 0xc83a3a) : makeCharacter(team, i % 3, [10, 7, 4, 9, 8, 11][i]);
      dressCharacter(ch, r.acc);
      root.add(ch.person);
      ch.stickGroup.visible = this.sport === "hockey";
      const isLocal = !!(r.uid && r.uid === this.o.myUid);
      const ring = mesh(new THREE.RingGeometry(0.6, 0.86, 36), new THREE.MeshBasicMaterial({ color: isLocal ? 0xffd166 : TEAM[team].ring, transparent: true, opacity: isLocal ? 0.9 : 0.6, side: THREE.DoubleSide, depthWrite: false }), root, 0, -0.25, 0, false);
      if (isLocal) { const r2 = mesh(new THREE.RingGeometry(0.9, 1.0, 36), new THREE.MeshBasicMaterial({ color: TEAM[team].ring, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }), root, 0, -0.25, 0, false); r2.rotation.x = -Math.PI / 2; }
      ring.rotation.x = -Math.PI / 2;
      // flecha sobre mi jugador
      let arrow = null;
      if (isLocal) {
        arrow = mesh(new THREE.ConeGeometry(0.2, 0.36, 4), new THREE.MeshBasicMaterial({ color: 0xffd166 }), root, 0, 3.75, 0, false);
        arrow.rotation.x = Math.PI;
      }
      const hb = createBarCanvas();
      const bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: hb.tex, depthWrite: false, depthTest: false }));
      bar.scale.set(1.6, 0.25, 1); bar.position.set(0, 2.62, 0); bar.renderOrder = 10;
      root.add(bar);
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeNameTag(r.name, team, isLocal, !r.human), depthWrite: false, depthTest: false }));
      tag.scale.set(2.2, 0.55, 1); tag.position.set(0, 3.08, 0); tag.renderOrder = 10;
      root.add(tag);
      const emo = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(EMOTES[0]), depthWrite: false, depthTest: false }));
      emo.scale.set(1.1, 1.1, 1); emo.position.set(0, 3.9, 0); emo.renderOrder = 11; emo.visible = false;
      root.add(emo);
      if (ch.custom) {
        bar.position.y = 3.25; tag.position.y = 3.7; emo.position.y = 4.5;
        if (arrow) arrow.position.y = 4.35;
      }
      const [hx, hz] = HOME[i];
      this.players.push({
        idx: i, team, slot: i % 3, name: r.name, uid: r.uid || null, human: !!r.human, isLocal, active: true,
        x: hx, z: hz, heading: team === 0 ? Math.PI / 2 : -Math.PI / 2, vx: 0, vz: 0,
        state: "seated", stateTimer: 0, stab: MAX_STAB, ghost: MAX_STAB, sinceHit: 5, hitCd: 0,
        py: 1.02, pvx: 0, pvy: 0, pvz: 0, cx: hx, cy: 0, cz: hz, cvx: 0, cvy: 0, cvz: 0, cry: 0,
        kick: 0, boostT: 0, boostCd: 0, turboT: 0, magnetT: 0, cd: { turbo: 0, magnet: 0, chaos: 0 },
        stuck: 0, lastCheck: { x: hx, z: hz }, evade: 0, dribble: Math.random() * 6, phase: Math.random() * 6, goals: 0,
        net: { ax: 0, az: 0 }, netT: 0, lastCnt: { a: 0, b: 0, t: 0, m: 0, c: 0 },
        sx: hx, sz: hz, svx: 0, svz: 0, sh: 0, // datos recibidos (cliente)
        fx: r.fx || "confeti", trail: r.trail || "ninguna", trailT: 0,
        lap: 0, wp: 1, out: false, emT: 0, dashT: 0, dashCd: 0, holdT: 0, empty: !!r.empty,
        st: { goals: 0, passes: 0, steals: 0, knocks: 0, specials: 0, specialGoals: 0 },
        v: { root, chair, wheels, ...ch, ring, arrow, hb, bar, tag, emo, barT: 0, lastBar: "" },
      });
    });
    this.local = this.players.find((p) => p.isLocal) || null;
  }

  // ------------------------------------------------------------------ controles
  setupInput() {
    this.onKeyDown = (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.repeat) { this.keys[e.code] = true; return; }
      this.keys[e.code] = true;
      if (e.code === "Space" || e.code === "KeyJ") this.actionDown();
      if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyK") this.press("boost");
      if (e.code === "KeyF" || e.code === "KeyL") this.press("pass");
      if (e.code === "Digit1" || e.code === "KeyQ") this.press("turbo");
      if (e.code === "Digit2" || e.code === "KeyE") this.press("magnet");
      if (e.code === "Digit3" || e.code === "KeyR") this.press("chaos");
      if (e.code === "Digit4" || e.code === "KeyT") this.press("extra");
    };
    this.onKeyUp = (e) => {
      this.keys[e.code] = false;
      if (e.code === "Space" || e.code === "KeyJ") this.actionUp();
      if (this.M && this.M.holdBoost && (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyK")) this.press("boost");
    };
    addEventListener("keydown", this.onKeyDown);
    addEventListener("keyup", this.onKeyUp);
  }
  setStick(x, z) { this.stick.x = x; this.stick.z = z; }
  press(what, pw = 0) {
    sfx.init();
    if (!this.local) return;
    if (what === "act") this.actPow = pw;
    if (this.mode === "client") {
      const map = { act: "a", boost: "b", turbo: "t", magnet: "m", chaos: "c", pass: "p", extra: "x" };
      this.counters[map[what]]++;
      this.sendInput(true);
    } else this.pending[what]++;
  }
  // botón de acción: si tienes el balón, mantenerlo presionado carga un tiro especial
  canCharge() {
    const p = this.local;
    if (this.M) return this.M.canCharge(p);
    if (!p || !p.active || p.state !== "seated" || this.phase !== "PLAYING") return false;
    if (["volleyball", ...DASH].includes(this.sport)) return false;
    if (HELD.includes(this.sport)) return this.ballHolder === p;
    return Math.hypot(this.ballPos.x - p.x, this.ballPos.z - p.z) < 2.6 && this.ballPos.y < 2.2;
  }
  actionDown() {
    sfx.init();
    if (this.canCharge()) this.charge = { t0: this.time };
    else this.press("act");
  }
  actionUp() {
    if (!this.charge) return;
    const held = this.time - this.charge.t0;
    this.charge = null;
    const pw = held < 0.18 ? 0 : clamp((held - 0.1) / 0.85, 0, 1);
    this.press("act", pw);
  }
  emote(i) {
    if (!this.local) return;
    if (this.mode === "client") { this.counters.e++; this.emoteIdx = i; this.sendInput(true); }
    else this.emit("em", { i: this.local.idx, e: i });
  }
  localAxes() {
    const k = this.keys;
    let ax = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.stick.x;
    let az = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + this.stick.z;
    const m = Math.hypot(ax, az);
    if (m > 1) { ax /= m; az /= m; }
    // modos con cámara que gira (boxeo): el joystick va según la cámara
    if (this.M && this.M.camRelative && this.camera) {
      const d = this.camera.getWorldDirection(new THREE.Vector3()); const fl = Math.hypot(d.x, d.z) || 1, bx = d.x / fl, bz = d.z / fl;
      return { ax: -bz * ax + bx * -az, az: bx * ax + bz * -az };
    }
    // en la carrera la cámara va detrás del jugador: "arriba" en el joystick es siempre hacia donde mira la cámara
    if (this.track && this.chase) {
      const fl = Math.hypot(this.chase.fx, this.chase.fz) || 1, bx = this.chase.fx / fl, bz = this.chase.fz / fl;
      const wx = -bz * ax + bx * -az, wz = bx * ax + bz * -az;
      return { ax: wx, az: wz };
    }
    return { ax, az };
  }
  onRemoteInput(uid, inp) {
    const p = this.players.find((q) => q.human && q.uid === uid);
    if (!p || !inp) return;
    if (p.lastCnt.r === undefined) p.lastCnt.r = 0;
    p.net.ax = clamp(+inp.ax || 0, -1, 1);
    p.net.az = clamp(+inp.az || 0, -1, 1);
    p.netT = performance.now();
    const act = (k, fn) => { const v = inp[k] | 0; if (v > p.lastCnt[k]) { const n = Math.min(3, v - p.lastCnt[k]); p.lastCnt[k] = v; for (let i = 0; i < n; i++) fn(); } };
    act("a", () => this.performAction(p, 0.45, false, clamp(+inp.pw || 0, 0, 1)));
    act("b", () => this.triggerBoost(p));
    act("t", () => this.triggerSkill(p, "turbo"));
    act("m", () => this.triggerSkill(p, "magnet"));
    act("c", () => this.triggerSkill(p, "chaos"));
    act("p", () => this.performPass(p, 0.45));
    act("r", () => this.skipRound());
    act("x", () => this.M && this.M.input(p, "extra"));
    act("e", () => this.emit("em", { i: p.idx, e: clamp(inp.ei | 0, 0, EMOTES.length - 1) }));
  }
  sendInput(force = false) {
    const now = performance.now();
    if (!force && now - this.lastInputSent < 50) return;
    this.lastInputSent = now;
    const { ax, az } = this.localAxes();
    this.session.sendInput({ ax: r2(ax), az: r2(az), ...this.counters, ei: this.emoteIdx, pw: r2(this.actPow || 0) });
  }

  // ------------------------------------------------------------------ eventos (sonidos, carteles, golpes)
  emit(t, data = {}) {
    const e = { id: ++this.eventId, t, ...data, at: this.time };
    this.events.push(e);
    if (this.events.length > 24) this.events.shift();
    this.handleEvent(e);
  }
  handleEvent(e) {
    if (this.seenEvents.has(e.id)) return;
    this.seenEvents.add(e.id);
    if (this.seenEvents.size > 300) this.seenEvents = new Set([...this.seenEvents].slice(-150));
    if (e.t === "s") sfx.play(e.n);
    else if (e.t === "b") { if (e.s) this.hud.mini(e.text, e.d || 1400, e.c); else this.hud.banner(e.text, e.d || 1400, e.c); }
    else if (e.t === "sp") { this.fireT = 1.4; this.hud.mini("🔥 ¡TIRO ESPECIAL!" + (this.players[e.i] ? " · " + this.players[e.i].name : ""), 1200); sfx.play("turbo"); this.shake = Math.max(this.shake, 0.2); }
    else if (e.t === "h") {
      const p = this.players[e.i];
      if (p && p.isLocal) { this.hud.hitShake(); if (this.settings.vibration !== false) vibrate(e.k ? 120 : 40); }
      if (e.k) this.shake = Math.max(this.shake, 0.25);
    } else if (e.t === "g") {
      this.burstConfetti(e.x || 0, e.z || 0, e.team, e.fx);
      this.startReplay();
      const C = assets.clips, pickA = (l) => (l && l.length ? l[Math.floor(Math.random() * l.length)] : null);
      for (const q of this.players) if (q.active && q.v.custom && q.state === "seated" && Math.random() < 0.75) {
        playCustomClip(q.v.custom, q.team === e.team ? pickA(C.celebrate) || C.thumbs : pickA(C.upset), this.time + Math.random() * 0.2);
      }
      this.shake = 0.45;
      if (this.settings.vibration !== false) vibrate([60, 40, 90]);
    } else if (e.t === "x") {
      this.shockVis = 0.55; this.shockMesh.position.set(e.x, -0.22, e.z);
      this.shock = { t: 0.55, x: e.x, z: e.z };
      this.shake = 0.3;
    } else if (e.t === "st") this.hud.status(e.text);
    else if (e.t === "em") {
      const p = this.players[e.i];
      if (p) {
        p.v.emo.material.map = emojiTex(EMOTES[e.e] || EMOTES[0]); p.v.emo.material.needsUpdate = true; p.emT = 2.4;
        if (p.v.custom) {
          const C = assets.clips, pickA = (l) => (l && l.length ? l[Math.floor(Math.random() * l.length)] : null);
          const clip = [C.laugh, pickA(C.celebrate), pickA(C.upset), C.clap, pickA(C.upset), C.thumbs, pickA(C.celebrate), C.thumbs || C.clap][e.e] || pickA(C.celebrate);
          playCustomClip(p.v.custom, clip, this.time);
        }
      }
    } else if (e.t === "n") { this.hud.status(e.text); if (this.o.narrate) this.o.narrate(e.text, e.p || 0); }
  }

  narrate(key, vars = {}, prio = 0) {
    if (!this.isSim) return;
    if (prio === 0 && this.time - this.lastNarr < 3) return;
    if (prio === 1 && this.time - this.lastNarr < 1.2) return;
    const list = PH[key]; if (!list) return;
    let t = list[Math.floor(Math.random() * list.length)];
    t = t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : k === "sport" ? this.meta.name.toLowerCase() : ""));
    this.lastNarr = this.time;
    this.emit("n", { text: t, p: prio });
  }
  botEmotes(team) {
    for (const q of this.players) if (q.active && !q.human && Math.random() < 0.3) {
      const e = q.team === team ? [1, 3, 6][Math.floor(Math.random() * 3)] : [2, 4][Math.floor(Math.random() * 2)];
      this.emit("em", { i: q.idx, e });
    }
  }

  // ------------------------------------------------------------------ plantilla por etapa
  activeFor(stage) {
    if (this.M && this.M.perTeam < 3) {
      const act = this.players.map(() => false);
      for (const t of [0, 1]) this.players.filter((p) => p.team === t && !p.empty).sort((a, b) => (b.human ? 1 : 0) - (a.human ? 1 : 0) || a.slot - b.slot).slice(0, this.M.perTeam).forEach((p) => { act[p.idx] = true; });
      return act;
    }
    if (this.M) return this.players.map((p) => !p.empty);
    const act = this.players.map((p) => !p.empty);
    if (stage === 0) return act;
    if (this.mode === "solo") {
      const keep = stage === 1 ? 2 : 1;
      for (const t of [0, 1]) {
        const team = this.players.filter((p) => p.team === t && !p.empty).sort((a, b) => (b.human ? 1 : 0) - (a.human ? 1 : 0) || a.slot - b.slot);
        team.forEach((p, k) => { act[p.idx] = k < keep; });
      }
      return act;
    }
    const hum = [0, 1].map((t) => this.players.filter((p) => p.team === t && p.human).length);
    const N = Math.max(hum[0], hum[1], 1);
    for (const t of [0, 1]) {
      let count = 0;
      const team = this.players.filter((p) => p.team === t);
      team.forEach((p) => { act[p.idx] = false; });
      team.filter((p) => p.human).forEach((p) => { act[p.idx] = true; count++; });
      team.filter((p) => !p.human && !p.empty).forEach((p) => { if (count < N) { act[p.idx] = true; count++; } });
    }
    return act;
  }
  stageLabel() {
    const n = [0, 1].map((t) => this.players.filter((p) => p.team === t && p.active).length);
    if (this.tourLabel && this.stage === 0) return `${this.tourLabel} · ${n[0]} VS ${n[1]}`;
    if (this.rules === "puntos" && this.stage === 0) return `${n[0]} VS ${n[1]} · A ${this.target}`;
    if (this.stage === 0) return `${n[0]} VS ${n[1]}`;
    if (this.stage === 1) return `DESEMPATE ${n[0]} VS ${n[1]}`;
    return `MUERTE SÚBITA ${n[0]} VS ${n[1]}`;
  }

  // ------------------------------------------------------------------ reinicio y saque
  resetPositions() {
    const act = this.activeFor(this.stage);
    this.players.forEach((p) => {
      p.active = act[p.idx];
      const [hx, hz] = HOME[p.idx];
      Object.assign(p, { x: hx, z: hz, cx: hx, cy: 0, cz: hz, vx: 0, vz: 0, state: "seated", stateTimer: 0, stab: MAX_STAB, ghost: MAX_STAB, sinceHit: 5, hitCd: 0.5, boostT: 0, turboT: 0, magnetT: 0, stuck: 0, py: 1.02, kick: 0 });
      p.heading = p.team === 0 ? Math.PI / 2 : -Math.PI / 2;
      p.sx = p.x; p.sz = p.z;
    });
    this.ballHolder = null;
    this.ballVel.set(0, 0, 0);
    this.vTeam = -1; this.vCount = 0; this.vLast = null; this.vLastHit = -10;
    this.players.forEach((p) => { p.out = false; p.holdT = 0; });
    this.passTo = null; this.passT = 0; this.dLive = null;
    if (this.M) {
      this.server = null;
      this.phase = "PLAYING";
      this.ballPos.set(0, -5, 0); this.prevBall.copy(this.ballPos);
      this.M.reset();
      this.beginCount();
      return;
    }
    if (this.sport === "carrera" && this.track) {
      const T = this.track;
      // parrilla: filas de dos detrás de la meta, mezclando equipos
      const order = this.players.filter((p) => !p.empty).sort((a, b) => (a.idx % 3) - (b.idx % 3) || a.team - b.team);
      order.forEach((p, k) => {
        const row = Math.floor(k / 2), s0 = T.S[(T.N - 5 - row * 4) % T.N], lat = (k % 2 ? 1 : -1) * 1.7;
        p.x = p.cx = s0.x + s0.nx * lat; p.z = p.cz = s0.z + s0.nz * lat;
        p.vx = p.vz = 0; p.heading = Math.atan2(s0.tx, s0.tz);
        p.ti = (T.N - 5 - row * 4) % T.N; p.lap = 0; p.half = false; p.padCd = 0;
      });
    }
    if (this.sport === "bandera" && this.flags) {
      for (const f of this.flags) { f.carrier = null; f.x = f.hx; f.z = 0; f.downT = 0; }
    }
    if (this.sport === "bolos" && this.pins && this.stage !== this.pinStage) { this.pinStage = this.stage; this.resetPins(0); this.resetPins(1); }
    if (this.sport === "royale" || this.sport === "dodgeball" || NOBALL.includes(this.sport)) {
      this.server = null;
      this.phase = "PLAYING";
      if (this.sport === "dodgeball") this.ballPos.set(0, this.meta.minY, (Math.random() - 0.5) * 6);
      else this.ballPos.set(0, -5, 0);
      this.prevBall.copy(this.ballPos);
      this.emit("st", { text: { royale: "¡RONDA! Tumba a todos los rivales", carrera: "¡CARRERA! " + (this.track ? this.track.name.toUpperCase() : ""), bandera: "¡A ROBAR LA BANDERA RIVAL!", dodgeball: "¡RONDA! Corre por el balón y quema a los rivales" }[this.sport] || "" });
      this.beginCount();
      return;
    }
    const pool = this.players.filter((p) => p.active && p.team === this.serveTeam);
    this.serveRot = this.serveRot || [0, 0];
    this.server = pool.length ? pool[this.serveRot[this.serveTeam]++ % pool.length] : this.players.find((p) => p.active);
    this.phase = "SERVE";
    this.serveWait = this.server && !this.server.human ? 1.15 : 6.0;
    if (this.server) {
      const s = this.server;
      s.x = this.sport === "volleyball" ? (this.serveTeam === 0 ? -12.8 : 12.8) : (this.serveTeam === 0 ? -2.2 : 2.2);
      s.z = 0; s.cx = s.x; s.cz = s.z;
      this.attachBallToServer();
      const msg = `SAQUE ${this.tn[s.team]} · ${s.name}${s.human ? " (toca SACAR)" : ""}`;
      this.emit("st", { text: msg });
    }
    this.prevBall.copy(this.ballPos);
    this.beginCount();
  }
  beginCount() {
    this.afterCount = this.phase;
    this.phase = "COUNT";
    this.countT = 3;
    this.lastCountShown = 4;
  }

  attachBallToServer() {
    const s = this.server;
    if (!s) return;
    const fx = Math.sin(s.heading), fz = Math.cos(s.heading), rx = Math.cos(s.heading), rz = -Math.sin(s.heading);
    this.ballVel.set(0, 0, 0);
    if (this.sport === "volleyball") this.ballPos.set(s.x + fx * 0.72 + rx * 0.34, 1.38 + Math.sin(this.time * 6) * 0.04, s.z + fz * 0.72 + rz * 0.34);
    else if (this.sport === "basketball") this.ballPos.set(s.x + fx * 0.68 + rx * 0.36, 0.85, s.z + fz * 0.68 + rz * 0.36);
    else this.ballPos.set(s.x + fx * 0.92, this.meta.minY, s.z + fz * 0.92);
  }

  executeServe(p) {
    if (this.phase !== "SERVE" || p !== this.server) return;
    this.phase = "PLAYING";
    this.server = null;
    const dx = Math.sin(p.heading), dz = Math.cos(p.heading);
    this.lastToucher = p;
    if (this.sport === "volleyball") {
      this.vTeam = p.team; this.vCount = 1; this.vLast = p; this.vLastHit = this.time;
      this.emit("s", { n: "volley" });
      p.kick = 0.28;
      this.ballPos.y = 1.55;
      const sign = p.team === 0 ? 1 : -1;
      const tx = sign * (7.0 + Math.random() * 7.5), tz = clamp(p.z * 0.4 + dz * 4.5 + (Math.random() - 0.5) * 6, -8.2, 8.2);
      const ft = 1.15, g = 14.5;
      this.ballVel.set((tx - this.ballPos.x) / ft, (3.35 - this.ballPos.y) / (ft * 0.46) + 0.5 * g * ft * 0.46, (tz - this.ballPos.z) / ft);
    } else if (this.sport === "basketball" || this.sport === "handball" || this.sport === "bolos") {
      this.ballHolder = p; this.stealCd = 0.65;
      this.emit("s", { n: "bounce" });
    } else if (this.sport === "hockey") {
      p.kick = 0.26; this.emit("s", { n: "slap" });
      this.ballVel.set(dx * 13.5 + p.vx * 0.3, 0.15, dz * 13.5 + p.vz * 0.3);
    } else {
      p.kick = 0.28; this.emit("s", { n: "kick" });
      this.ballVel.set(dx * 11.5 + p.vx * 0.3, 2.0, dz * 11.5 + p.vz * 0.3);
    }
    this.emit("st", { text: `${this.meta.name} · ¡EN JUEGO!` });
  }

  scorePoint(team, pts = 1, reason = null, customLabel = null) {
    if (this.phase !== "PLAYING") return;
    if (team === 0) this.blue += pts; else this.red += pts;
    this.serveTeam = team;
    let scorer = null;
    const roundSport = this.sport === "dodgeball" || this.sport === "royale" || this.sport === "carrera" || this.sport === "bandera";
    if (!roundSport && this.lastToucher && this.lastToucher.team === team && (!reason || reason.includes("PISO"))) {
      scorer = this.lastToucher; scorer.goals += pts; scorer.st.goals += pts;
      if (this.specialFrom === scorer && this.time - this.specialAt < 2.5) scorer.st.specialGoals++;
    }
    const who = this.tn[team];
    const label = customLabel ? customLabel : reason ? `${reason} · PUNTO ${who}`
      : roundSport ? `¡RONDA PARA EL ${who}!`
      : this.sport === "basketball" ? `¡CANASTA +${pts} ${who}!`
      : this.sport === "volleyball" ? `¡PUNTO ${who}!`
      : `¡GOOOL ${who}!`;
    const tv = { name: scorer ? scorer.name : "", team: teamName(team) };
    if (customLabel) { /* ya narrado */ }
    else if (roundSport) this.narrate("round", tv, 2);
    else if (this.sport === "basketball") this.narrate(scorer ? (pts === 3 ? "triple" : "basket") : "goalAnon", tv, 2);
    else if (this.sport === "volleyball") this.narrate("volley", tv, 2);
    else if (!scorer && this.lastToucher && this.lastToucher.team !== team) this.narrate("own", tv, 2);
    else this.narrate(scorer ? "goal" : "goalAnon", tv, 2);
    this.botEmotes(team);
    if (this.rules === "puntos" && (team === 0 ? this.blue : this.red) >= this.target) this.reachedTarget = true;
    this.emit("s", { n: "goal" });
    this.emit("b", { text: label + (scorer ? `\n${scorer.name}` : ""), d: 1500, c: team });
    const sc = this.lastToucher && this.lastToucher.team === team ? this.lastToucher : null;
    const noBall = NOBALL.includes(this.sport);
    const gx = noBall && sc ? sc.cx : this.ballPos.x, gz = noBall && sc ? sc.cz : this.ballPos.z;
    this.emit("g", { team, x: gx, z: gz, fx: sc ? sc.fx : "confeti" });
    this.emit("st", { text: label });
    this.phase = "GOAL";
    this.phaseTimer = noBall ? 2.6 : this.settings.replay === false || this.rec.length < 20 ? 1.7 : 0.9 + Math.min(148, this.rec.length + 27) / (30 * 0.72) + 0.4;
    this.goldenEnd = this.stage === 2 || this.reachedTarget;
  }

  endMatch() {
    if (this.phase === "END") return;
    this.phase = "END";
    this.serveRing.visible = false;
    const result = this.result();
    this.narrate(result.winner === -1 ? "tie" : "end", { team: teamName(result.winner), b: this.blue, r: this.red }, 2);
    this.emit("s", { n: "end" });
    this.emit("end", { r: result });
    this.finish(result);
  }
  result() {
    return {
      blue: this.blue, red: this.red, sport: this.sport,
      winner: this.blue > this.red ? 0 : this.red > this.blue ? 1 : -1, rules: this.rules, golden: this.stage === 2, teamNames: this.tn,
      stats: this.players.filter((p) => !p.empty).map((p) => ({ idx: p.idx, name: p.name, team: p.team, human: p.human, uid: p.uid, ...p.st })),
      scorers: this.players.filter((p) => p.goals > 0).map((p) => ({ name: p.name, team: p.team, goals: p.goals })).sort((a, b) => b.goals - a.goals),
    };
  }
  finish(result) {
    if (this.ended) return;
    this.ended = true;
    setTimeout(() => this.o.onEnd && this.o.onEnd(result), 1800);
  }

  // ------------------------------------------------------------------ habilidades
  triggerBoost(p) {
    if (this.M) return this.M.input(p, "boost");
    if (p.state !== "seated" || p.boostT > 0 || p.boostCd > 0 || this.phase === "END") return;
    p.boostT = 5; p.boostCd = 10 * (this.rules === "caos" ? 0.5 : 1);
    if (p.human) { this.emit("s", { n: "turbo" }); if (p.isLocal) this.hud.mini("¡IMPULSO! (5s)", 800); }
  }
  triggerSkill(p, name) {
    if (this.M) return this.M.input(p, name);
    if (p.state !== "seated" || p.cd[name] > 0 || this.phase === "END" || this.phase === "COUNT") return;
    p.cd[name] = CD_MAX[name] * this.cdMul;
    if (name === "turbo") { p.turboT = 3.2; this.emit("s", { n: "turbo" }); this.emit("b", { text: `⚡ TURBO · ${p.name}`, d: 800, s: 1 }); }
    else if (name === "magnet") { p.magnetT = 3.8; this.emit("s", { n: "magnet" }); this.emit("b", { text: `🧲 IMÁN · ${p.name}`, d: 800, s: 1 }); }
    else if (name === "chaos") {
      this.emit("s", { n: "chaos" });
      this.emit("b", { text: `💥 CAOS CORPORATIVO · ${p.name}`, d: 950, s: 1 });
      this.emit("x", { x: p.x, z: p.z });
      this.narrate("chaos", { name: p.name }, 1);
      if (this.ballHolder && this.ballHolder.team !== p.team) this.ballHolder = null;
      for (const q of this.players) {
        if (q === p || !q.active || q.state !== "seated" || q.team === p.team) continue;
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d < 6.2) this.applyHit(q, 100, d > 0.01 ? dx / d : 1, d > 0.01 ? dz / d : 0, 11.5, p);
      }
    }
  }

  // ------------------------------------------------------------------ golpes y caídas
  applyHit(p, dmg, dx, dz, force, by = null) {
    if (p.state !== "seated" || p.hitCd > 0) return;
    p.stab = Math.max(0, p.stab - dmg);
    p.sinceHit = 0; p.hitCd = 0.35;
    if (p.stab <= 0) { this.knockOff(p, dx, dz, force); this.emit("h", { i: p.idx, k: 1 }); if (by && by.team !== p.team) by.st.knocks++; }
    else { this.emit("s", { n: "bump" }); this.emit("h", { i: p.idx, k: 0 }); }
  }
  knockOff(p, dx, dz, force) {
    this.emit("s", { n: "crash" });
    p.state = "fallen"; p.stateTimer = 1.55; p.stab = 0;
    if (this.sport === "dodgeball" || this.sport === "royale") { p.out = true; this.narrate(this.sport === "dodgeball" ? "out" : "knock", { name: p.name }, this.sport === "dodgeball" ? 1 : 0); }
    else if (Math.random() < 0.5) this.narrate("knock", { name: p.name }, 0);
    if (this.ballHolder === p) { this.ballHolder = null; this.ballVel.set(dx * 4 + (Math.random() - 0.5) * 3, 3.5, dz * 4 + (Math.random() - 0.5) * 3); }
    p.py = 1.02; p.pvx = dx * force; p.pvy = 4.5; p.pvz = dz * force;
    p.cx = p.x; p.cy = 0; p.cz = p.z;
    p.cvx = -dx * force * 0.5 + (Math.random() - 0.5) * 2.5; p.cvy = 1.7; p.cvz = -dz * force * 0.5 + (Math.random() - 0.5) * 2.5;
    p.cry = (Math.random() - 0.5) * 9;
  }
  sideClampX(p, x, m) {
    if (this.track) return x;
    if (!this.half) return clamp(x, -m, m);
    return p.team === 0 ? clamp(x, -m, -0.75) : clamp(x, 0.75, m);
  }
  updateFallen(p, dt) {
    p.cvy -= 16 * dt;
    p.cx += p.cvx * dt; p.cy += p.cvy * dt; p.cz += p.cvz * dt;
    if (p.cy <= 0) {
      p.cy = 0;
      p.cvy = Math.abs(p.cvy) > 1.2 ? -p.cvy * 0.35 : 0;
      p.cvx *= Math.pow(0.18, dt); p.cvz *= Math.pow(0.18, dt);
      p.cry *= Math.pow(0.12, dt);
    }
    p.cx = this.sideClampX(p, p.cx, 16.1); p.cz = this.track ? p.cz : clamp(p.cz, -9.3, 9.3);
    if (this.track) this.trackConstrain(p, "c");
    if (p.state === "fallen") {
      p.stateTimer -= dt;
      p.pvy -= 17 * dt;
      p.x += p.pvx * dt; p.py += p.pvy * dt; p.z += p.pvz * dt;
      if (p.py <= 0.12) { p.py = 0.12; p.pvy = 0; p.pvx *= Math.pow(0.08, dt); p.pvz *= Math.pow(0.08, dt); }
      p.x = this.sideClampX(p, p.x, 16.2); p.z = this.track ? p.z : clamp(p.z, -9.4, 9.4);
      if (this.track) this.trackConstrain(p, "p");
      p.vx = p.pvx; p.vz = p.pvz;
      if (p.stateTimer <= 0 && !p.out) { p.state = "recovering"; p.stateTimer = 2.8; }
    } else {
      p.stateTimer -= dt;
      p.py = lerp(p.py, 0.85, dt * 8);
      p.stab = Math.min(MAX_STAB, p.stab + 42 * dt);
      const dx = p.cx - p.x, dz = p.cz - p.z, d = Math.hypot(dx, dz);
      if (d > 0.45 && p.stateTimer > 0) {
        p.vx = (dx / d) * 6.8; p.vz = (dz / d) * 6.8;
        p.x += p.vx * dt; p.z += p.vz * dt;
        p.heading = Math.atan2(dx, dz);
      } else {
        Object.assign(p, { state: "seated", stab: MAX_STAB, ghost: MAX_STAB, sinceHit: 5, hitCd: 0.6, x: p.cx, z: p.cz, py: 1.02, vx: 0, vz: 0 });
      }
    }
  }

  // ------------------------------------------------------------------ IA de bots
  estimateLanding(out) {
    const g = 14.5, dy = Math.max(0.05, this.ballPos.y - this.meta.minY);
    const t = (this.ballVel.y + Math.sqrt(Math.max(0, this.ballVel.y ** 2 + 2 * g * dy))) / g;
    const ct = clamp(t, 0.05, 1.4);
    out.x = clamp(this.ballPos.x + this.ballVel.x * ct * 0.82, -16.2, 16.2);
    out.z = clamp(this.ballPos.z + this.ballVel.z * ct * 0.82, -9, 9);
    return ct;
  }
  botSkill() { return this.diff === "facil" ? 0.8 : this.diff === "dificil" ? 1.1 : 1.0; }

  volleyBot(p) {
    const px = p.x, pz = p.z;
    const minX = p.team === 0 ? -15.4 : 1.15, maxX = p.team === 0 ? -1.15 : 15.4;
    const baseZ = p.slot === 1 ? -4.6 : p.slot === 2 ? 4.6 : 0;
    const baseX = p.team === 0 ? (p.slot === 0 ? -4.4 : -10.8) : (p.slot === 0 ? 4.4 : 10.8);
    const cannot = this.vTeam === p.team && this.vLast === p;
    const land = {};
    const tFloor = this.estimateLanding(land);
    const landMine = p.team === 0 ? land.x <= 0.35 : land.x >= -0.35;
    const nearMine = p.team === 0 ? this.ballPos.x <= 1.2 : this.ballPos.x >= -1.2;
    const used = this.vTeam === p.team ? this.vCount : 0;
    const elig = this.players.filter((t) => t.active && !t.human && t.team === p.team && t.state === "seated" && !(this.vTeam === t.team && this.vLast === t))
      .sort((a, b) => Math.hypot(a.x - land.x, a.z - land.z) - Math.hypot(b.x - land.x, b.z - land.z));
    // si un compañero humano puede llegar, el balón es suyo: los bots solo cubren
    const dl = (t) => Math.hypot(t.x - land.x, t.z - land.z);
    const humans = this.players.filter((t) => t.active && t.human && t.team === p.team && t.state === "seated" && !(this.vTeam === t.team && this.vLast === t));
    const hd = humans.length ? Math.min(...humans.map(dl)) : 99;
    const humanBall = hd < 3.2 || (hd < 6 && hd < (elig[0] ? dl(elig[0]) : 99) + 0.8);
    let tx = baseX, tz = baseZ, boost = false;
    if (humanBall && (landMine || nearMine) && !cannot) {
      const h = humans.reduce((a, b) => (dl(a) < dl(b) ? a : b));
      tx = clamp((baseX + land.x) * 0.5, minX, maxX);
      tz = clamp(h.z > 0 ? h.z - 3.2 - p.slot : h.z + 3.2 + p.slot, -8.2, 8.2);
      return this.steer(p, tx, tz, false, 2.6, 0.9, true);
    }
    if (cannot) {
      tx = p.team === 0 ? clamp(baseX + 1.4, -15, -3.6) : clamp(baseX - 1.4, 3.6, 15);
      tz = clamp(-pz * 0.55, -7.8, 7.8);
    } else if ((landMine || nearMine) && used < 3 && p === elig[0]) {
      tx = clamp(land.x, minX, maxX); tz = clamp(land.z, -8.6, 8.6);
      const dSave = Math.hypot(tx - px, tz - pz);
      if (((dSave > 3.6 && tFloor < 0.85) || (this.ballPos.y < 2.25 && this.ballVel.y < 1.5 && dSave > 2.2)) && p.boostCd <= 0) boost = true;
      if (Math.hypot(this.ballPos.x - px, this.ballPos.z - pz) < 2.35 && this.ballPos.y < 3.45 && Math.random() < 0.6 * this.botSkill() + 0.3) this.performAction(p);
    } else if (landMine && p === elig[1]) {
      tx = clamp((baseX + land.x) * 0.5, minX, maxX);
      tz = clamp(land.z > 0 ? land.z - 2.6 : land.z + 2.6, -7.8, 7.8);
    } else {
      tz = clamp(baseZ + clamp(this.ballPos.z * 0.25, -2.4, 2.4), -8.2, 8.2);
    }
    if (this.cart.active && !this.cart.fading) {
      const cdx = px - this.cart.x, cdz = pz - this.cart.z, cd = Math.hypot(cdx, cdz);
      if (cd < 3.4 && cd > 0.01) {
        tx = clamp(tx + (cdx >= 0 ? 1 : -1) * 2.8, minX, maxX);
        tz = clamp(tz + (cdz >= 0 ? 1 : -1) * 1.4, -8.6, 8.6);
      }
    }
    return this.steer(p, tx, tz, boost, 1.85, 0.7, true);
  }

  steer(p, tx, tz, boost, sepDist, sepK, faceBall) {
    let sx = tx - p.x, sz = tz - p.z;
    const d = Math.hypot(sx, sz);
    if (d > 0.08) { sx /= d; sz /= d; }
    else { sx = 0; sz = 0; if (faceBall) p.heading = angLerp(p.heading, Math.atan2(this.ballPos.x - p.x, this.ballPos.z - p.z), 0.2); }
    if (d < 0.8 && d > 0.08) { sx *= d / 0.8; sz *= d / 0.8; }
    for (const o of this.players) {
      if (o === p || !o.active || o.state !== "seated") continue;
      const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz);
      if (od < sepDist && od > 0.01) { sx += (ox / od) * (sepDist - od) * sepK; sz += (oz / od) * (sepDist - od) * sepK; }
    }
    return { ax: clamp(sx, -1, 1), az: clamp(sz, -1, 1), boost };
  }

  botInput(p, dt) {
    if (this.M) return this.M.bot(p, dt) || { ax: 0, az: 0 };
    if (this.phase !== "PLAYING") return { ax: 0, az: 0, boost: false };
    if (this.sport === "volleyball") return this.volleyBot(p);
    if (this.sport === "dodgeball") return this.dodgeBot(p, dt);
    if (this.sport === "royale") return this.royaleBot(p);
    if (this.sport === "carrera") return this.raceBot(p);
    if (this.sport === "bandera") return this.flagBot(p);
    if (this.rules === "caos") {
      if (p.cd.turbo <= 0 && Math.random() < 0.004) this.triggerSkill(p, "turbo");
      if (p.cd.chaos <= 0 && Math.random() < 0.006 && this.players.some((q) => q.active && q.team !== p.team && q.state === "seated" && Math.hypot(q.x - p.x, q.z - p.z) < 4.5)) this.triggerSkill(p, "chaos");
    }
    const bx = this.ballPos.x, bz = this.ballPos.z, px = p.x, pz = p.z;
    const dir = p.team === 0 ? 1 : -1;
    const ownGoal = p.team === 0 ? -15.5 : 15.5, enemyGoal = p.team === 0 ? 16.5 : -16.5;
    p.stuck += dt;
    if (p.stuck >= 0.85) {
      const moved = Math.hypot(px - p.lastCheck.x, pz - p.lastCheck.z);
      p.lastCheck = { x: px, z: pz }; p.stuck = 0;
      p.evade = moved < 0.45 ? (Math.random() > 0.5 ? 1 : -1) * 1.15 : 0;
    }
    const mates = this.players.filter((t) => t.active && t.team === p.team && t.state === "seated" && !t.human)
      .sort((a, b) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b.x - bx, b.z - bz));
    // si un humano de mi equipo está más cerca del balón, me abro
    const humanMate = this.players.find((t) => t.active && t.human && t.team === p.team && t.state === "seated" && Math.hypot(t.x - bx, t.z - bz) < Math.hypot(px - bx, pz - bz));
    let rank = mates.indexOf(p) + (humanMate ? 1 : 0);
    let tx = bx, tz = bz, boost = false;
    const skill = this.botSkill();
    if (this.ballHolder === p) {
      p.holdT += dt;
      tx = enemyGoal - dir * 5.8; tz = clamp(pz * 0.45, -2.5, 2.5);
      const pressed = this.players.some((q) => q.active && q.team !== p.team && q.state === "seated" && Math.hypot(q.x - px, q.z - pz) < 2.3);
      const far = Math.abs(enemyGoal - px) > 9.2;
      if (this.sport === "bolos") { if (p.holdT > 0.7 && Math.random() < 0.08) this.performAction(p); return this.steer(p, p.team === 0 ? -4 : 4, clamp(pz, -5, 5), false, 1.6, 0.5, false); }
      if ((pressed && far && Math.random() < 0.06) || (p.holdT > 3 && far && Math.random() < 0.03)) { if (this.performPass(p)) return { ax: 0, az: 0, boost: false }; }
      if (Math.hypot(tx - px, tz - pz) < 2.4 || Math.abs(enemyGoal - px) < (this.sport === "handball" ? 8 : 9.2)) this.performAction(p);
    } else if (rank === 0) {
      if (this.ballHolder && this.ballHolder.team !== p.team) {
        tx = this.ballHolder.x; tz = this.ballHolder.z;
        const dh = Math.hypot(tx - px, tz - pz);
        if (dh < 4.5 && dh > 1.8 && p.boostCd <= 0 && Math.random() < 0.02 * skill) boost = true;
        if (dh < 1.95) this.performAction(p);
      } else {
        // colocarse detrás del balón para empujarlo hacia el arco rival
        tx = bx + this.ballVel.x * 0.24 - dir * 0.55;
        tz = bz + this.ballVel.z * 0.24 + (bz - 0) * 0.04;
      }
    } else if (rank === 1) {
      tx = clamp(bx + dir * 4.2, -14, 14); tz = bz > 0 ? -4.8 : 4.8;
    } else {
      tx = lerp(ownGoal, bx, 0.36); tz = clamp(bz * 0.65, -4.2, 4.2);
    }
    const r = this.steer(p, tx, tz, boost, 2.0, 0.65, false);
    let { ax, az } = r;
    if (px > 14.2) ax -= (px - 14.2) * 0.9;
    if (px < -14.2) ax += (-14.2 - px) * 0.9;
    if (pz > 7.8) az -= (pz - 7.8) * 0.9;
    if (pz < -7.8) az += (-7.8 - pz) * 0.9;
    if (p.evade) { const bx0 = ax, bz0 = az; ax += -bz0 * p.evade; az += bx0 * p.evade; }
    const db = Math.hypot(bx - px, bz - pz);
    if (db < 2.05 && !this.ballHolder && !HELD.includes(this.sport)) {
      const pressed = this.players.some((q) => q.active && q.team !== p.team && q.state === "seated" && Math.hypot(q.x - px, q.z - pz) < 2.6);
      if (pressed && Math.abs(enemyGoal - px) > 10 && Math.random() < 0.08) this.performPass(p);
      else if ((enemyGoal - px) * dir > 0 && Math.random() < 0.22 * skill) this.performAction(p);
    }
    return { ax: clamp(ax, -1, 1), az: clamp(az, -1, 1), boost };
  }

  allHumansOut() {
    if (this.sport !== "dodgeball" && this.sport !== "royale") return false;
    const hs = this.players.filter((q) => q.active && q.human);
    return hs.length > 0 && hs.every((q) => q.out);
  }
  skipRound() {
    if (!this.isSim || this.phase !== "PLAYING" || !this.allHumansOut()) return;
    const alive = [0, 1].map((t) => this.players.filter((q) => q.active && q.team === t && !q.out).length);
    if (alive[0] === alive[1]) { this.emit("b", { text: "RONDA EMPATADA · ¡OTRA!", d: 1400, s: 1 }); this.resetPositions(); return; }
    this.scorePoint(alive[0] > alive[1] ? 0 : 1, 1);
  }
  requestSkip() {
    if (this.mode === "client") { this.counters.r++; this.sendInput(true); }
    else this.skipRound();
  }
  aliveFoes(p) { return this.players.filter((q) => q.active && q.team !== p.team && q.state === "seated" && !q.out); }

  dodgeBot(p, dt) {
    const sign = p.team === 0 ? -1 : 1;
    const bp = this.ballPos;
    const foes = this.aliveFoes(p);
    let tx = sign * (7 + p.slot * 3), tz = (p.slot - 1) * 5 + Math.sin(this.time * 0.7 + p.idx) * 2.5, boost = false;
    if (this.ballHolder === p) {
      p.holdT += dt;
      tx = sign * 2.2; tz = clamp(p.z, -6, 6);
      const near = foes.length && Math.min(...foes.map((f) => Math.hypot(f.x - p.x, f.z - p.z))) < 13;
      if ((near && p.holdT > 0.6 && Math.random() < 0.08 * this.botSkill()) || p.holdT > 3) this.performAction(p);
    } else if (this.dLive && this.dLive.team !== p.team) {
      // esquivar el balonazo
      const vx = this.ballVel.x, vz = this.ballVel.z, sp = Math.hypot(vx, vz) || 1;
      const rx = p.x - bp.x, rz = p.z - bp.z;
      const along = (rx * vx + rz * vz) / sp;
      if (p.dodgeRoll && along > 0 && along < 7) { const side = (rx * -vz + rz * vx) >= 0 ? 1 : -1; tx = p.x + (-vz / sp) * side * 2.2; tz = p.z + (vx / sp) * side * 2.2; }
    } else if (!this.ballHolder && !this.dLive) {
      const mine = p.team === 0 ? bp.x <= 0.9 : bp.x >= -0.9;
      if (mine) {
        const mates = this.players.filter((t) => t.active && t.team === p.team && t.state === "seated" && !t.out).sort((a, b) => Math.hypot(a.x - bp.x, a.z - bp.z) - Math.hypot(b.x - bp.x, b.z - bp.z));
        if (mates[0] === p) { tx = bp.x; tz = bp.z; if (Math.hypot(bp.x - p.x, bp.z - p.z) < 2) this.performAction(p); }
      }
    } else if (this.ballHolder && this.ballHolder.team !== p.team) {
      tx = sign * 12; // alejarse del lanzador
    }
    tx = p.team === 0 ? clamp(tx, -15.5, -1.2) : clamp(tx, 1.2, 15.5);
    return this.steer(p, tx, clamp(tz, -8.5, 8.5), boost, 1.9, 0.7, false);
  }

  royaleBot(p) {
    const foes = this.aliveFoes(p);
    if (!foes.length) return { ax: 0, az: 0, boost: false };
    const t = foes.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d < 3.2 && p.dashCd <= 0 && Math.random() < 0.08 * this.botSkill()) this.performAction(p);
    const r = this.steer(p, t.x, t.z, d < 5 && p.boostCd <= 0 && Math.random() < 0.02, 0.5, 0.2, false);
    if (this.rules === "caos" && p.cd.chaos <= 0 && d < 4 && Math.random() < 0.01) this.triggerSkill(p, "chaos");
    return r;
  }

  // elige al compañero más desmarcado o mejor ubicado
  bestPassTarget(p) {
    const dir = p.team === 0 ? 1 : -1;
    const foes = this.aliveFoes(p);
    let best = null, bestS = -1e9;
    for (const q of this.players) {
      if (q === p || !q.active || q.team !== p.team || q.state !== "seated" || q.out) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < 2.2 || d > 22) continue;
      let open = 6;
      for (const f of foes) open = Math.min(open, Math.hypot(f.x - q.x, f.z - q.z));
      let blocked = 0;
      for (const f of foes) {
        const t = clamp(((f.x - p.x) * (q.x - p.x) + (f.z - p.z) * (q.z - p.z)) / (d * d), 0, 1);
        if (Math.hypot(p.x + (q.x - p.x) * t - f.x, p.z + (q.z - p.z) * t - f.z) < 1.3 && t > 0.1 && t < 0.95) blocked += 4;
      }
      const fwd = this.half ? 0 : clamp((q.x - p.x) * dir, -6, 10);
      const sc = open * 1.2 + fwd * 0.35 - Math.abs(d - 9) * 0.15 - blocked + (q.human && !p.human ? 2.5 : 0);
      if (sc > bestS) { bestS = sc; best = q; }
    }
    return best;
  }

  performPass(p, extraReach = 0) {
    if (this.M) return this.M.input(p, "pass");
    if (p.state !== "seated" || this.phase !== "PLAYING" || this.sport === "royale") return false;
    if (this.sport === "volleyball") { this.performAction(p, extraReach, true); return true; }
    const held = HELD.includes(this.sport);
    if (held && this.ballHolder !== p) return false;
    if (!held && Math.hypot(this.ballPos.x - p.x, this.ballPos.z - p.z) > 2.3 + extraReach) return false;
    const q = this.bestPassTarget(p);
    if (!q) return false;
    if (p.magnetT > 0) p.magnetT = 0;
    const bp = this.ballPos;
    const lead = held ? 0.45 : 0.35;
    const tx = q.x + q.vx * lead, tz = q.z + q.vz * lead;
    const dx = tx - bp.x, dz = tz - bp.z, d = Math.hypot(dx, dz) || 1;
    p.kick = 0.26;
    if (held) {
      this.ballHolder = null;
      bp.y = Math.max(bp.y, 1.3);
      const ft = clamp(d / 14, 0.4, 1.1), g = this.sport === "basketball" ? 16.5 : 14;
      this.ballVel.set(dx / ft, (1.3 - bp.y) / ft + 0.5 * g * ft, dz / ft);
      this.stealCd = 0.12;
      this.emit("s", { n: "bounce" });
    } else {
      const sp = this.sport === "hockey" ? 15 : 13;
      this.ballVel.set((dx / d) * sp, this.sport === "hockey" ? 0.1 : 1.2, (dz / d) * sp);
      this.emit("s", { n: this.sport === "hockey" ? "slap" : "kick" });
    }
    if (this.sport === "dodgeball") this.dLive = null;
    this.passTo = q; this.passT = 1.4; this.passFrom = p; p.st.passes++;
    this.lastToucher = p;
    if (p.human) this.emit("b", { text: `PASE A ${q.name}`, d: 600, s: 1 });
    return true;
  }

  throwDodge(p, m = 1) {
    const foes = this.aliveFoes(p);
    const bp = this.ballPos;
    const hx = Math.sin(p.heading), hz = Math.cos(p.heading);
    let t = null, bs = -1e9;
    for (const f of foes) {
      const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || 1;
      const sc = p.human ? ((dx * hx + dz * hz) / d) * 3 - d * 0.05 : -d + Math.random() * 3;
      if (sc > bs) { bs = sc; t = f; }
    }
    const sp = 20 * m;
    const dodgeP = this.diff === "facil" ? 0.2 : this.diff === "dificil" ? 0.55 : 0.35;
    for (const f of foes) f.dodgeRoll = !f.human && Math.random() < dodgeP;
    let tx, tz;
    if (t) { const d0 = Math.hypot(t.x - bp.x, t.z - bp.z); const lt = d0 / sp; tx = t.x + t.vx * lt; tz = t.z + t.vz * lt; }
    else { tx = bp.x + hx * 10; tz = bp.z + hz * 10; }
    const dx = tx - bp.x, dz = tz - bp.z, d = Math.hypot(dx, dz) || 1, ft = d / sp;
    bp.y = Math.max(bp.y, 1.3);
    this.ballVel.set(dx / ft, (1.0 - bp.y) / ft + 0.5 * 14 * ft, dz / ft);
    this.ballHolder = null; this.stealCd = 0.3; this.dLive = { team: p.team, p };
    p.kick = 0.3; this.lastToucher = p;
    this.emit("s", { n: "slap" });
  }

  // ------------------------------------------------------------------ acciones
  volleyHit(p, tx, tz, ft, spike) {
    if (this.time - this.vLastHit < VOLLEY_HIT_CD) return;
    if (this.vLast === p && this.vTeam === p.team) {
      this.emit("s", { n: "fault" });
      this.scorePoint(p.team === 0 ? 1 : 0, 1, "¡DOBLE TOQUE!");
      return;
    }
    this.vLastHit = this.time;
    if (this.vTeam !== p.team) { this.vTeam = p.team; this.vCount = 1; } else this.vCount++;
    this.vLast = p;
    this.lastToucher = p;
    if (this.vCount > 3) { this.emit("s", { n: "fault" }); this.scorePoint(p.team === 0 ? 1 : 0, 1, "¡MÁS DE 3 TOQUES!"); return; }
    // los bots también se equivocan: más si el balón viene fuerte (remate)
    const incoming = Math.hypot(this.ballVel.x, this.ballVel.z);
    if (!p.human) {
      const base = this.diff === "facil" ? 0.24 : this.diff === "dificil" ? 0.09 : 0.15;
      const err = base + (incoming > 13 ? 0.2 : incoming > 9 ? 0.08 : 0) + (this.vCount === 1 && this.vTeam === p.team ? 0 : 0.03);
      if (Math.random() < err) {
        tx += (Math.random() - 0.5) * 10; tz += (Math.random() - 0.5) * 9; ft *= 0.85; spike = false;
        this.emit("s", { n: "bump" });
      }
    }
    this.emit("s", { n: "volley" });
    p.kick = 0.28;
    this.ballPos.y = Math.max(this.ballPos.y, 1.48);
    const g = 14.5;
    this.ballVel.x = (tx - this.ballPos.x) / ft;
    this.ballVel.z = (tz - this.ballPos.z) / ft;
    if (spike) { const apex = Math.max(2.95, this.ballPos.y + 0.3); this.ballVel.y = (apex - this.ballPos.y) / (ft * 0.4) + 0.5 * g * ft * 0.4; }
    else this.ballVel.y = (1.65 - this.ballPos.y) / ft + 0.5 * g * ft;
  }

  // busca el hueco más lejano de los rivales en su lado de la cancha
  spikeTarget(p, wantZ) {
    const sign = p.team === 0 ? 1 : -1;
    const foes = this.players.filter((q) => q.active && q.team !== p.team && q.state === "seated");
    let best = null, bestScore = -1;
    for (const ax of [3.5, 7, 10.5, 14]) for (const az of [-7.5, -3.5, 0, 3.5, 7.5]) {
      const x = sign * ax;
      let md = 99;
      for (const f of foes) md = Math.min(md, Math.hypot(f.x - x, f.z - az));
      const score = md + Math.random() * 1.6 - (wantZ !== null ? Math.abs(az - wantZ) * 0.9 : 0);
      if (score > bestScore) { bestScore = score; best = { x, z: az }; }
    }
    return best;
  }

  performAction(p, extraReach = 0, forcePass = false, pw = null) {
    if (this.M) return this.M.input(p, "act", pw);
    if (p.state !== "seated" || this.phase === "END" || this.phase === "GOAL" || this.phase === "COUNT" || p.out) return;
    if (pw === null) pw = p.human ? 0 : (Math.random() < 0.12 ? 1 : 0.25);
    const m = 1 + 0.6 * pw, special = pw >= 0.95;
    const markSpecial = () => { if (special) { p.st.specials++; this.specialFrom = p; this.specialAt = this.time; this.emit("sp", { i: p.idx }); if (p.human || Math.random() < 0.4) this.narrate("special", { name: p.name }, 1); } };
    if (this.phase === "SERVE") { if (p === this.server) this.executeServe(p); return; }
    if (p.magnetT > 0) p.magnetT = 0; // al patear/lanzar se suelta el imán
    const px = p.x, pz = p.z, dx = Math.sin(p.heading), dz = Math.cos(p.heading);
    const goalX = p.team === 0 ? 16.6 : -16.6;
    const dist = Math.hypot(this.ballPos.x - px, this.ballPos.z - pz);
    const aimAtGoal = (blend) => {
      let sx = dx, sz = dz;
      const gx = goalX - px, gz = -pz, gl = Math.hypot(gx, gz);
      if (gl > 0.1 && dx * (gx / gl) + dz * (gz / gl) > 0.5) { sx = lerp(dx, gx / gl, blend); sz = lerp(dz, gz / gl, blend); }
      const l = Math.hypot(sx, sz) || 1;
      return [sx / l, sz / l];
    };
    if (this.sport === "football") {
      if (dist < 2.25 + extraReach && this.ballPos.y < 2.2) {
        p.kick = 0.28; this.emit("s", { n: "kick" });
        const [sx, sz] = aimAtGoal(special ? 1 : 0.5);
        this.ballVel.set(sx * 14.2 * m + p.vx * 0.4, 2.5 * (1 + 0.3 * pw), sz * 14.2 * m + p.vz * 0.4);
        this.lastToucher = p; markSpecial();
      }
    } else if (this.sport === "volleyball") {
      if (this.vTeam === p.team && this.vLast === p) return;
      if (dist < 2.4 + extraReach && this.ballPos.y < 3.6) {
        const next = this.vTeam === p.team ? this.vCount + 1 : 1;
        const mates = this.players.filter((m) => m.active && m.team === p.team && m !== p && m.state === "seated" && !(this.vTeam === m.team && this.vLast === m));
        const nearNet = Math.abs(px) < 4.5;
        if (next < 3 && mates.length && (forcePass || !nearNet || next === 1)) {
          mates.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
          const rcv = mates[0];
          const tx = p.team === 0 ? clamp(rcv.x + 0.6, -15, -1.5) : clamp(rcv.x - 0.6, 1.5, 15);
          this.volleyHit(p, tx, clamp(rcv.z, -8.2, 8.2), 1.05, false);
        } else {
          const t = this.spikeTarget(p, p.human ? clamp(pz * 0.4 + dz * 5.5, -8.4, 8.4) : null);
          this.volleyHit(p, t.x, t.z, 0.74, true);
        }
      }
    } else if (this.sport === "basketball") {
      if (this.ballHolder === p) {
        p.kick = 0.35; this.emit("s", { n: "kick" });
        this.ballHolder = null; this.stealCd = 0.55; this.lastToucher = p;
        const hoop = this.hoops.find((h) => h.side === (p.team === 0 ? 1 : -1));
        this.ballPos.y = Math.max(this.ballPos.y, 1.85);
        const hx = hoop.x - this.ballPos.x, hz = hoop.z - this.ballPos.z, d = Math.hypot(hx, hz);
        const ft = clamp(0.72 + d * 0.032, 0.75, 1.38), g = 16.5;
        const spread = special ? 0 : (d > 15 ? 0.6 : d > 9 ? 0.34 : 0.2) * (p.human ? 1 : 1.25 / this.botSkill()) * (1 - pw * 0.5);
        markSpecial();
        this.ballVel.set((hx + (Math.random() - 0.5) * spread) / ft, (hoop.y + 0.32 - this.ballPos.y) / ft + 0.5 * g * ft, (hz + (Math.random() - 0.5) * spread) / ft);
        this.shotFrom = { team: p.team, three: Math.abs(hoop.x - px) > 10.5 };
      } else if (!this.ballHolder) {
        if (dist < 2.15 + extraReach && this.ballPos.y < 2.4) { this.ballHolder = p; this.emit("s", { n: "bounce" }); }
      } else if (this.ballHolder.team !== p.team && this.stealCd <= 0) {
        if (Math.hypot(this.ballHolder.x - px, this.ballHolder.z - pz) < 2.05 + extraReach) {
          p.kick = 0.25; this.ballHolder = p; this.stealCd = 0.85; this.emit("s", { n: "slap" }); p.st.steals++;
          if (p.human) this.emit("b", { text: `¡ROBO DE ${p.name}!`, d: 700, s: 1 });
          this.narrate("steal", { name: p.name }, 0);
        }
      }
    } else if (this.sport === "handball") {
      if (this.ballHolder === p) {
        p.kick = 0.32; this.emit("s", { n: "kick" });
        this.ballHolder = null; this.stealCd = 0.45; this.lastToucher = p;
        const gx = p.team === 0 ? 17.3 : -17.3;
        const gz = special ? (Math.random() < 0.5 ? -1.25 : 1.25) : clamp(dz * 1.4 + (Math.random() - 0.5) * 1.6, -1.35, 1.35);
        markSpecial();
        this.ballPos.y = Math.max(this.ballPos.y, 1.3);
        const ddx = gx - this.ballPos.x, ddz = gz - this.ballPos.z, d = Math.hypot(ddx, ddz);
        const ft = clamp(d / (19 * m), 0.2, 0.95), ty = special ? 1.35 : 0.5 + Math.random() * 0.9;
        this.ballVel.set(ddx / ft, (ty - this.ballPos.y) / ft + 0.5 * 14 * ft, ddz / ft);
      } else if (!this.ballHolder) {
        if (dist < 2.15 + extraReach && this.ballPos.y < 2.4) { this.ballHolder = p; this.emit("s", { n: "bounce" }); }
      } else if (this.ballHolder.team !== p.team && this.stealCd <= 0) {
        if (Math.hypot(this.ballHolder.x - px, this.ballHolder.z - pz) < 2.05 + extraReach) {
          p.kick = 0.25; this.ballHolder = p; this.stealCd = 0.85; this.emit("s", { n: "slap" }); p.st.steals++;
          this.narrate("steal", { name: p.name }, 0);
        }
      }
    } else if (this.sport === "bolos") {
      if (this.ballHolder === p) { this.throwBowl(p, m); markSpecial(); }
      else if (!this.ballHolder) { if (dist < 2.2 + extraReach && this.ballPos.y < 2.4) { this.ballHolder = p; p.holdT = 0; this.emit("s", { n: "bounce" }); } }
      else if (this.ballHolder.team !== p.team && this.stealCd <= 0 && Math.hypot(this.ballHolder.x - px, this.ballHolder.z - pz) < 2.05 + extraReach) {
        p.kick = 0.25; this.ballHolder = p; p.holdT = 0; this.stealCd = 0.85; this.emit("s", { n: "slap" }); p.st.steals++;
      }
    } else if (this.sport === "dodgeball") {
      if (this.ballHolder === p) { this.throwDodge(p, m); markSpecial(); }
      else if (!this.ballHolder && !this.dLive && dist < 2.2 + extraReach && this.ballPos.y < 2.4 && (p.team === 0 ? this.ballPos.x <= 0.9 : this.ballPos.x >= -0.9)) { this.ballHolder = p; p.holdT = 0; this.emit("s", { n: "bounce" }); }
    } else if (DASH.includes(this.sport)) {
      if (p.dashCd <= 0) { p.dashT = 0.35; p.dashCd = 1.3 * this.cdMul; p.vx += dx * 6; p.vz += dz * 6; p.kick = 0.3; this.emit("s", { n: "turbo" }); }
    } else if (this.sport === "hockey") {
      if (dist < 2.4 + extraReach) {
        p.kick = 0.26; this.emit("s", { n: "slap" });
        const [sx, sz] = aimAtGoal(special ? 1 : 0.45);
        this.ballVel.set(sx * 18 * m + p.vx * 0.35, 0.2, sz * 18 * m + p.vz * 0.35);
        this.lastToucher = p; markSpecial();
      }
    }
  }

  // ------------------------------------------------------------------ movimiento
  moveSeated(p, ax, az, dt) {
    if (this.M && this.M.move(p, ax, az, dt)) return;
    const mag = Math.hypot(ax, az);
    const turbo = p.turboT > 0, boost = p.boostT > 0, dash = p.dashT > 0;
    p.ram = turbo || boost || dash;
    const evId = this.evId();
    const mult = (dash ? 2.2 : turbo ? 1.65 : boost ? 1.42 : 1.0) * (evId === "cafeina" ? 1.25 : 1);
    p.vx += ax * 22 * mult * dt;
    p.vz += az * 22 * mult * dt;
    const maxS = (p.human ? 7.6 : 6.65 * (this.diff === "facil" ? 0.86 : this.diff === "dificil" ? 1.08 : 1)) * mult;
    const cs = Math.hypot(p.vx, p.vz);
    if (cs > maxS) { p.vx = (p.vx / cs) * maxS; p.vz = (p.vz / cs) * maxS; }
    const fr = Math.pow(evId === "cafe" ? (mag > 0.05 ? 0.8 : 0.6) : this.sport === "hockey" ? 0.55 : mag > 0.05 ? 0.35 : 0.04, dt);
    if (evId === "cafe") { p.vx += ax * 6 * dt; p.vz += az * 6 * dt; }
    if (evId === "viento") { p.vx += this.windX * 0.55 * dt; p.vz += this.windZ * 0.55 * dt; }
    p.vx *= fr; p.vz *= fr;
    let nx = p.x + p.vx * dt;
    if (this.track) {
      p.x = nx; p.z = p.z + p.vz * dt; p.cx = p.x; p.cz = p.z; p.cy = 0;
      this.trackConstrain(p, "c"); p.x = p.cx; p.z = p.cz;
      if (mag > 0.08) p.heading = angLerp(p.heading, Math.atan2(ax, az), Math.min(1, dt * 14));
      return;
    }
    const nz = clamp(p.z + p.vz * dt, -9.3, 9.3);
    if (this.half) {
      if (p.team === 0) { if (nx > -0.82) { nx = -0.82; p.vx = Math.min(0, p.vx); } nx = Math.max(-16.1, nx); }
      else { if (nx < 0.82) { nx = 0.82; p.vx = Math.max(0, p.vx); } nx = Math.min(16.1, nx); }
    } else nx = clamp(nx, -16.1, 16.1);
    if (this.sport === "bandera" && this.flags && this.flags.some((f) => f.carrier === p)) { nx = p.x + (nx - p.x) * 0.85; }
    p.x = nx; p.z = nz;
    if (mag > 0.08) p.heading = angLerp(p.heading, Math.atan2(ax, az), Math.min(1, dt * 14));
    p.cx = p.x; p.cz = p.z; p.cy = 0;
  }

  simPlayer(p, dt) {
    if (!p.active) return;
    for (const k of ["boostT", "boostCd", "turboT", "magnetT", "kick", "hitCd", "dashT", "dashCd"]) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
    for (const k in p.cd) if (p.cd[k] > 0) p.cd[k] = Math.max(0, p.cd[k] - dt);
    if (p.state === "seated") {
      p.sinceHit += dt;
      if (p.sinceHit >= 5 && p.stab < MAX_STAB) p.stab = Math.min(MAX_STAB, p.stab + 26 * dt);
    }
    if (p.state !== "seated") { this.updateFallen(p, dt); return; }
    let ax = 0, az = 0;
    if (this.phase === "GOAL" || this.phase === "END" || this.phase === "COUNT") { /* quietos */ }
    else if (p.isLocal) {
      ({ ax, az } = this.localAxes());
      while (this.pending.act > 0) { this.pending.act--; this.performAction(p, 0, false, this.actPow || 0); }
      while (this.pending.boost > 0) { this.pending.boost--; this.triggerBoost(p); }
      if (this.pending.pass > 0) { this.pending.pass = 0; this.performPass(p); }
      for (const s of ["turbo", "magnet", "chaos"]) while (this.pending[s] > 0) { this.pending[s]--; this.triggerSkill(p, s); }
      while (this.pending.extra > 0) { this.pending.extra--; if (this.M) this.M.input(p, "extra"); }
    } else if (p.human) {
      if (performance.now() - p.netT < 1500) { ax = p.net.ax; az = p.net.az; }
    } else {
      if (this.phase === "SERVE") {
        if (p === this.server) { this.serveWait -= dt; if (this.serveWait <= 0) this.executeServe(p); }
      } else {
        const b = this.botInput(p, dt);
        ax = b.ax; az = b.az;
        if (b.boost) this.triggerBoost(p);
      }
    }
    if (this.phase === "SERVE" && p === this.server) { ax = 0; az = 0; }
    this.moveSeated(p, ax, az, dt);
  }

  // ------------------------------------------------------------------ física del balón y choques
  physics(dt) {
    if (this.M && this.M.noCollide) { this.M.physics(dt); return; }
    if (this.stealCd > 0) this.stealCd -= dt;
    for (const h of this.hoops) {
      if (h.swishTimer > 0) { h.swishTimer = Math.max(0, h.swishTimer - dt); const s = Math.sin(h.swishTimer * 45) * 0.14 * (h.swishTimer / 0.6); h.netGroup.rotation.set(s * 0.6, 0, s); }
      else h.netGroup.rotation.set(0, 0, 0);
    }
    // choques entre sillas
    const P = this.players;
    for (let i = 0; i < P.length; i++) {
      const a = P[i];
      if (!a.active || a.state !== "seated") continue;
      for (let j = i + 1; j < P.length; j++) {
        const b = P[j];
        if (!b.active || b.state !== "seated") continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = 1.14;
        if (d < min && d > 0.001) {
          const nx = dx / d, nz = dz / d, ov = min - d;
          a.x -= nx * ov * 0.52; a.z -= nz * ov * 0.52; b.x += nx * ov * 0.52; b.z += nz * ov * 0.52;
          const apA = Math.max(0, a.vx * nx + a.vz * nz), apB = Math.max(0, -(b.vx * nx + b.vz * nz));
          const rel = Math.hypot(a.vx - b.vx, a.vz - b.vz);
          const powA = apA * (a.turboT > 0 ? 1.85 : a.ram ? 1.45 : 1), powB = apB * (b.turboT > 0 ? 1.85 : b.ram ? 1.45 : 1);
          const push = 3.0;
          a.vx -= nx * (powA > powB ? push * 0.45 : push * 1.1); a.vz -= nz * (powA > powB ? push * 0.45 : push * 1.1);
          b.vx += nx * (powB > powA ? push * 0.45 : push * 1.1); b.vz += nz * (powB > powA ? push * 0.45 : push * 1.1);
          if (rel > 2.2) {
            const friendly = a.team === b.team;
            const f = friendly ? 0.35 : 1;
            if (powA > powB * 1.12 && apA > 2.0) this.applyHit(b, Math.round(clamp(powA * 3.8, 12, 65) * f), nx, nz, Math.max(8.2, apA * 1.15), a);
            else if (powB > powA * 1.12 && apB > 2.0) this.applyHit(a, Math.round(clamp(powB * 3.8, 12, 65) * f), -nx, -nz, Math.max(8.2, apB * 1.15), b);
            else if (apA > 3.2 && apB > 3.2) { this.applyHit(b, Math.round(powA * 2.4 * f), nx, nz, 8, a); this.applyHit(a, Math.round(powB * 2.4 * f), -nx, -nz, 8, b); }
          }
        }
      }
    }
    for (const p of P) { if (p.state === "seated") { p.cx = p.x; p.cz = p.z; } }

    if (this.phase === "COUNT") { if (this.server) this.attachBallToServer(); return; }
    if (this.phase === "SERVE") {
      if (this.server) {
        this.attachBallToServer();
        if (this.server.human) {
          this.serveWait -= dt;
          if (this.serveWait <= 0) this.executeServe(this.server);
        }
      }
      return;
    }
    if (this.passT > 0) { this.passT -= dt; if (this.passT <= 0) this.passTo = null; }
    // fin de ronda en quemado / silla royale
    if ((this.sport === "dodgeball" || this.sport === "royale") && this.phase === "PLAYING") {
      const alive = [0, 1].map((t) => this.players.filter((q) => q.active && q.team === t && !q.out).length);
      if (alive[0] === 0 || alive[1] === 0) { this.scorePoint(alive[0] === 0 ? 1 : 0, 1); return; }
    }
    if (this.M) { this.M.physics(dt); return; }
    if (this.sport === "carrera") { this.simRace(dt); return; }
    if (this.sport === "bandera") { this.simFlags(dt); return; }
    if (this.sport === "royale") return;
    if (this.sport === "bolos") this.simPins(dt);
    if (this.phase !== "PLAYING") {
      // el balón sigue rodando un poco durante la celebración
      this.ballVel.multiplyScalar(Math.pow(0.3, dt));
      this.ballPos.addScaledVector(this.ballVel, dt);
      this.ballPos.y = Math.max(this.meta.minY, this.ballPos.y);
      return;
    }

    const bp = this.ballPos, bv = this.ballVel, meta = this.meta;
    for (const p of P) {
      if (p.active && p.state === "seated" && p.magnetT > 0) {
        if (this.ballHolder && this.ballHolder !== p) this.ballHolder = null;
        const dx = p.x + Math.sin(p.heading) * 0.85 - bp.x, dz = p.z + Math.cos(p.heading) * 0.85 - bp.z, d = Math.hypot(dx, dz);
        if (d < 11.5 && d > 0.1) {
          bv.x += (dx / d) * 28 * dt; bv.z += (dz / d) * 28 * dt;
          if (this.sport === "basketball" && d < 1.35) this.ballHolder = p;
        }
      }
    }
    this.prevBall.copy(bp);
    const h = this.ballHolder;
    if (h && h.active && h.state === "seated") {
      if (this.sport === "basketball") {
        h.dribble += dt * (7 + Math.hypot(h.vx, h.vz) * 1.2);
        const fx = Math.sin(h.heading), fz = Math.cos(h.heading), rx = Math.cos(h.heading), rz = -Math.sin(h.heading);
        const bounce = Math.abs(Math.sin(h.dribble));
        bp.set(h.x + fx * 0.62 + rx * 0.36, 0.22 + bounce * 0.95, h.z + fz * 0.62 + rz * 0.36);
        bv.set(h.vx, 0, h.vz);
        this.lastToucher = h;
      } else {
        const fx = Math.sin(h.heading), fz = Math.cos(h.heading), rx = Math.cos(h.heading), rz = -Math.sin(h.heading);
        bp.set(h.x + fx * 0.5 + rx * 0.45, 1.45 + Math.sin(this.time * 6) * 0.04, h.z + fz * 0.5 + rz * 0.45);
        bv.set(h.vx, 0, h.vz);
        this.lastToucher = h;
      }
    } else {
      this.ballHolder = null;
      // quemado: el balón vivo quema a cualquier rival que toque
      if (this.sport === "dodgeball" && this.dLive && bp.y < 2.4) {
        for (const p of P) {
          if (!p.active || p.state !== "seated" || p.out || p.team === this.dLive.team) continue;
          const dx = bp.x - p.x, dz = bp.z - p.z, d = Math.hypot(dx, dz);
          if (d < 1.4) {
            const th = this.dLive.p; this.dLive = null;
            if (th) th.goals++;
            this.applyHit(p, 100, d > 0.01 ? -dx / d : 1, d > 0.01 ? -dz / d : 0, 9, th);
            bv.x *= -0.25; bv.z *= -0.25; bv.y = 3.2;
            break;
          }
        }
      }
      for (const p of P) {
        if (!p.active || p.state !== "seated") continue;
        const dx = bp.x - p.x, dz = bp.z - p.z, d = Math.hypot(dx, dz);
        if (d < 1.1 && bp.y < 1.95) {
          if (this.sport === "dodgeball") {
            if (this.dLive) {
              if (p.team !== this.dLive.team && bp.y < 2.1 && d < 1.05) {
                const th = this.dLive.p; this.dLive = null;
                if (th) th.goals++;
                this.applyHit(p, 100, d > 0.01 ? -dx / d : 1, d > 0.01 ? -dz / d : 0, 9);
                bv.x *= -0.25; bv.z *= -0.25; bv.y = 3.2;
                break;
              }
              continue;
            }
            const mine = p.team === 0 ? bp.x <= 0.9 : bp.x >= -0.9;
            if (mine && this.stealCd <= 0) { this.ballHolder = p; p.holdT = 0; this.emit("s", { n: "bounce" }); break; }
          } else if (HELD.includes(this.sport)) {
            if (this.passT > 0 && this.passFrom && p.team === this.passFrom.team && p !== this.passTo) continue;
            if (this.stealCd <= 0 && bv.y <= 1.8) { this.ballHolder = p; p.holdT = 0; this.emit("s", { n: "bounce" }); break; }
          } else if (this.sport === "volleyball") {
            if (!p.human && P.some((t) => t !== p && t.human && t.team === p.team && t.active && t.state === "seated" && !(this.vTeam === t.team && this.vLast === t) && Math.hypot(t.x - bp.x, t.z - bp.z) < 2.6)) continue;
            if (this.time - this.vLastHit < VOLLEY_HIT_CD) break;
            if (this.vTeam === p.team && this.vLast === p) break;
            const next = this.vTeam === p.team ? this.vCount + 1 : 1;
            if (next < 3) {
              const tx = p.team === 0 ? clamp(p.x + 3.2, -15, -1.4) : clamp(p.x - 3.2, 1.4, 15);
              this.volleyHit(p, tx, clamp(p.z * 0.7, -8, 8), 0.95, false);
            } else { const t = this.spikeTarget(p, null); this.volleyHit(p, t.x, t.z, 0.8, true); }
            break;
          } else {
            if (this.passT > 0 && this.passFrom && p === this.passFrom && this.passT > 1.1) continue;
            if (this.passT > 0 && p === this.passTo) { this.passT = 0; this.passTo = null; bv.multiplyScalar(0.25); }
            const nx = d > 0.01 ? dx / d : Math.sin(p.heading), nz = d > 0.01 ? dz / d : Math.cos(p.heading);
            bp.x = p.x + nx * 1.05; bp.z = p.z + nz * 1.05;
            bv.x += p.vx * 0.32 + nx * 1.1; bv.z += p.vz * 0.32 + nz * 1.1;
            this.lastToucher = p;
          }
        }
      }
      if (this.phase !== "PLAYING") return;
      const grav = this.sport === "basketball" ? 16.5 : this.sport === "volleyball" ? 14.5 : 14.0;
      const drag = this.sport === "hockey" ? 0.84 : (HELD.includes(this.sport) || this.sport === "volleyball") ? 0.9 : 0.52;
      if (bp.y > meta.minY || bv.y > 0) bv.y -= grav * (this.evId() === "lunes" ? 0.4 : 1) * dt;
      if (this.evId() === "viento") { bv.x += this.windX * 0.9 * dt; bv.z += this.windZ * 0.9 * dt; }
      bv.x *= Math.pow(drag, dt); bv.z *= Math.pow(drag, dt);
      bp.addScaledVector(bv, dt);

      if (this.sport === "volleyball") {
        const pb = this.prevBall;
        if ((pb.x < 0 && bp.x >= 0) || (pb.x > 0 && bp.x <= 0)) { this.vTeam = -1; this.vCount = 0; this.vLast = null; }
        if (Math.abs(bp.x) < meta.radius + 0.06 && bp.y >= VOLLEY_NET_BOTTOM && bp.y <= VOLLEY_NET_TOP + meta.radius) {
          if (bp.y > VOLLEY_NET_TOP - 0.08 && bv.y < 0) { bp.y = VOLLEY_NET_TOP + meta.radius + 0.02; bv.y = Math.abs(bv.y) * 0.45 + 1.8; bv.x *= 0.4; this.emit("s", { n: "rim" }); }
          else { const s = pb.x <= 0 ? -1 : 1; bp.x = s * (meta.radius + 0.08); bv.x = s * Math.max(1.8, Math.abs(bv.x) * 0.35); bv.y = Math.min(bv.y, 0.5); this.emit("s", { n: "bounce" }); }
        }
        if (bp.y <= meta.minY) {
          bp.y = meta.minY;
          const out = Math.abs(bp.x) > 16.5 || Math.abs(bp.z) > 9.65;
          if (out && this.vTeam !== -1) this.scorePoint(this.vTeam === 0 ? 1 : 0, 1, "¡BALÓN FUERA!");
          else if (out) this.scorePoint(bp.x < 0 ? 0 : 1, 1, "¡BALÓN FUERA!");
          else this.scorePoint(bp.x < 0 ? 1 : 0, 1, "¡BALÓN AL PISO!");
          return;
        }
        if (Math.abs(bp.z) > 10.2) { bp.z = Math.sign(bp.z) * 10.2; bv.z *= -0.6; }
        if (Math.abs(bp.x) > 17.25) { bp.x = Math.sign(bp.x) * 17.25; bv.x *= -0.5; }
      } else {
        if (bp.y <= meta.minY) {
          bp.y = meta.minY;
          if (bv.y < -1.2) { bv.y = -bv.y * (this.sport === "basketball" ? 0.72 : HELD.includes(this.sport) ? 0.55 : 0.45); if (HELD.includes(this.sport)) this.emit("s", { n: "bounce" }); }
          else bv.y = 0;
          if (this.dLive) this.dLive = null;
        }
        if (this.dLive && Math.hypot(bv.x, bv.z) < 5) this.dLive = null;
        if (Math.abs(bp.z) > 9.95) { bp.z = Math.sign(bp.z) * 9.95; bv.z *= -0.7; }
        if (this.sport === "dodgeball" || this.sport === "bolos") {
          if (Math.abs(bp.x) > 17.25) { bp.x = Math.sign(bp.x) * 17.25; bv.x *= -0.5; }
        } else if (this.sport === "football" || this.sport === "hockey" || this.sport === "handball") {
          const gw = this.sport === "football" ? 2.25 : this.sport === "handball" ? 1.55 : 1.75, gh = this.sport === "football" ? 2.1 : this.sport === "handball" ? 1.65 : 1.4;
          if (bp.x > 17.25 && Math.abs(bp.z) < gw && bp.y < gh) { this.scorePoint(0, 1); return; }
          if (bp.x < -17.25 && Math.abs(bp.z) < gw && bp.y < gh) { this.scorePoint(1, 1); return; }
          if (Math.abs(bp.x) > 17.25) { bp.x = Math.sign(bp.x) * 17.25; bv.x *= this.sport === "football" ? -0.65 : -0.78; }
        } else {
          for (const hp of this.hoops) {
            const dxr = bp.x - hp.x, dzr = bp.z - hp.z, dr = Math.hypot(dxr, dzr), dyr = bp.y - hp.y;
            if (this.prevBall.y >= hp.y && bp.y <= hp.y && dr <= hp.radius - meta.radius * 0.45 && bv.y < -0.5) {
              hp.swishTimer = 0.6;
              bv.x *= 0.25; bv.z *= 0.25; bv.y = Math.min(bv.y, -2.5);
              const team = hp.side === 1 ? 0 : 1;
              const three = this.shotFrom && this.shotFrom.team === team && this.shotFrom.three;
              this.scorePoint(team, three ? 3 : 2);
              return;
            }
            const toRing = Math.abs(dr - hp.radius);
            if (toRing < meta.radius + 0.04 && Math.abs(dyr) < meta.radius + 0.04 && dr > 0.001) {
              const rnx = dxr / dr, rnz = dzr / dr, push = meta.radius + 0.05 - toRing, sg = dr >= hp.radius ? 1 : -1;
              bp.x += rnx * push * sg; bp.z += rnz * push * sg;
              bv.x += rnx * sg * 4.5; bv.z += rnz * sg * 4.5; bv.y = Math.abs(bv.y) * 0.55 + 1.5;
              this.emit("s", { n: "rim" });
            }
            const hitBoard = hp.side === 1 ? bp.x > hp.boardX - 0.35 : bp.x < hp.boardX + 0.35;
            if (hitBoard && Math.abs(bp.z) < 1.15 && bp.y > 2.45 && bp.y < 3.95) { bp.x = hp.boardX - hp.side * 0.36; bv.x = -Math.abs(bv.x) * hp.side * 0.45; this.emit("s", { n: "bounce" }); }
          }
          if (Math.abs(bp.x) > 17.25) { bp.x = Math.sign(bp.x) * 17.25; bv.x *= -0.65; }
        }
      }
    }
  }

  // ------------------------------------------------------------------ carrito desbocado (voleibol)
  simCart(dt) {
    const c = this.cart;
    if ((this.sport !== "volleyball" && this.rules !== "caos") || this.phase !== "PLAYING") { if (c.active) { c.active = false; c.fading = false; } return; }
    if (!c.active) {
      c.spawn -= this.track || this.M ? 0 : dt;
      if (c.spawn <= 0) {
        c.spawn = 9 + Math.random() * 4.5;
        Object.assign(c, { active: true, fading: false, fade: 0, x: (Math.random() - 0.5) * 23, z: 10, tiltX: 0, tiltZ: 0, spin: 0 });
        if (Math.abs(c.x) < 1.35) c.x += c.x >= 0 ? 1.8 : -1.8;
        const sb = c.x > 0 ? -1 : 1;
        c.vx = sb * (1.2 + Math.random() * 1.4); c.vz = -9.6; c.yaw = Math.atan2(c.vx, c.vz); c.ang = sb * 0.55;
        c.hit.clear();
        this.emit("s", { n: "cartRoll" });
        this.emit("b", { text: "🛒 ¡CARRITO DESBOCADO!", d: 1100, s: 1 });
        this.narrate("cart", {}, 1);
      }
      return;
    }
    if (!c.fading) {
      const torque = Math.sin(this.time * 4.5) * 0.95 + c.ang * 0.35;
      const sp = Math.hypot(c.vx, c.vz), ma = Math.atan2(c.vx, c.vz) + torque * dt;
      c.vx = Math.sin(ma) * sp; c.vz = Math.cos(ma) * sp;
      let diff = ma - c.yaw; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      c.ang = lerp(c.ang, diff * 5.2, dt * 6);
      c.yaw += c.ang * dt;
      c.x = clamp(c.x + c.vx * dt, -16.3, 16.3); c.z += c.vz * dt;
      c.tiltZ = lerp(c.tiltZ, clamp(-c.ang * 0.09, -0.18, 0.18), dt * 8);
      c.tiltX = lerp(c.tiltX, clamp(sp * 0.012, 0, 0.08), dt * 8);
      c.spin += (sp / 0.14) * dt; c.steer = clamp(diff * 1.4, -0.55, 0.55);
      for (const p of this.players) {
        if (!p.active || p.state !== "seated" || c.hit.has(p)) continue;
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
        if (d < 1.35) {
          c.hit.add(p);
          const nx = d > 0.01 ? dx / d : 0, nz = d > 0.01 ? dz / d : -1;
          this.applyHit(p, 100, nx, nz, 11.4);
          c.vx += -nx * 3.5; c.ang += (nx >= 0 ? -1 : 1) * 4.5;
          c.fading = true; c.fade = 0.68; c.vx *= 0.45; c.vz *= 0.35; c.ang += (Math.random() > 0.5 ? 1 : -1) * 3.8;
          break;
        }
      }
      if (c.z <= -10.1) { c.fading = true; c.fade = 0.68; }
    } else {
      c.fade -= dt;
      const pr = clamp(1 - c.fade / 0.68, 0, 1);
      c.x = clamp(c.x + c.vx * dt * (1 - pr * 0.65), -16.3, 16.3); c.z += c.vz * dt * (1 - pr * 0.65);
      c.yaw += c.ang * dt * (1 - pr * 0.4);
      c.spin += (Math.hypot(c.vx, c.vz) * (1 - pr) / 0.14) * dt;
      c.tiltX = lerp(c.tiltX, -0.55, dt * 6); c.tiltZ = lerp(c.tiltZ, 0.42, dt * 6);
      if (c.fade <= 0) { c.active = false; c.fading = false; }
    }
  }

  // ------------------------------------------------------------------ reloj y etapas
  tickEvents(dt) {
    if (this.ev) {
      this.ev.t -= dt;
      if (this.ev.id === "viento") { this.windX = Math.cos(this.ev.a) * 5; this.windZ = Math.sin(this.ev.a) * 3; }
      if (this.ev.t <= 0) { this.ev = null; this.windX = this.windZ = 0; this.emit("b", { text: "✅ Todo vuelve a la normalidad", d: 900, s: 1 }); }
      return;
    }
    if (this.phase !== "PLAYING") return;
    this.evNext -= dt;
    if (this.evNext > 0) return;
    this.evNext = 32 + Math.random() * 18;
    let pool = EVENTS;
    if (NOBALL.includes(this.sport)) pool = pool.filter((e) => e.id !== "lunes");
    const E = pool[Math.floor(Math.random() * pool.length)];
    this.ev = { id: E.id, t: E.t, a: Math.random() * Math.PI * 2 };
    this.emit("b", { text: `${E.name}\n${E.sub}`, d: 2000 });
    this.emit("s", { n: "chaos" });
    this.narrate("event", { name: E.name.replace(/^\S+\s/, "").replace(/[¡!]/g, "") }, 1);
  }
  evId() { return this.ev ? this.ev.id : null; }
  // efectos visuales del evento (en todos los teléfonos)
  drawEvent(dt) {
    const id = this.evId();
    const dark = id === "apagon" ? 1 : 0;
    this.evDark = THREE.MathUtils.lerp(this.evDark || 0, dark, Math.min(1, dt * 3));
    const k = 1 - this.evDark * 0.82;
    if (this.hemiLight) this.hemiLight.intensity = this.hemiBase * k;
    if (this.keyLight) this.keyLight.intensity = this.keyBase * (1 - this.evDark * 0.7);
    if (this.rimLight) this.rimLight.intensity = this.rimBase * (1 - this.evDark * 0.9);
    // linternas: un foco sobre cada jugador cuando se va la luz
    if (this.evDark > 0.02 && !this.torches) {
      this.torches = this.players.map(() => { const l = new THREE.PointLight(0xfff1c4, 0, 9, 1.6); this.scene.add(l); return l; });
    }
    if (this.torches) this.players.forEach((p, i) => { const l = this.torches[i]; l.intensity = p.active && !p.empty ? 16 * this.evDark : 0; l.position.set(p.cx, 3.2, p.cz); });
    // charcos de café
    if (id === "cafe" && !this.puddles) {
      this.puddles = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: 0x5a3214, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85 });
      const ref = this.track ? this.local || this.players[0] : null;
      for (let i = 0; i < 7; i++) {
        const c = new THREE.Mesh(new THREE.CircleGeometry(1.2 + Math.random() * 1.4, 18), m);
        c.rotation.x = -Math.PI / 2;
        c.position.set(ref ? ref.cx + (Math.random() - 0.5) * 30 : (Math.random() - 0.5) * 28, -0.265, ref ? ref.cz + (Math.random() - 0.5) * 30 : (Math.random() - 0.5) * 16);
        this.puddles.add(c);
      }
      this.scene.add(this.puddles);
    } else if (id !== "cafe" && this.puddles) { this.scene.remove(this.puddles); this.puddles = null; }
    // papeles volando (viento y lluvia de papeles)
    const papers = id === "papeles" || id === "viento";
    if (papers && !this.paperPts) {
      const n = 220, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.paperPts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.32, transparent: true, opacity: 0.9 }));
      this.paperPts.frustumCulled = false; this.paperV = new Float32Array(n * 3);
      const ref = this.local || this.players[0];
      for (let i = 0; i < n; i++) { pos[i * 3] = (ref ? ref.cx : 0) + (Math.random() - 0.5) * 40; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = (ref ? ref.cz : 0) + (Math.random() - 0.5) * 26; }
      this.scene.add(this.paperPts);
    } else if (!papers && this.paperPts) { this.scene.remove(this.paperPts); this.paperPts = null; }
    if (this.paperPts) {
      const pos = this.paperPts.geometry.attributes.position, ref = this.local || this.players[0];
      const wx = id === "viento" ? (this.windX || 4) : Math.sin(this.time) * 1.2, wz = id === "viento" ? (this.windZ || 0) : 0.4;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + wx * dt * 1.6 + Math.sin(this.time * 3 + i) * dt, y = pos.getY(i) - dt * (id === "papeles" ? 1.4 : 0.4), z = pos.getZ(i) + wz * dt * 1.6;
        if (y < -0.2 || Math.abs(x - (ref ? ref.cx : 0)) > 24 || Math.abs(z - (ref ? ref.cz : 0)) > 16) { x = (ref ? ref.cx : 0) + (Math.random() - 0.5) * 40; y = 4 + Math.random() * 6; z = (ref ? ref.cz : 0) + (Math.random() - 0.5) * 26; }
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }
  }

  clock(dt) {
    if (this.phase === "COUNT") {
      this.countT -= dt;
      const n = Math.ceil(this.countT);
      if (n !== this.lastCountShown && n >= 1) { this.lastCountShown = n; this.emit("s", { n: "click" }); }
      if (this.countT <= 0) { this.phase = this.afterCount || "PLAYING"; this.emit("s", { n: "whistle" }); }
      return;
    }
    if (this.eventsOn && this.mode !== "client") this.tickEvents(dt);
    if (this.M && this.M.clock && this.M.clock(dt)) return;
    if (this.phase === "GOAL") {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.goldenEnd) { this.endMatch(); return; }
        this.resetPositions();
      }
      return;
    }
    if (this.rules === "puntos") return;
    if (this.stage < 2 && this.phase === "PLAYING") {
      this.seconds -= dt;
      if (this.seconds < 10.5 && this.seconds > 9 && !this.said10[this.stage]) { this.said10[this.stage] = true; this.narrate("ten", {}, 1); }
      if (this.seconds <= 0) {
        if (this.blue !== this.red) { this.endMatch(); return; }
        this.stage++;
        this.serveTeam = Math.random() < 0.5 ? 0 : 1;
        if (this.stage === 1) {
          this.seconds = 60;
          const online = this.mode !== "solo";
          this.emit("b", { text: online ? "¡EMPATE! DESEMPATE SIN BOTS (1 MIN)" : "¡EMPATE! DESEMPATE 2 VS 2 (1 MIN)", d: 2000 });
          this.narrate(online ? "ot1" : "ot1solo", {}, 2);
        } else {
          this.seconds = 0;
          this.emit("b", { text: "¡EMPATE! MUERTE SÚBITA · GOL DE ORO", d: 2200 });
          this.narrate("golden", {}, 2);
        }
        this.emit("s", { n: "whistle" });
        this.resetPositions();
      }
    }
  }

  // reemplazar a un jugador desconectado por un bot
  playerLeft(uid) {
    const p = this.players.find((q) => q.human && q.uid === uid);
    if (!p || !this.isSim) return;
    p.human = false;
    const old = p.name;
    p.name = "Bot " + old.split(" ")[0];
    p.v.tag.material.map = makeNameTag(p.name, p.team, false, true);
    this.emit("b", { text: `${old} se desconectó · lo reemplaza un bot`, d: 1800, s: 1 });
    // si ya no estaba activo en la etapa, recalcular plantilla en el próximo saque
  }

  // ------------------------------------------------------------------ red: fotos del estado
  buildSnap() {
    const P = this.players.map((p) => p.active ? [1, r2(p.x), r2(p.z), r2(p.heading), r2(p.vx), r2(p.vz), ST[p.state], Math.round(p.stab), r2(p.py), r2(p.cx), r2(p.cy), r2(p.cz), r2(p.kick),
      (p.boostT > 0 ? 1 : 0) | (p.turboT > 0 ? 2 : 0) | (p.magnetT > 0 ? 4 : 0) | (p.human ? 8 : 0) | (p.sinceHit >= 5 ? 16 : 0) | (p.out ? 32 : 0),
      r2(p.cd.turbo), r2(p.cd.magnet), r2(p.cd.chaos), r2(p.boostT), r2(p.boostCd), p.goals] : [0, p.human ? 1 : 0, p.goals]);
    const c = this.cart;
    return {
      q: ++this.snapSeq, ph: this.phase, ct: r2(this.countT || 0), md: this.M ? this.M.snap() : 0, ev: this.ev ? [this.ev.id, r2(this.windX), r2(this.windZ)] : 0, bs: this.blue, rs: this.red, sec: r2(this.seconds), sg: this.stage,
      sv: this.server ? this.server.idx : -1, vt: this.vTeam, vc: this.vCount,
      b: [r2(this.ballPos.x), r2(this.ballPos.y), r2(this.ballPos.z), r2(this.ballVel.x), r2(this.ballVel.y), r2(this.ballVel.z), this.ballHolder ? this.ballHolder.idx : -1],
      p: P,
      c: c.active ? [r2(c.x), r2(c.z), r2(c.yaw), c.fading ? r2(clamp(1 - c.fade / 0.68, 0, 1)) : 0, r2(c.tiltX), r2(c.tiltZ), r2(c.steer)] : 0,
      e: this.events.filter((e) => this.time - e.at < 2.5).map(({ at, ...rest }) => rest),
      x: this.sport === "carrera" ? this.players.map((p) => (p.lap || 0) * 20000 + (p.half ? 10000 : 0) + (p.ti || 0))
        : this.sport === "bandera" && this.flags ? this.flags.flatMap((f) => [r2(f.x), r2(f.z), f.carrier ? f.carrier.idx : -1])
        : this.sport === "bolos" && this.pins ? this.pins.map((pn) => (pn.down ? 1 : 0)) : 0,
    };
  }

  applySnap(s) {
    this.lastSnapRecv = performance.now();
    this.ev = s.ev ? { id: s.ev[0], t: 1 } : null; this.windX = s.ev ? s.ev[1] : 0; this.windZ = s.ev ? s.ev[2] : 0;
    this.phase = s.ph; this.countT = s.ct || 0;
    if (this.M && s.md) this.M.apply(s.md); this.blue = s.bs; this.red = s.rs; this.seconds = s.sec; this.stage = s.sg;
    this.server = s.sv >= 0 ? this.players[s.sv] : null;
    this.vTeam = s.vt; this.vCount = s.vc;
    const [bx, by, bz, bvx, bvy, bvz, hold] = s.b;
    this.sBall = { x: bx, y: by, z: bz, vx: bvx, vy: bvy, vz: bvz, t: performance.now() };
    this.ballHolder = hold >= 0 ? this.players[hold] : null;
    s.p.forEach((a, i) => {
      const p = this.players[i];
      if (a[0] === 0) {
        p.active = false; p.goals = a[2] || 0;
        if (!a[1] && p.human) this.markBot(p);
        return;
      }
      if (!p.active) { p.x = a[1]; p.z = a[2]; }
      p.active = true;
      p.sx = a[1]; p.sz = a[2]; p.sh = a[3]; p.svx = a[4]; p.svz = a[5];
      const newState = STN[a[6]];
      p.stab = a[7]; p.py = a[8]; p.cx = a[9]; p.cy = a[10]; p.cz = a[11];
      if (a[12] > p.kick) p.kick = a[12];
      const f = a[13];
      p.boostOn = !!(f & 1); p.turboOn = !!(f & 2); p.magnetOn = !!(f & 4); p.regen = !!(f & 16); p.out = !!(f & 32);
      if (!(f & 8) && p.human) this.markBot(p);
      p.cd.turbo = a[14]; p.cd.magnet = a[15]; p.cd.chaos = a[16]; p.boostT = a[17]; p.boostCd = a[18]; p.goals = a[19];
      if (newState !== "seated" || p.state !== "seated" || !p.isLocal) { p.vx = p.svx; p.vz = p.svz; }
      if (newState === "seated" && p.state !== "seated") { p.x = p.sx; p.z = p.sz; p.heading = p.sh; }
      p.state = newState;
      p.snapT = performance.now();
    });
    if (s.x) {
      if (this.sport === "carrera") s.x.forEach((v, i) => { const q = this.players[i]; q.lap = Math.floor(v / 20000); q.half = v % 20000 >= 10000; q.ti = v % 10000; });
      else if (this.sport === "bandera" && this.flags) this.flags.forEach((f, i) => { f.x = s.x[i * 3]; f.z = s.x[i * 3 + 1]; f.carrier = s.x[i * 3 + 2] >= 0 ? this.players[s.x[i * 3 + 2]] : null; });
      else if (this.sport === "bolos" && this.pins) this.pins.forEach((pn, i) => { if (s.x[i] && !pn.down) { pn.down = true; const sp = Math.hypot(this.ballVel.x, this.ballVel.z) || 1; pn.fx = this.ballVel.x / sp; pn.fz = this.ballVel.z / sp; } else if (!s.x[i]) { pn.down = false; pn.fall = 0; } });
    }
    if (s.c) { const [x, z, yaw, prog, tx, tz, steer] = s.c; this.sCart = { x, z, yaw, prog, tx, tz, steer }; } else this.sCart = null;
    for (const e of s.e || []) if (!this.seenEvents.has(e.id)) {
      if (e.t === "end") { this.handleEvent(e); this.finish(e.r); }
      else this.handleEvent(e);
    }
  }
  markBot(p) {
    p.human = false;
    if (!p.name.startsWith("Bot")) { p.name = "Bot " + p.name.split(" ")[0]; p.v.tag.material.map = makeNameTag(p.name, p.team, false, true); }
  }

  // ------------------------------------------------------------------ cliente: suavizado y predicción
  clientUpdate(dt) {
    const now = performance.now();
    for (const p of this.players) {
      if (!p.active) continue;
      for (const k of ["kick"]) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
      const age = Math.min(0.2, (now - (p.snapT || now)) / 1000);
      const tx = p.sx + p.svx * age, tz = p.sz + p.svz * age;
      if (p.isLocal && p.state === "seated" && this.phase !== "GOAL" && this.phase !== "END" && this.phase !== "COUNT") {
        const { ax, az } = this.phase === "SERVE" && this.server === p ? { ax: 0, az: 0 } : this.localAxes();
        p.turboT = p.turboOn ? 1 : 0;
        p.boostT = p.boostOn ? Math.max(p.boostT, 0.01) : 0;
        this.moveSeated(p, ax, az, dt);
        const err = Math.hypot(tx - p.x, tz - p.z);
        if (err > 2.6) { p.x = tx; p.z = tz; }
        else { const k = Math.min(1, dt * (err > 1 ? 4 : 1.6)); p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; }
      } else {
        const k = Math.min(1, dt * 14);
        p.x += (tx - p.x) * k; p.z += (tz - p.z) * k;
        p.heading = angLerp(p.heading, p.sh, Math.min(1, dt * 12));
      }
      if (p.state === "seated") { p.cx = p.x; p.cz = p.z; p.cy = 0; }
    }
    // balón
    if (this.sBall) {
      const b = this.sBall, age = Math.min(0.25, (now - b.t) / 1000);
      let tx = b.x + b.vx * age, tz = b.z + b.vz * age, ty = b.y;
      if (this.ballHolder && HELD.includes(this.sport) && this.sport !== "basketball") {
        const h = this.ballHolder;
        const fx = Math.sin(h.heading), fz = Math.cos(h.heading), rx = Math.cos(h.heading), rz = -Math.sin(h.heading);
        this.ballPos.set(h.x + fx * 0.5 + rx * 0.45, 1.45, h.z + fz * 0.5 + rz * 0.45);
      } else if (this.ballHolder && this.sport === "basketball") {
        const h = this.ballHolder;
        h.dribble += dt * (7 + Math.hypot(h.vx, h.vz) * 1.2);
        const fx = Math.sin(h.heading), fz = Math.cos(h.heading), rx = Math.cos(h.heading), rz = -Math.sin(h.heading);
        tx = h.x + fx * 0.62 + rx * 0.36; tz = h.z + fz * 0.62 + rz * 0.36; ty = 0.22 + Math.abs(Math.sin(h.dribble)) * 0.95;
        this.ballPos.set(tx, ty, tz);
      } else if ((this.phase === "SERVE" || this.phase === "COUNT") && this.server) {
        this.attachBallToServer();
      } else {
        const g = this.sport === "basketball" ? 16.5 : 14.5;
        if (b.y > this.meta.minY + 0.02 || b.vy > 0) ty = Math.max(this.meta.minY, b.y + b.vy * age - 0.5 * g * age * age);
        const k = Math.min(1, dt * 20);
        this.ballPos.x += (tx - this.ballPos.x) * k; this.ballPos.y += (ty - this.ballPos.y) * k; this.ballPos.z += (tz - this.ballPos.z) * k;
      }
      this.ballVel.set(b.vx, b.vy, b.vz);
    }
    if (this.local) this.sendInput();
  }

  // ------------------------------------------------------------------ dibujo
  drawPlayer(p, dt) {
    const v = p.v;
    v.root.visible = p.active; v.chair.visible = p.active;
    if (!p.active) return;
    const t = this.time;
    const sp = Math.hypot(p.vx, p.vz);
    v.root.position.set(p.x, 0, p.z);
    v.root.rotation.y = p.heading;
    const own = !!(this.M && this.M.drawPlayer(p, dt));
    if (v.arrow) { v.arrow.position.y = (v.custom ? 4.35 : 3.75) + Math.sin(t * 5) * 0.08; v.arrow.rotation.y += dt * 2; v.arrow.visible = !(p.emT > 0); }
    if (p.emT > 0) {
      p.emT -= dt;
      v.emo.visible = true;
      const k = Math.min(1, (2.4 - p.emT) * 6);
      v.emo.scale.setScalar(1.15 * k * (1 + Math.sin(t * 10) * 0.05));
      v.emo.position.y = (v.custom ? 4.5 : 3.9) + (2.4 - p.emT) * 0.15;
      v.emo.material.opacity = Math.min(1, p.emT * 2);
    } else v.emo.visible = false;
    v.tag.visible = v.bar.visible = !p.out;
    if (this.M) { if (this.M.hideBars) v.bar.visible = false; if (this.M.hideTags) v.tag.visible = false; }
    if (v.custom) updateCustom(v, dt, this.time, p.state);
    const ringPulse = p.ram || p.boostOn || p.turboOn || p.boostT > 0 || p.turboT > 0;
    v.ring.scale.setScalar(ringPulse ? 1 + Math.sin(t * 18) * 0.08 : 1);

    if (own) { /* el modo dibuja al jugador */ }
    else if (p.state === "seated") {
      v.chair.position.set(p.x, 0, p.z);
      v.chair.rotation.y = p.heading;
      v.chair.rotation.z = lerp(v.chair.rotation.z, clamp(-p.vx * 0.03, -0.16, 0.16), dt * 6);
      v.chair.rotation.x = lerp(v.chair.rotation.x, clamp(sp * 0.015, 0, 0.12), dt * 6);
      v.person.position.set(0, 1.02 + Math.sin(t * 7 + p.phase) * 0.012, 0.05);
      v.person.rotation.x = lerp(v.person.rotation.x, 0, dt * 10);
      v.torso.rotation.x = clamp(sp * 0.025, 0, 0.18);
      v.head.rotation.y = lerp(v.head.rotation.y, clamp(Math.atan2(this.ballPos.x - p.x, this.ballPos.z - p.z) - p.heading, -0.7, 0.7) * 0.6, dt * 5);
      const holder = this.ballHolder === p;
      if (this.sport === "basketball" && holder) {
        const b = Math.abs(Math.sin(p.dribble));
        v.arms[1].shoulder.rotation.x = -0.55 - b * 0.45; v.arms[1].elbow.rotation.x = -0.35 + b * 0.35; v.arms[0].shoulder.rotation.x = -0.35;
      } else if ((this.sport === "handball" || this.sport === "dodgeball") && holder) {
        v.arms[1].shoulder.rotation.x = -2.5 + Math.sin(t * 6) * 0.1; v.arms[1].elbow.rotation.x = -0.4; v.arms[0].shoulder.rotation.x = -0.3;
      } else if (this.sport === "hockey") {
        const sw = p.kick > 0 ? Math.sin((p.kick / 0.26) * Math.PI) * 1.1 : 0;
        v.torso.rotation.y = sw * 0.6;
        v.arms[0].shoulder.rotation.x = -0.75 - sw * 0.5; v.arms[1].shoulder.rotation.x = -0.55 - sw * 0.5;
      } else if (this.sport === "volleyball") {
        const sw = p.kick > 0 ? Math.sin((p.kick / 0.28) * Math.PI) * 1.5 : 0;
        const ready = this.ballPos.y > 0.8 && Math.hypot(this.ballPos.x - p.x, this.ballPos.z - p.z) < 3.5 ? 0.6 : 0;
        v.arms[0].shoulder.rotation.x = -0.35 - sw - ready; v.arms[1].shoulder.rotation.x = -0.35 - sw - ready;
        v.legs[0].hip.rotation.x = 0; v.legs[1].hip.rotation.x = 0;
      } else {
        const ks = p.kick > 0 ? Math.sin((p.kick / 0.28) * Math.PI) * 1.15 : 0;
        v.legs[1].hip.rotation.x = -ks; v.legs[1].knee.rotation.x = ks * 0.6; v.legs[0].hip.rotation.x = Math.sin(t * 9) * Math.min(0.25, sp * 0.04);
        v.arms[0].shoulder.rotation.x = -0.2 + Math.sin(t * 7) * 0.08 - ks * 0.3;
        v.arms[1].shoulder.rotation.x = -0.2 - Math.sin(t * 7) * 0.08 + ks * 0.3;
      }
    } else {
      v.chair.position.set(p.cx, p.cy, p.cz);
      v.chair.rotation.y += p.cy > 0.02 ? dt * 6 : 0;
      v.person.position.set(0, p.py, p.state === "fallen" ? 0 : 0.05);
      if (p.state === "fallen") {
        v.person.rotation.x = lerp(v.person.rotation.x, -Math.PI / 2, dt * 8);
        const fl = Math.sin(t * 18 + p.idx) * 0.65;
        v.arms[0].shoulder.rotation.x = -2.2 + fl; v.arms[1].shoulder.rotation.x = -2.2 - fl;
        v.legs[0].hip.rotation.x = -0.3 + fl * 0.5; v.legs[1].hip.rotation.x = -0.3 - fl * 0.5;
        v.chair.rotation.x = lerp(v.chair.rotation.x, 1.35, dt * 5); v.chair.rotation.z = lerp(v.chair.rotation.z, 0.9, dt * 5);
      } else {
        v.chair.rotation.x = lerp(v.chair.rotation.x, 0, dt * 6); v.chair.rotation.z = lerp(v.chair.rotation.z, 0, dt * 6);
        v.person.rotation.x = lerp(v.person.rotation.x, 0, dt * 9);
        const run = sp > 0.5 ? Math.sin(t * 22) * 0.9 : 0;
        v.legs[0].hip.rotation.x = run; v.legs[1].hip.rotation.x = -run;
        v.arms[0].shoulder.rotation.x = -run * 0.8; v.arms[1].shoulder.rotation.x = run * 0.8;
      }
    }
    if (this.M && this.M.drawPost) this.M.drawPost(p, dt);
    // barra de equilibrio (se redibuja como máximo 10 veces por segundo)
    p.ghost = lerp(p.ghost, p.stab, Math.min(1, dt * 4.5));
    if (p.ghost < p.stab) p.ghost = p.stab;
    const regen = this.isSim ? (p.state === "seated" && p.sinceHit >= 5 && p.stab < MAX_STAB) || p.state === "recovering" : (p.regen && p.stab < MAX_STAB) || p.state === "recovering";
    p.regenNow = regen;
    const key = `${Math.round(p.stab)}|${Math.round(p.ghost)}|${regen}`;
    v.barT -= dt;
    if (key !== v.lastBar && v.barT <= 0) {
      drawBar(v.hb, p.stab / MAX_STAB, p.ghost / MAX_STAB, regen, p.team);
      v.lastBar = key; v.barT = 0.1;
    }
  }

  drawBall(dt) {
    this.ballGroup.position.copy(this.ballPos);
    if (this.sport !== "hockey") {
      this.ballGroup.rotation.x += this.ballVel.z * dt * 2.1;
      this.ballGroup.rotation.z -= this.ballVel.x * dt * 2.1;
    } else this.ballGroup.rotation.set(0, this.ballGroup.rotation.y + 4 * dt, 0);
    this.ballShadow.position.set(this.ballPos.x, -0.265, this.ballPos.z);
    const s = clamp(1 - this.ballPos.y * 0.14, 0.35, 1);
    this.ballShadow.scale.set(s, s, 1);
    this.ballShadow.material.opacity = 0.18 + s * 0.2;
    this.serveRing.visible = this.phase === "SERVE" && !!this.server;
    if (this.serveRing.visible) {
      this.serveRing.position.set(this.server.x, -0.24, this.server.z);
      const pu = 1 + Math.sin(this.time * 9) * 0.08;
      this.serveRing.scale.set(pu, pu, 1);
    }
    // marca de aterrizaje en voleibol
    if (this.sport === "volleyball" && this.phase === "PLAYING" && !this.ballHolder && this.ballPos.y > 1) {
      const l = {}; this.estimateLanding(l);
      this.landMark.visible = true; this.landMark.position.set(l.x, -0.25, l.z);
    } else this.landMark.visible = false;
  }

  drawTrails(dt) {
    const COL = { chispas: 0xffd166, humo: 0x8c98a4, fuego: 0xff7a1a, electrica: 0x00e5ff };
    const pos = this.trailPts.geometry.attributes.position, col = this.trailPts.geometry.attributes.color, L = this.trailLife, N = pos.count;
    const c = new THREE.Color();
    let any = false;
    for (const p of this.players) {
      if (!p.active || p.empty || !p.trail || p.trail === "ninguna" || p.state !== "seated") continue;
      const sp = Math.hypot(p.vx, p.vz);
      if (sp < 2.2) continue;
      p.trailT -= dt;
      if (p.trailT > 0) continue;
      p.trailT = 0.03;
      for (let k = 0; k < 2; k++) {
        const i = this.trailIdx = (this.trailIdx + 1) % N;
        const back = 0.6 + Math.random() * 0.2;
        pos.setXYZ(i, p.cx - Math.sin(p.heading) * back + (Math.random() - 0.5) * 0.5, -0.05 + Math.random() * 0.4, p.cz - Math.cos(p.heading) * back + (Math.random() - 0.5) * 0.5);
        if (p.trail === "arcoiris") c.setHSL((this.time * 0.8 + i * 0.03) % 1, 1, 0.55); else c.setHex(COL[p.trail] || 0xffffff);
        col.setXYZ(i, c.r, c.g, c.b);
        L[i] = 0.9; this.trailVy[i] = p.trail === "humo" ? 0.9 : p.trail === "fuego" ? 1.4 : 0.3;
      }
      any = true;
    }
    let live = any;
    for (let i = 0; i < N; i++) {
      if (L[i] <= 0) continue;
      L[i] -= dt; live = true;
      if (L[i] <= 0) { pos.setY(i, -99); col.setXYZ(i, 0, 0, 0); continue; }
      pos.setY(i, pos.getY(i) + this.trailVy[i] * dt);
      col.setXYZ(i, col.getX(i) * (1 - dt * 1.2), col.getY(i) * (1 - dt * 1.2), col.getZ(i) * (1 - dt * 1.2));
    }
    if (live) { pos.needsUpdate = true; col.needsUpdate = true; }
  }
  drawExtras(dt) {
    if (this.flagObjs && this.flags) this.flags.forEach((f, i) => {
      const o = this.flagObjs[i];
      const c = f.carrier;
      if (c) o.g.position.set(c.x - Math.sin(c.heading) * 0.5, c.state === "seated" ? 1.3 : 0, c.z - Math.cos(c.heading) * 0.5);
      else o.g.position.set(f.x, -0.28, f.z);
      o.cloth.rotation.y = Math.sin(this.time * 6 + i) * 0.25;
    });
    if (this.pinObjs) this.pins.forEach((pn, i) => {
      const o = this.pinObjs[i];
      pn.fall = lerp(pn.fall, pn.down ? 1 : 0, Math.min(1, dt * (pn.down ? 9 : 4)));
      o.body.rotation.set(pn.fz * pn.fall * 1.5, 0, -pn.fx * pn.fall * 1.5);
      o.g.visible = !(pn.down && pn.fall > 0.98 && false);
    });
  }
  drawFire(dt) {
    if (this.fireT <= 0) { this.fire.visible = false; return; }
    this.fireT -= dt;
    this.fire.visible = true;
    const pos = this.fire.geometry.attributes.position;
    for (let k = 0; k < 2; k++) {
      const i = this.fireIdx++ % pos.count;
      pos.setXYZ(i, this.ballPos.x + (Math.random() - 0.5) * 0.3, this.ballPos.y + (Math.random() - 0.5) * 0.3, this.ballPos.z + (Math.random() - 0.5) * 0.3);
    }
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + dt * 0.8);
    pos.needsUpdate = true;
    this.fire.material.opacity = Math.min(0.9, this.fireT);
  }

  // ---- repetición: se graba la jugada y se reproduce en cámara lenta después de cada gol
  recordFrame(dt) {
    // también se graba el segundo después del gol (para ver el festejo en la repetición)
    const tail = this.replay && !this.replay.frames && this.phase === "GOAL";
    if ((this.phase !== "PLAYING" && !tail) || (this.replay && !tail)) return;
    this.recT += dt;
    if (this.recT < 1 / 30) return;
    this.recT = 0;
    this.rec.push({
      p: this.players.map((q) => [q.active ? 1 : 0, q.x, q.z, q.heading, q.state, q.py, q.cx, q.cy, q.cz, q.kick, q.vx, q.vz]),
      b: [this.ballPos.x, this.ballPos.y, this.ballPos.z], h: this.ballHolder ? this.ballHolder.idx : -1,
    });
    if (this.rec.length > 240) this.rec.shift();
  }
  startReplay() {
    if (NOBALL.includes(this.sport)) return;
    if (this.settings.replay === false || this.rec.length < 20) return;
    // repetición de la jugada completa: ~4 s antes del gol y casi 1 s después, en cámara lenta
    this.replay = { frames: null, t: -0.9 };
  }
  applyReplay(dt) {
    const R = this.replay;
    if (!R) return false;
    if (this.phase !== "GOAL" && this.phase !== "END") { this.endReplay(); return false; }
    R.t += dt;
    if (R.t < 0) return false;
    if (!R.frames) { R.frames = this.rec.slice(-148); this.rec = []; if (R.frames.length < 20) { this.endReplay(); return false; } }
    const f = R.t * 30 * 0.72;
    if (f >= R.frames.length - 1) { this.endReplay(); return false; }
    const a = R.frames[Math.floor(f)], b = R.frames[Math.floor(f) + 1], k = f - Math.floor(f);
    if (!R.saved) R.saved = { p: this.players.map((q) => ({ x: q.x, z: q.z, heading: q.heading, state: q.state, py: q.py, cx: q.cx, cy: q.cy, cz: q.cz, kick: q.kick, vx: q.vx, vz: q.vz, active: q.active })), b: this.ballPos.clone(), h: this.ballHolder };
    this.players.forEach((q, i) => {
      const A = a.p[i], B = b.p[i];
      q.active = !!A[0];
      q.x = lerp(A[1], B[1], k); q.z = lerp(A[2], B[2], k); q.heading = angLerp(A[3], B[3], k); q.state = A[4];
      q.py = lerp(A[5], B[5], k); q.cx = lerp(A[6], B[6], k); q.cy = lerp(A[7], B[7], k); q.cz = lerp(A[8], B[8], k); q.kick = A[9]; q.vx = A[10]; q.vz = A[11];
    });
    this.ballPos.set(lerp(a.b[0], b.b[0], k), lerp(a.b[1], b.b[1], k), lerp(a.b[2], b.b[2], k));
    this.ballHolder = a.h >= 0 ? this.players[a.h] : null;
    this.hud.replay(true);
    return true;
  }
  restoreReplay() {
    const S = this.replay && this.replay.saved;
    if (!S) return;
    this.players.forEach((q, i) => Object.assign(q, S.p[i]));
    this.ballPos.copy(S.b); this.ballHolder = S.h;
    this.replay.saved = null;
  }
  endReplay() { this.restoreReplay(); this.replay = null; this.hud.replay(false); }
  skipReplay() {
    if (!this.replay) return;
    this.endReplay();
    if (this.isSim && this.phase === "GOAL") this.phaseTimer = Math.min(this.phaseTimer, 0.4);
  }

  drawCart(dt) {
    const o = this.cartObj;
    let c = null;
    if (this.isSim) { const s = this.cart; if (s.active) c = { x: s.x, z: s.z, yaw: s.yaw, prog: s.fading ? clamp(1 - s.fade / 0.68, 0, 1) : 0, tx: s.tiltX, tz: s.tiltZ, steer: s.steer }; }
    else c = this.sCart;
    if (!c) { o.root.visible = false; return; }
    o.root.visible = true;
    this.cartWarn.position.y = 2.4 + Math.sin(this.time * 8) * 0.12;
    if (!this.cartDisp || !o.wasVisible) this.cartDisp = { ...c };
    const d = this.cartDisp, k = this.isSim ? 1 : Math.min(1, dt * 14);
    d.x += (c.x - d.x) * k; d.z += (c.z - d.z) * k; d.yaw = angLerp(d.yaw, c.yaw, k);
    o.root.position.set(d.x, -0.14 - c.prog * 0.14, d.z);
    o.root.scale.setScalar(1 - c.prog * 0.18);
    o.body.rotation.set(c.tx, d.yaw, c.tz);
    o.setOpacity(1 - c.prog);
    this.cartSpin = (this.cartSpin || 0) + dt * 60 * (1 - c.prog);
    for (let i = 0; i < 4; i++) { o.swivels[i].rotation.y = c.steer || 0; o.rollers[i].rotation.x = this.cartSpin; }
    o.wasVisible = true;
  }

  drawLeaves(dt) {
    const t = this.time * 1000;
    for (let i = 0; i < this.leaves.length; i++) {
      const lf = this.leaves[i];
      for (const p of this.players) {
        if (!p.active) continue;
        const spd = Math.hypot(p.vx, p.vz);
        if (spd < 2.2) continue;
        const dx = lf.x - p.x, dz = lf.z - p.z, d = Math.hypot(dx, dz);
        if (d < 2.35 && lf.y < 0.8) {
          const f = (1 - d / 2.35) * (spd / 7.5), nx = d > 0.01 ? dx / d : Math.random() - 0.5, nz = d > 0.01 ? dz / d : Math.random() - 0.5;
          lf.vx += (nx * 1.4 + p.vx * 0.22) * f * dt * 14; lf.vz += (nz * 1.4 + p.vz * 0.22) * f * dt * 14;
          lf.vy += (0.55 + Math.random() * 0.45) * f * dt * 11;
          lf.vrx += (Math.random() - 0.5) * 90 * f * dt; lf.vry += (Math.random() - 0.5) * 110 * f * dt; lf.vrz += (Math.random() - 0.5) * 90 * f * dt;
        }
      }
      const bs = Math.hypot(this.ballVel.x, this.ballVel.z);
      if (bs > 4 && this.ballPos.y < 1.1) {
        const dx = lf.x - this.ballPos.x, dz = lf.z - this.ballPos.z, d = Math.hypot(dx, dz);
        if (d < 1.75) {
          const f = (1 - d / 1.75) * Math.min(1.3, bs / 12);
          lf.vx += ((dx / (d || 1)) * 1.2 + this.ballVel.x * 0.15) * f * dt * 12; lf.vz += ((dz / (d || 1)) * 1.2 + this.ballVel.z * 0.15) * f * dt * 12;
          lf.vy += 0.48 * f * dt * 10;
        }
      }
      if (this.shock.t > 0.48) {
        const dx = lf.x - this.shock.x, dz = lf.z - this.shock.z, d = Math.hypot(dx, dz);
        if (d < 6.5) { const f = 1 - d / 6.5; lf.vx += (dx / (d || 1)) * 4.5 * f * dt * 15; lf.vz += (dz / (d || 1)) * 4.5 * f * dt * 15; lf.vy += 2.2 * f * dt * 15; }
      }
      const onGround = lf.y <= -0.264 && lf.vy <= 0;
      if (!onGround) {
        lf.vy -= 2.35 * dt;
        lf.vx += Math.sin(t * 0.008 + lf.ph) * 0.35 * dt; lf.vz += Math.cos(t * 0.007 + lf.ph) * 0.35 * dt;
        lf.vx *= Math.pow(0.28, dt); lf.vz *= Math.pow(0.28, dt); lf.vy *= Math.pow(0.45, dt);
        lf.x += lf.vx * dt; lf.y += lf.vy * dt; lf.z += lf.vz * dt;
        lf.rx += lf.vrx * dt; lf.ry += lf.vry * dt; lf.rz += lf.vrz * dt;
        lf.vrx *= Math.pow(0.25, dt); lf.vry *= Math.pow(0.35, dt); lf.vrz *= Math.pow(0.25, dt);
        if (lf.y <= -0.272) { lf.y = -0.272 + (i % 5) * 0.0012; lf.vy = 0; lf.vx *= 0.25; lf.vz *= 0.25; }
      } else {
        lf.x += lf.vx * dt; lf.z += lf.vz * dt;
        lf.vx *= Math.pow(0.02, dt); lf.vz *= Math.pow(0.02, dt);
        lf.rx = lerp(lf.rx, 0, dt * 10); lf.rz = lerp(lf.rz, 0, dt * 10);
      }
      lf.x = clamp(lf.x, -16.4, 16.4); lf.z = clamp(lf.z, -9.6, 9.6);
      const dm = this.leafDummy;
      dm.position.set(lf.x, lf.y, lf.z); dm.rotation.set(lf.rx, lf.ry, lf.rz); dm.scale.set(lf.sx, 1, lf.sz);
      dm.updateMatrix();
      this.leafMesh.setMatrixAt(i, dm.matrix);
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;
    if (this.shock.t > 0) this.shock.t -= dt;
  }

  burstConfetti(x, z, team, fx = "confeti") {
    const pos = this.confetti.geometry.attributes.position, col = this.confetti.geometry.attributes.color;
    const c = new THREE.Color();
    const PAL = {
      dorado: [0xffd700, 0xffe680, 0xffb800, 0xfff4c2], corazones: [0xff2d6f, 0xff7aa8, 0xff0040, 0xffc2d6],
      billetes: [0x4caf50, 0x86d98a, 0x2e7d32, 0xc8e6c9], fuegos: [0xff3b3b, 0x3bc9ff, 0xffe23b, 0xb63bff],
    };
    const palette = PAL[fx] || (team === 0 ? [0x58b4fa, 0xffffff, 0xffd166, 0x2f78c6] : [0xff7e7e, 0xffffff, 0xffd166, 0xc83a3a]);
    this.confetti.material.size = fx === "billetes" ? 0.42 : fx === "corazones" ? 0.32 : fx === "fuegos" ? 0.3 : 0.22;
    this.confetti.material.blending = fx === "fuegos" || fx === "dorado" ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.confettiFx = fx;
    const bursts = fx === "fuegos" ? [[x - 4, z - 3, 7], [x + 3, z + 2, 8.5], [x, z + 4, 6]] : null;
    for (let i = 0; i < pos.count; i++) {
      if (bursts) {
        const b = bursts[i % 3];
        pos.setXYZ(i, b[0], b[2], b[1]);
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), s = 5 + Math.random() * 2;
        this.confettiVel.set([r * Math.cos(a) * s, u * s + 2, r * Math.sin(a) * s], i * 3);
      } else {
        pos.setXYZ(i, x + (Math.random() - 0.5), 1 + Math.random(), z + (Math.random() - 0.5));
        const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 6;
        this.confettiVel.set([Math.cos(a) * s, (fx === "billetes" ? 8 : 5) + Math.random() * 7, Math.sin(a) * s], i * 3);
      }
      c.setHex(palette[(bursts ? Math.floor(i / 3) : i) % 4]); col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    this.confettiT = fx === "fuegos" ? 2.6 : 2.2;
    this.confetti.visible = true;
  }
  drawConfetti(dt) {
    if (this.confettiT <= 0) { this.confetti.visible = false; return; }
    this.confettiT -= dt;
    const pos = this.confetti.geometry.attributes.position, v = this.confettiVel;
    for (let i = 0; i < pos.count; i++) {
      const slow = this.confettiFx === "billetes" || this.confettiFx === "corazones";
      v[i * 3 + 1] -= (this.confettiFx === "fuegos" ? 4 : 9) * dt;
      v[i * 3] *= Math.pow(0.4, dt); v[i * 3 + 2] *= Math.pow(0.4, dt); v[i * 3 + 1] = Math.max(v[i * 3 + 1], slow ? -1.2 : -2.5);
      if (slow) v[i * 3] += Math.sin(this.time * 4 + i) * 2 * dt;
      pos.setXYZ(i, pos.getX(i) + v[i * 3] * dt, Math.max(-0.25, pos.getY(i) + v[i * 3 + 1] * dt), pos.getZ(i) + v[i * 3 + 2] * dt);
    }
    pos.needsUpdate = true;
    this.confetti.material.opacity = clamp(this.confettiT, 0, 1);
  }

  updateChaseCamera(dt) {
    const T = this.track;
    let L = this.local && this.local.active ? this.local : null;
    if (!L) L = this.players.filter((q) => q.active && !q.empty).sort((a, b) => this.raceProgress(b) - this.raceProgress(a))[0];
    if (!L) return;
    const dist = { cerca: 6.5, media: 8.5, lejos: 11.5 }[this.settings.camera || "media"] || 8.5;
    // mirar en la dirección de la pista (más estable que la del jugador)
    const s0 = T.S[L.ti ?? 0], s1 = T.S[((L.ti ?? 0) + 6) % T.N];
    let fx = s1.x - s0.x, fz = s1.z - s0.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const sp = Math.hypot(L.vx, L.vz);
    if (sp > 2) { fx = fx * 0.6 + (L.vx / sp) * 0.4; fz = fz * 0.6 + (L.vz / sp) * 0.4; const l2 = Math.hypot(fx, fz) || 1; fx /= l2; fz /= l2; }
    if (!this.chase) this.chase = { fx, fz, x: L.cx, z: L.cz };
    const C = this.chase, k = Math.min(1, dt * 3.5);
    C.fx += (fx - C.fx) * Math.min(1, dt * 2.6); C.fz += (fz - C.fz) * Math.min(1, dt * 2.6);
    C.x += (L.cx - C.x) * Math.min(1, dt * 10); C.z += (L.cz - C.z) * Math.min(1, dt * 10);
    let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake -= dt; sx = (Math.random() - 0.5) * this.shake * 0.5; sy = (Math.random() - 0.5) * this.shake * 0.5; }
    const fn = Math.hypot(C.fx, C.fz) || 1;
    const bx = C.fx / fn, bz = C.fz / fn;
    this.camera.position.set(C.x - bx * dist + sx, 1.2 + dist * 0.62 + sy, C.z - bz * dist);
    this.camera.lookAt(C.x + bx * 5, 0.6, C.z + bz * 5);
    // la sombra sigue al jugador
    if (this.keyLight) { this.keyLight.position.set(C.x + this.keyOff.x * 0.8, this.keyOff.y, C.z + this.keyOff.z * 0.8); this.keyLight.target.position.set(C.x, 0, C.z); }
    if (k < 0) this.camT = null;
  }

  updateCamera(dt, inReplay = false) {
    if (this.M && this.M.camera(dt)) return;
    if (this.track && !inReplay) { this.updateChaseCamera(dt); return; }
    // ancho de cancha visible según el ajuste de cámara; la distancia se calcula para la pantalla del teléfono
    const W = inReplay ? 17 : { cerca: 21, media: 27, lejos: 36 }[this.settings.camera || "media"] || 27;
    const hh = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), hw = hh * this.camera.aspect;
    const dist = clamp(Math.max(W / (2 * hw), (W * 0.52) / (2 * hh)), 12, 48);
    const L = this.local && this.local.active && !inReplay ? this.local : null;
    let fx = L ? L.x * 0.62 + this.ballPos.x * 0.38 : this.ballPos.x * (inReplay ? 0.95 : 0.7);
    let fz = L ? L.z * 0.45 + this.ballPos.z * 0.3 : this.ballPos.z * (inReplay ? 0.6 : 0.3);
    const mx = Math.max(0, 19 - W / 2);
    fx = clamp(fx, -mx, mx); fz = clamp(fz, -4.5, 4.5);
    if (!this.camT) this.camT = { x: fx, z: fz, d: dist };
    const k = Math.min(1, dt * 3.2);
    this.camT.x += (fx - this.camT.x) * k; this.camT.z += (fz - this.camT.z) * k; this.camT.d += (dist - this.camT.d) * Math.min(1, dt * 4);
    let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake -= dt; sx = (Math.random() - 0.5) * this.shake * 0.5; sy = (Math.random() - 0.5) * this.shake * 0.5; }
    const d = this.camT.d;
    this.camera.position.set(this.camT.x + sx, 0.4 + d * 0.66 + sy, this.camT.z + d * 0.75);
    this.camera.lookAt(this.camT.x, 0.4, this.camT.z);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ------------------------------------------------------------------ HUD
  updateHud() {
    if (this.charge && !this.canCharge()) this.charge = null;
    const L = this.local;
    const sec = Math.max(0, this.seconds);
    const st = {
      blue: this.blue, red: this.red,
      clock: this.rules === "puntos" ? `A ${this.target}` : this.stage === 2 ? "GOL ORO" : `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`,
      stage: this.stageLabel(),
      stab: L ? L.stab : 100, ghost: L ? L.ghost : 100, regen: L ? L.regenNow : false, active: L ? L.active : false,
      boostT: L ? L.boostT : 0, boostCd: L ? L.boostCd : 0,
      cd: L ? L.cd : { turbo: 0, magnet: 0, chaos: 0 },
      turboOn: L ? (L.turboT > 0 || L.turboOn) : false, magnetOn: L ? (L.magnetT > 0 || L.magnetOn) : false, chaosOn: this.shockVis > 0,
      action: this.phase === "SERVE" && this.server === L ? "SACAR" : this.meta.action,
      pass: !DASH.includes(this.sport), passLabel: this.sport === "volleyball" ? "COLOCAR" : "PASAR",
      info: this.sport === "carrera" && L && L.active ? `VUELTA ${Math.min(LAPS, (L.lap || 0) + 1)}/${LAPS} · POSICIÓN ${this.racePos(L)}°`
        : this.sport === "bandera" && this.flags ? (this.flags[1 - (L ? L.team : 0)].carrier === L ? "🚩 ¡LLEVA LA BANDERA A TU BASE!" : this.flags[L ? L.team : 0].carrier ? "⚠️ ¡TE ROBARON LA BANDERA!" : "🚩 ROBA LA BANDERA RIVAL")
        : this.sport === "bolos" && this.pins ? `🎳 PAPELERAS EN PIE · ${this.tn[0]} ${this.pins.filter((q) => q.owner === 0 && !q.down).length} · ${this.tn[1]} ${this.pins.filter((q) => q.owner === 1 && !q.down).length}` : null,
      volley: this.sport === "volleyball" ? { serve: this.phase === "SERVE", serveTeam: this.server ? this.server.team : 0, team: this.vTeam, count: this.vCount } : null,
      net: this.session ? this.session.mode : null,
      lag: this.mode === "client" ? performance.now() - this.lastSnapRecv : 0,
      skip: this.phase === "PLAYING" && this.allHumansOut(),
      count: this.phase === "COUNT" ? Math.max(1, Math.ceil(this.countT)) : 0,
      charge: this.charge ? clamp((this.time - this.charge.t0 - 0.1) / 0.85, 0, 1) : 0,
      teams: this.tn,
    };
    if (this.M) {
      const m = this.M.hud() || {};
      for (const k in m) if (m[k] !== undefined && m[k] !== null) st[k] = m[k];
      if (!m.btns) st.btns = null;
      st.skip = false;
      if (m.cd) st.cd = { turbo: 0, magnet: 0, chaos: 0, extra: 0, ...m.cd };
      if (m.boostCd !== undefined) st.boostCd = m.boostCd;
    }
    this.hud.update(st);
  }

  // ------------------------------------------------------------------ bucle principal
  loop(now) {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame((t) => this.loop(t));
    let dt = Math.min((now - this.lastT) / 1000 || 0, 0.033);
    this.lastT = now;
    if (this.paused) { this.renderer.render(this.scene, this.camera); return; }
    // pausa de impacto (golpes fuertes): el juego va muy lento un instante
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.12; }
    this.time += dt;
    if (this.isSim) {
      this.players.forEach((p) => this.simPlayer(p, dt));
      this.physics(dt);
      this.simCart(dt);
      if (this.phase !== "END") this.clock(dt);
      if (this.mode === "host" && now - this.lastSnapSent > 50) {
        this.lastSnapSent = now;
        const snap = this.buildSnap();
        const important = this.events.some((e) => (e.t === "g" || e.t === "end") && this.time - e.at < 0.1);
        this.session.sendSnap(snap, important || this.phase === "END");
      }
    } else this.clientUpdate(dt);

    this.recordFrame(dt);
    const inReplay = this.applyReplay(dt);
    this.players.forEach((p) => this.drawPlayer(p, inReplay ? dt * 0.55 : dt));
    this.drawBall(dt);
    this.drawFire(dt);
    this.drawExtras(dt);
    this.drawTrails(dt);
    if (this.track) this.drawRaceMap();
    if (this.M) this.M.draw(dt);
    this.drawCart(dt);
    this.drawLeaves(dt);
    this.drawConfetti(dt);
    if (this.shockVis > 0) {
      this.shockVis -= dt;
      const pr = 1 - this.shockVis / 0.55;
      this.shockMesh.scale.setScalar(1 + pr * 8.5);
      this.shockMesh.material.opacity = (1 - pr) * 0.85;
    } else this.shockMesh.material.opacity = 0;
    this.arena.update(now, dt);
    this.drawEvent(dt);
    this.updateCamera(dt, inReplay);
    this.updateHud();
    this.renderer.render(this.scene, this.camera);
    if (inReplay) this.restoreReplay();
  }

  // solo para pruebas: simula sin dibujar
  fastForward(sec, dt = 1 / 30) {
    for (let t = 0; t < sec && this.phase !== "END"; t += dt) {
      this.time += dt;
      this.players.forEach((p) => this.simPlayer(p, dt));
      this.physics(dt);
      this.simCart(dt);
      this.clock(dt);
      if (this.mode === "host") this.buildSnap();
    }
    return { phase: this.phase, blue: this.blue, red: this.red, stage: this.stage, sec: this.seconds, active: this.players.map((p) => p.active ? 1 : 0).join("") };
  }

  setPaused(v) { if (this.mode === "solo") this.paused = v; }

  destroy() {
    this.destroyed = true;
    if (this.M) try { this.M.dispose(); } catch (e) {}
    if (this.mapCv) { this.mapCv.remove(); this.mapCv = null; }
    cancelAnimationFrame(this.raf);
    removeEventListener("resize", this.onResize);
    removeEventListener("keydown", this.onKeyDown);
    removeEventListener("keyup", this.onKeyUp);
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
