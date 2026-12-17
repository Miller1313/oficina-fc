import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { App } from "@capacitor/app";
import { Game, SPORTS, RULES, EMOTES } from "./game/game.js";
import { narrator } from "./narrator.js";
import { assets, makeCustomCharacter, updateCustom } from "./game/assets.js";
import { makeChair, makeCharacter, dressCharacter } from "./game/models.js";
import { profile, CHAIRS, ACHIEVEMENTS, LEAGUES, STORY, DAILY_REWARDS } from "./profile.js";
import { social, checkUpdate } from "./net/social.js";
import * as THREE from "three";
import { ARENAS } from "./game/arenas.js";
import { createHud, bindControls } from "./ui/hud.js";
import { sfx } from "./audio.js";
import { fb, MAX_PLAYERS } from "./net/firebase.js";
import { Session } from "./net/session.js";
import { voice } from "./net/voice.js";
import { signals } from "./net/signals.js";
import { WEB_URL, APK_URL } from "./config.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BUILD = parseInt(__BUILD__, 10) || 0;
$("#version").textContent = "v1.0." + __BUILD__;

// ---------------------------------------------------------------- ajustes guardados
const store = {
  get(k, d) { try { const v = localStorage.getItem("ofc-" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("ofc-" + k, JSON.stringify(v)); } catch {} },
};
const isLowEnd = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3;
const settings = Object.assign({ quality: isLowEnd ? "baja" : "media", camera: "media", sound: true, vibration: true, narrator: true, opacity: "1", layout: "clasica", replay: true }, store.get("settings", {}));
sfx.enabled = settings.sound;
narrator.enabled = settings.narrator;
if (settings.models !== "clasico") assets.load();
assets.loadChairs();
async function ensureAssets() {
  if (settings.models === "clasico" || assets.ready) { await Promise.race([assets.loadChairs(), new Promise((r) => setTimeout(r, 8000))]); return; }
  loading(true, "Cargando personajes…");
  await Promise.race([assets.load(), new Promise((r) => setTimeout(r, 12000))]);
  loading(false);
}
const inName = $("#inName");
inName.value = store.get("name", "");
const paintName = () => { $("#profName").textContent = inName.value.trim() || "Pon tu nombre"; };
inName.addEventListener("input", () => { store.set("name", inName.value.trim()); paintName(); social.setName(myName()); });
paintName();
let afterName = null;
function askName(then) {
  afterName = then || null;
  openModal("name");
  setTimeout(() => inName.focus(), 80);
}
$("#btnProfile").addEventListener("click", () => askName());
const nameDone = () => {
  if (!inName.value.trim()) { inName.focus(); return; }
  $("#mdl-name").classList.remove("show");
  inName.blur();
  const f = afterName; afterName = null; if (f) f();
};
$("#nameOk").addEventListener("click", nameDone);
inName.addEventListener("keydown", (e) => { if (e.key === "Enter") nameDone(); });
const myName = () => (inName.value.trim() || "Jugador").slice(0, 14);

// ---------------------------------------------------------------- navegación
let current = "home";
const history = [];
function show(name, push = true) {
  if (push && current !== name) history.push(current);
  $$(".screen").forEach((s) => s.classList.remove("active"));
  $("#scr-" + name).classList.add("active");
  current = name;
}
function back() {
  if (["settings", "howto", "name"].some((m) => $("#mdl-" + m).classList.contains("show"))) { closeModals(); return; }
  if (current === "game") { openPause(); return; }
  if (current === "lobby") { leaveRoom(); return; }
  const prev = history.pop() || "home";
  show(prev === "game" || prev === "lobby" && !room.code ? "home" : prev, false);
}
$$("[data-back]").forEach((b) => b.addEventListener("click", back));
const openModal = (id) => $("#mdl-" + id).classList.add("show");
const closeModals = () => $$(".modal").forEach((m) => { if (m.id !== "mdl-end" && m.id !== "mdl-pause") m.classList.remove("show"); });
$$("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest(".modal").classList.remove("show")));
function loading(on, txt = "Cargando…") { $("#loading").classList.toggle("show", on); $("#loadingTxt").textContent = txt; }
function toast(text, ms = 2600) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = text;
  $("#toastTop").appendChild(t);
  setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 400); }, ms);
}
document.addEventListener("click", (e) => { if (e.target.closest("button,.card,.chips span")) { sfx.init(); sfx.play("click"); } }, true);

// ---------------------------------------------------------------- ajustes
function bindChips(sel, get, setv) {
  const box = $(sel);
  const paint = () => box.querySelectorAll("span").forEach((s) => s.classList.toggle("sel", s.dataset.v === String(get())));
  box.addEventListener("click", (e) => { const s = e.target.closest("span"); if (!s) return; setv(s.dataset.v); paint(); });
  paint();
  return paint;
}
bindChips("#setQuality", () => settings.quality, (v) => { settings.quality = v; store.set("settings", settings); });
bindChips("#setCamera", () => settings.camera, (v) => { settings.camera = v; store.set("settings", settings); });
const applyControls = () => {
  document.documentElement.style.setProperty("--ctl-op", settings.opacity);
  document.body.classList.remove("lay-clasica", "lay-arco", "lay-fila");
  document.body.classList.add("lay-" + settings.layout);
};
applyControls();
bindChips("#setOpacity", () => String(settings.opacity), (v) => { settings.opacity = v; store.set("settings", settings); applyControls(); });
bindChips("#setLayout", () => settings.layout, (v) => { settings.layout = v; store.set("settings", settings); applyControls(); });
$("#btnSkip").addEventListener("click", () => { if (game) game.requestSkip(); });
$("#replayTag").addEventListener("click", () => { if (game) game.skipReplay(); });
bindChips("#setReplay", () => (settings.replay !== false ? "1" : "0"), (v) => { settings.replay = v === "1"; store.set("settings", settings); });
// pestañas de ajustes
$$(".set-nav [data-tab]").forEach((b) => b.addEventListener("click", () => {
  $$(".set-nav [data-tab]").forEach((x) => x.classList.toggle("sel", x === b));
  $$(".set-tab").forEach((t) => t.classList.toggle("show", t.dataset.tab === b.dataset.tab));
}));
$("#setName").addEventListener("click", () => { $("#mdl-settings").classList.remove("show"); askName(); });
$("#verTxt").textContent = `v1.0.${__BUILD__} · ${Capacitor.isNativePlatform() ? "App Android" : "Navegador"}`;
bindChips("#setModels", () => settings.models || "propios", (v) => { settings.models = v; store.set("settings", settings); if (v !== "clasico") assets.load(); });
bindChips("#setNarr", () => (settings.narrator ? "1" : "0"), (v) => { settings.narrator = v === "1"; narrator.enabled = settings.narrator; store.set("settings", settings); });
bindChips("#setSound", () => (settings.sound ? "1" : "0"), (v) => { settings.sound = v === "1"; sfx.enabled = settings.sound;
narrator.enabled = settings.narrator; store.set("settings", settings); });
bindChips("#setVib", () => (settings.vibration ? "1" : "0"), (v) => { settings.vibration = v === "1"; store.set("settings", settings); });

// ---------------------------------------------------------------- configuración del partido
const pick = { sport: "random", arena: "random", minutes: 3, diff: "normal", rules: "clasico", format: "partido", names: store.get("teamNames", ["", ""]) };
let setupMode = "solo";
let story = null; // nivel del modo historia en curso
const NEW_SPORTS = ["boxeo", "sumo", "almohadas", "beisbol", "golf", "curling", "ligas"];
function renderSetupCards() {
  const sc = $("#sportCards");
  sc.innerHTML = `<div class="card" data-v="random"><div class="em">🎲</div><b>ALEATORIO</b></div>` +
    Object.entries(SPORTS).map(([k, s]) => `<div class="card" data-v="${k}">${NEW_SPORTS.includes(k) ? `<i class="new">NUEVO</i>` : ""}<div class="em">${s.emoji}</div><b>${s.name}</b></div>`).join("");
  const ac = $("#arenaCards");
  ac.innerHTML = `<div class="card" data-v="random"><div class="em">🎲</div><b>ALEATORIO</b></div>` +
    Object.entries(ARENAS).map(([k, a]) => `<div class="card arena-${k}" data-v="${k}"><div class="em">${a.emoji}</div><b>${a.name.toUpperCase()}</b></div>`).join("");
  const paint = () => {
    sc.querySelectorAll(".card").forEach((c) => c.classList.toggle("sel", c.dataset.v === pick.sport));
    ac.querySelectorAll(".card").forEach((c) => c.classList.toggle("sel", c.dataset.v === pick.arena));
    $("#sportDesc").textContent = pick.sport === "random" ? "🎲 Que decida la suerte" : (SPORTS[pick.sport] || {}).desc || "";
    $("#arenaDesc").textContent = pick.arena === "random" ? "🎲 Cualquier escenario" : (ARENAS[pick.arena] || {}).desc || "";
    paintSum();
  };
  sc.onclick = (e) => { const c = e.target.closest(".card"); if (c) { pick.sport = c.dataset.v; paint(); setTimeout(() => setupTab("arena"), 220); } };
  ac.onclick = (e) => { const c = e.target.closest(".card"); if (c) { pick.arena = c.dataset.v; paint(); } };
  paint();
}
function setupTab(t) {
  $$(".sx-tabs [data-stab]").forEach((b) => b.classList.toggle("sel", b.dataset.stab === t));
  $$(".sx-page").forEach((p) => p.classList.toggle("show", p.dataset.stab === t));
}
$$(".sx-tabs [data-stab]").forEach((b) => b.addEventListener("click", () => setupTab(b.dataset.stab)));
function paintSum() {
  const sp = pick.sport === "random" ? { emoji: "🎲", name: "ALEATORIO" } : SPORTS[pick.sport] || { emoji: "🎲", name: "ALEATORIO" };
  const ar = pick.arena === "random" ? { emoji: "🎲", name: "Aleatorio" } : ARENAS[pick.arena] || { emoji: "🎲", name: "Aleatorio" };
  const ru = RULES[pick.rules] ? RULES[pick.rules].name : "CLÁSICO";
  const df = { facil: "FÁCIL", normal: "NORMAL", dificil: "DIFÍCIL" }[pick.diff] || "NORMAL";
  $("#setupSum").innerHTML = `<button data-stab="sport"><span>${sp.emoji}</span><b>${esc(sp.name)}</b></button><button data-stab="arena"><span>${ar.emoji}</span><b>${esc(ar.name.toUpperCase())}</b></button><button data-stab="rules"><span>⚙️</span><b>${pick.minutes}' · ${ru}${pick.format === "torneo" ? " · TORNEO" : ""}${setupMode === "solo" ? " · " + df : ""}</b></button>`;
}
$("#setupSum").addEventListener("click", (e) => { const b = e.target.closest("[data-stab]"); if (b) setupTab(b.dataset.stab); });
$(".sx-page.rules").addEventListener("click", () => setTimeout(paintSum, 0));
// ---- lista de equipos (solo: tú + bots; en línea: cuántos bots por equipo)
pick.slots = store.get("slots", { myTeam: 0, bots: [2, 3] });
pick.botMode = "auto"; pick.botsT = [2, 2];
function setupHumans() {
  if (setupMode === "solo") return [[], []].map((x, t) => (t === pick.slots.myTeam ? [{ name: myName(), me: true }] : []));
  const out = [[], []];
  if (setupMode === "edit" && room.data) for (const p of buildRoster(room.data)) if (p.human) out[p.team ?? 0].push({ name: p.name, me: p.uid === fb.uid });
  if (setupMode === "host") out[0].push({ name: myName(), me: true });
  return out;
}
function setupBots(t, humans) {
  if (setupMode === "solo") return Math.min(pick.slots.bots[t], 3 - humans[t].length);
  if (pick.botMode === "auto") return 3 - humans[t].length;
  return Math.min(pick.botsT[t], 3 - humans[t].length);
}
function renderRoster() {
  const H = setupHumans();
  for (const t of [0, 1]) {
    const nb = setupBots(t, H);
    let html = H[t].map((h) => `<div class="rslot ${h.me ? "me" : "human"}"><span class="av">${h.me ? "⭐" : "🧑‍💼"}</span><span class="nm">${esc(h.name)}</span>${h.me ? "<span class='x'>TÚ</span>" : ""}</div>`).join("");
    for (let i = 0; i < nb; i++) html += `<div class="rslot bot" data-t="${t}" data-a="del"><span class="av">🤖</span><span class="nm">${["Godínez", "Pasante", "Cafetera", "Auditor", "RRHH", "Soporte"][t * 3 + i]}</span><span class="x">✕</span></div>`;
    for (let i = H[t].length + nb; i < 3; i++) html += `<div class="rslot empty" data-t="${t}" data-a="add">＋ BOT</div>`;
    $("#rost" + t).innerHTML = html;
  }
  $("#rostSwap").style.display = setupMode === "solo" ? "" : "none";
  $("#rostAuto").textContent = setupMode === "solo" ? "🤖 LLENAR" : pick.botMode === "auto" ? "🤖 BOTS: AUTO" : "✋ BOTS: MANUAL";
  $("#rostAuto").classList.toggle("on", setupMode !== "solo" && pick.botMode === "auto");
  $("#rostHelp").textContent = setupMode === "solo" ? "Toca ＋ para poner un bot · toca un bot para quitarlo"
    : pick.botMode === "auto" ? "Los puestos que no usen tus amigos se llenan con bots"
    : "Tus amigos ocupan los puestos libres · toca para poner o quitar bots";
}
function rosterTap(e) {
  const el = e.target.closest(".rslot[data-a]"); if (!el) return;
  const t = +el.dataset.t, add = el.dataset.a === "add";
  if (setupMode === "solo") {
    const b = pick.slots.bots.slice(); b[t] = Math.max(0, Math.min(3, b[t] + (add ? 1 : -1)));
    pick.slots.bots = b;
  } else {
    if (pick.botMode === "auto") { const H = setupHumans(); pick.botsT = [0, 1].map((k) => 3 - H[k].length); pick.botMode = "manual"; }
    pick.botsT[t] = Math.max(0, Math.min(3, pick.botsT[t] + (add ? 1 : -1)));
  }
  sfx.play && sfx.play("click");
  renderRoster();
}
$("#rost0").addEventListener("click", rosterTap);
$("#rost1").addEventListener("click", rosterTap);
$("#rostSwap").addEventListener("click", () => {
  const s = pick.slots, other = 1 - s.myTeam;
  if (s.bots[other] >= 3) s.bots[other] = 2;
  s.myTeam = other; renderRoster();
});
$("#rostAuto").addEventListener("click", () => {
  if (setupMode === "solo") { pick.slots.bots = [0, 1].map((t) => (t === pick.slots.myTeam ? 2 : 3)); }
  else pick.botMode = pick.botMode === "auto" ? "manual" : "auto";
  renderRoster();
});
renderSetupCards();
const paintMin = bindChips("#minChips", () => String(pick.minutes), (v) => (pick.minutes = +v));
bindChips("#diffChips", () => pick.diff, (v) => (pick.diff = v));
const RULE_NOTES = {
  clasico: "Clásico: por tiempo; si hay empate, desempate de 1 minuto y luego muerte súbita.",
  puntos: "A puntos: sin reloj, gana el primero en llegar (5 goles, 15 en baloncesto, 11 en voleibol, 7 en balonmano, 5 rondas).",
  caos: "Caos: habilidades se recargan el doble de rápido, los bots usan poderes y el carrito aparece en todos los deportes.",
};
const paintRules = bindChips("#rulesChips", () => pick.rules, (v) => { pick.rules = v; $("#rulesNote").textContent = RULE_NOTES[v]; });
const paintFormat = bindChips("#formatChips", () => pick.format || "partido", (v) => { pick.format = v; });
const paintEvents = bindChips("#eventChips", () => (pick.events === false ? "no" : "si"), (v) => { pick.events = v === "si"; });
function openSetup(mode) {
  setupMode = mode === "story" ? "solo" : mode;
  $("#setupTitle").textContent = mode === "solo" ? "PARTIDO SOLO" : mode === "host" ? "CREAR SALA" : "CAMBIAR PARTIDO";
  $("#setupGo").textContent = mode === "solo" ? "¡A JUGAR!" : mode === "host" ? "CREAR SALA" : "GUARDAR";
  $("#diffBox").style.display = "";
  if (mode === "edit" && room.data && room.data.cfg) Object.assign(pick, room.data.cfg);
  if (mode !== "solo") {
    const c = (mode === "edit" && room.data && room.data.cfg) || {};
    pick.botMode = c.botMode || (c.bots === false ? "manual" : "auto");
    pick.botsT = c.botsT ? c.botsT.slice() : c.bots === false ? [0, 0] : [2, 2];
  }
  story = mode === "story" ? story : null;
  $("#setupStory").textContent = "";
  renderSetupCards(); paintMin(); paintRules(); paintFormat(); paintEvents(); $("#rulesNote").textContent = RULE_NOTES[pick.rules] || RULE_NOTES.clasico;
  renderRoster(); setupTab("sport"); paintSum();
  const nm = pick.names || ["", ""];
  $("#inTeam0").value = nm[0] || ""; $("#inTeam1").value = nm[1] || "";
  show("setup");
}
const resolve = (v, list) => (v === "random" ? list[Math.floor(Math.random() * list.length)] : v);

// ---------------------------------------------------------------- inicio
$$("[data-go]").forEach((b) => b.addEventListener("click", () => {
  const go = b.dataset.go;
  sfx.init();
  if (go === "settings") return openModal("settings");
  if (go === "shop") return openShop();
  if (go === "profile") return openProfile();
  if (go === "friends") return openFriends(false);
  if (go === "story") return openStory();
  if (go === "retos") return openRetos();
  if (go === "howto") return openModal("howto");
  if ((go === "host" || go === "join") && !inName.value.trim()) { askName(() => b.click()); return; }
  if (go === "solo" || go === "host") return openSetup(go);
  if (go === "join") { show("join"); setTimeout(() => $("#inCode").focus(), 50); }
}));
const cfgFromPick = () => { const { slots, ...c } = pick; return { ...c, bots: c.botMode === "auto" || c.botsT.some((n) => n > 0), botsT: c.botsT.slice() }; };
const readNames = () => { pick.names = [$("#inTeam0").value.trim().toUpperCase(), $("#inTeam1").value.trim().toUpperCase()]; store.set("teamNames", pick.names); };
const teamNamesOf = (n) => [(n && n[0]) || "AZUL", (n && n[1]) || "ROJO"];
$("#setupGo").addEventListener("click", () => {
  readNames();
  store.set("slots", pick.slots);
  if (setupMode === "solo") {
    const H = setupHumans();
    if (H[0].length + setupBots(0, H) < 1 || H[1].length + setupBots(1, H) < 1) return toast("Cada equipo necesita al menos un jugador");
  }
  if (setupMode === "solo") startSolo();
  else if (setupMode === "host") createRoom();
  else { fb.updateRoom(room.code, { cfg: cfgFromPick() }).catch(() => {}); show("lobby", false); }
});

// ---------------------------------------------------------------- juego
const hud = createHud();
let game = null, session = null, lastSolo = null;
bindControls(() => game);
let wakeLock = null;

async function goImmersive() {
  try { if (!Capacitor.isNativePlatform() && document.documentElement.requestFullscreen && matchMedia("(pointer:coarse)").matches) await document.documentElement.requestFullscreen(); } catch {}
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape"); } catch {}
  try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request("screen"); } catch {}
}

async function launchGame(opts) {
  // boxeo y almohadas: personajes 3D de pie con sus animaciones
  if (["boxeo", "almohadas"].includes(opts.sport)) {
    loading(true, "Cargando animaciones…");
    await Promise.race([Promise.all([assets.load(), assets.loadPack("boxeo"), assets.loadPack("almohadas")]), new Promise((r) => setTimeout(r, 25000))]);
    loading(false);
  }
  stopGame();
  hud.reset();
  $("#mdl-end").classList.remove("show");
  $("#mdl-pause").classList.remove("show");
  document.body.classList.toggle("online", opts.mode !== "solo");
  $$(".online-only").forEach((e) => (e.style.display = opts.mode === "solo" ? "none" : ""));
  show("game");
  goImmersive();
  $("#emoteBar").classList.remove("show");
  game = new Game({ mount: $("#game"), hud, settings, narrate: (t, p) => narrator.say(t, p), ...opts, onEnd: (r) => onGameEnd({ ...r, myTeam: game && game.local ? game.local.team : 0, myIdx: game && game.local ? game.local.idx : 0, roster: opts.roster, online: opts.mode !== "solo", tourIn: opts.tour || null }) });
}
function stopGame() {
  if (game) { game.destroy(); game = null; }
  narrator.stop();
  if (session) { session.close(); session = null; }
  try { wakeLock && wakeLock.release(); } catch {}
  $("#gameChat").classList.remove("show");
}

const BOT_NAMES = ["Godínez", "Contadora", "Pasante", "RRHH", "Gerente", "Cafetera", "Soporte", "Auditor"];
const chairOf = (id) => CHAIRS.find((c) => c.id === id) || (id && String(id).startsWith("m-") ? { id, model: id } : CHAIRS[0]);
function myChar() {
  const id = profile.data.char;
  if (id === "clasico") return "clasico";
  const c = assets.getChar(id);
  if (c && profile.ownsChar(c.id, c.precio)) return c.id;
  const free = assets.chars.find((x) => !x.precio);
  return free ? free.id : "clasico";
}
const defaultBotChar = () => { const free = assets.chars.find((x) => !x.precio); return free ? free.id : null; };
let tour = null; // torneo en curso (solo)
function newTour() {
  const all = Object.keys(SPORTS);
  const sports = [];
  while (sports.length < 3) { const x = all[Math.floor(Math.random() * all.length)]; if (!sports.includes(x)) sports.push(x); }
  return { n: 3, round: 1, sports, arenas: sports.map(() => resolve(pick.arena, Object.keys(ARENAS))), pts: [0, 0], gd: [0, 0], log: [] };
}
async function startSolo(nextRound = false) {
  await ensureAssets();
  if (!nextRound) tour = pick.format === "torneo" && !story ? newTour() : null;
  const sport = tour ? tour.sports[tour.round - 1] : resolve(pick.sport, Object.keys(SPORTS));
  const arena = tour ? tour.arenas[tour.round - 1] : resolve(pick.arena, Object.keys(ARENAS));
  const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
  const S = pick.slots || { myTeam: 0, bots: [2, 3] };
  const meP = { name: myName(), human: true, uid: "me", char: myChar(), chairSkin: chairOf(profile.data.chair), fx: profile.data.fx, trail: profile.data.trail, acc: profile.data.acc };
  const roster = [];
  let bi = 0;
  for (const t of [0, 1]) {
    const list = [];
    if (t === S.myTeam) list.push(meP);
    for (let i = 0; i < S.bots[t] && list.length < 3; i++) list.push({ name: "Bot " + names[bi++], human: false, uid: null, char: defaultBotChar() });
    while (list.length < 3) list.push({ uid: null, name: "Libre", human: false, empty: true });
    roster.push(...list);
  }
  lastSolo = { sport: pick.sport, arena: pick.arena };
  if (story) {
    launchGame({ mode: "solo", sport: story.sport, arena: story.arena, roster, minutes: story.minutes, difficulty: story.diff, rules: story.rules, myUid: "me",
      teamNames: [teamNamesOf(pick.names)[0] === "AZUL" ? "PASANTES" : teamNamesOf(pick.names)[0], story.dept.toUpperCase().slice(0, 12)], tourLabel: `HISTORIA ${STORY.indexOf(story) + 1}/${STORY.length}` });
    return;
  }
  launchGame({ mode: "solo", sport, arena, roster, minutes: tour ? Math.min(pick.minutes, 2) : pick.minutes, difficulty: pick.diff, rules: pick.rules, events: pick.events !== false, myUid: "me",
    teamNames: teamNamesOf(pick.names), tourLabel: tour ? `TORNEO ${tour.round}/${tour.n}` : "" });
}

let lastEnd = null;
function tourAfter(t, r) {
  if (!t) return null;
  const T = JSON.parse(JSON.stringify(t));
  if (r.winner === 0) T.pts[0] += 3; else if (r.winner === 1) T.pts[1] += 3; else { T.pts[0]++; T.pts[1]++; }
  T.gd[0] += r.blue - r.red; T.gd[1] += r.red - r.blue;
  T.log.push(`${SPORTS[r.sport] ? SPORTS[r.sport].emoji : ""} ${r.blue}-${r.red}`);
  T.done = T.round >= T.n;
  T.champ = T.pts[0] > T.pts[1] ? 0 : T.pts[1] > T.pts[0] ? 1 : T.gd[0] >= T.gd[1] ? 0 : 1;
  return T;
}
function onGameEnd(r) {
  const me = r.myTeam ?? 0;
  const res = r.winner === -1 ? "tie" : r.winner === me ? "win" : "lose";
  const TN = teamNamesOf(r.teamNames);
  $("#endHero").className = "end-hero" + (res === "win" ? "" : " " + res);
  $("#endIcon").textContent = res === "win" ? "🏆" : res === "tie" ? "🤝" : "😵";
  $("#endTitle").textContent = res === "win" ? "¡GANASTE!" : res === "tie" ? "¡EMPATE!" : "DERROTA";
  $("#endSub").textContent = r.winner === -1 ? "Nadie se lleva el expediente" : `Gana ${TN[r.winner]} · ${SPORTS[r.sport] ? SPORTS[r.sport].name : ""}`;
  $(".es.blue small").textContent = TN[0]; $(".es.red small").textContent = TN[1];
  $("#endB").textContent = r.blue; $("#endR").textContent = r.red;
  const label = { dodgeball: "QUEMADOS", basketball: "PUNTOS", volleyball: "PUNTOS", carrera: "CARRERAS GANADAS", bandera: "BANDERAS CAPTURADAS", bolos: "PAPELERAS TUMBADAS", boxeo: "GOLPES CONECTADOS", almohadas: "ALMOHADAZOS", beisbol: "CARRERAS", golf: "HOYOS", curling: "PUNTOS", ligas: "PUNTOS DE TIRO", sumo: "GOLES" }[r.sport] || "GOLES";
  const list = (r.scorers || []).filter((x) => r.sport !== "royale");
  $("#endScorers").innerHTML = list.length
    ? `<div class="sh">${label}</div>` + list.map((x, i) => `<span class="sc ${i === 0 ? "mvp" : ""}"><i style="background:${x.team === 0 ? "#58b4fa" : "#ff7e7e"}"></i>${i === 0 ? "⭐ " : ""}${esc(x.name)} · ${x.goals}</span>`).join("")
    : `<div class="sh">${r.sport === "royale" ? "¡SOBREVIVIÓ EL MÁS FUERTE!" : "SIN ANOTADORES"}</div>`;
  const online = !!room.code;
  // torneo
  const T = tour && !online ? tourAfter(tour, r) : r.tourIn ? tourAfter(r.tourIn, r) : null;
  if (tour && !online) tour = T;
  const tourWon = !!(T && T.done && T.champ === me);
  $("#endTour").innerHTML = T ? `<b>TORNEO ${T.round}/${T.n}</b> · ${esc(TN[0])} <b>${T.pts[0]}</b> pts – <b>${T.pts[1]}</b> pts ${esc(TN[1])} · ${T.log.join("  ")}${T.done ? `<br>🏆 <b>CAMPEÓN: ${esc(TN[T.champ])}</b>` : ""}` : "";
  // premios
  const noBots = online && (r.roster || []).every((p) => p.human || p.empty);
  const out = profile.finishMatch({ result: r, myIdx: r.myIdx, online, noBots, difficulty: online ? "normal" : pick.diff, tourWon });
  let storyMsg = "";
  if (story && !online) {
    const won = r.winner === me;
    if (won) { const got = profile.completeStory(story.id, story.reward); out.coins += got; storyMsg = got ? `📖 ¡Venciste a ${story.dept}! +${got} 💵` : `📖 ${story.dept} vencido otra vez`; }
    else storyMsg = `📖 ${story.dept} te ganó. ¡Inténtalo de nuevo!`;
  }
  $("#endRewards").innerHTML = `<span class="rw">+${out.coins} 💵</span>` + out.unlocked.map((a) => `<span class="ach">🏅 ${esc(a.name)} (+${a.reward})</span>`).join("")
    + out.doneCh.map((c) => `<span class="ach">🎯 ${esc(c.text)} (+${c.reward})</span>`).join("");
  const L = out.league;
  $("#endLeague").innerHTML = (storyMsg ? `<div>${esc(storyMsg)}</div>` : "") + `${L.icon} Liga <b>${L.name}</b> · ${out.lp} LP ` +
    (out.promoted ? `<span class="up">▲ ¡ASCENDISTE A ${out.promoted.name.toUpperCase()}!</span>` : out.demoted ? `<span class="down">▼ Bajaste a ${out.demoted.name}</span>` : `<span class="${out.win ? "up" : out.tie ? "" : "down"}">${out.win ? (online ? "+35" : "+25") : out.tie ? "+8" : "−12"} LP</span>`);
  if (out.promoted) setTimeout(() => { sfx.play("goal"); toast(`${out.promoted.icon} ¡Ascenso! Ahora eres ${out.promoted.name}`, 3500); }, 600);
  cloudSaveSoon();
  if (online) social.addRecent((r.roster || []).filter((p) => p.human));
  // botones
  lastEnd = { T };
  if (T && !T.done) $("#endAgain").textContent = online && !room.isHost ? "ESPERANDO AL ANFITRIÓN…" : `SIGUIENTE PARTIDO (${T.round + 1}/${T.n})`;
  else if (story && !online) {
    const nxt = STORY.find((l) => !profile.storyDone(l.id));
    $("#endAgain").textContent = r.winner === me ? (nxt ? `SIGUIENTE: ${nxt.dept.toUpperCase()}` : "¡HISTORIA COMPLETADA!") : "REINTENTAR";
  }
  else $("#endAgain").textContent = online ? "⚡ REVANCHA" : "⚡ REVANCHA";
  $("#endAgain").disabled = !!(T && !T.done && online && !room.isHost);
  $("#endMenu").textContent = online ? "IR A LA SALA" : "MENÚ";
  room.votedRematch = false;
  $("#mdl-end").classList.add("show");
  if (online && room.isHost && !(T && !T.done)) fb.updateRoom(room.code, { status: "lobby" }).catch(() => {});
}
$("#endAgain").addEventListener("click", () => {
  const T = lastEnd && lastEnd.T;
  if (T && !T.done) {
    if (!room.code) { tour.round++; $("#mdl-end").classList.remove("show"); startSolo(true); return; }
    if (room.isHost) { const nt = { ...T, round: T.round + 1 }; hostStart(nt); return; }
    return;
  }
  if (room.code) {
    // revancha instantánea: cada persona vota y cuando están todos, arranca igual que antes
    if (room.votedRematch) return;
    room.votedRematch = true;
    fb.updateRoom(room.code, { ["rematch/" + fb.uid]: true }).catch(() => {});
    $("#endAgain").textContent = "⚡ ESPERANDO A LOS DEMÁS…";
    paintRematch(room.data);
    return;
  }
  $("#mdl-end").classList.remove("show");
  if (story) {
    const nxt = profile.storyDone(story.id) ? STORY.find((l) => !profile.storyDone(l.id)) : story;
    if (!nxt) { stopGame(); story = null; openStory(); return; }
    story = nxt; startSolo();
  }
  else { Object.assign(pick, lastSolo || {}); startSolo(); }
});
$("#endMenu").addEventListener("click", () => {
  $("#mdl-end").classList.remove("show");
  stopGame();
  if (story && !room.code) { story = null; paintHome(); openStory(); return; }
  if (room.code) { show("lobby", false); renderLobby(room.data); if (room.votedRematch) fb.updateRoom(room.code, { ["rematch/" + fb.uid]: null }).catch(() => {}); room.votedRematch = false; }
  else show("home", false);
});
function paintRematch(r) {
  if (!r || !$("#mdl-end").classList.contains("show") || !room.code) return;
  const humans = humansOf(r).map(([u]) => u);
  const votes = Object.keys(r.rematch || {}).filter((u) => humans.includes(u));
  if (!votes.length) return;
  if (!(lastEnd && lastEnd.T && !lastEnd.T.done)) $("#endAgain").textContent = `⚡ REVANCHA ${votes.length}/${humans.length}` + (room.votedRematch ? " · ESPERANDO" : "");
  if (room.isHost && votes.length >= humans.length && !room.rematchGo) {
    room.rematchGo = true;
    fb.updateRoom(room.code, { rematch: null }).catch(() => {});
    setTimeout(() => { room.rematchGo = false; hostStart(); }, 300);
  }
}

// pausa
function openPause() {
  if (game) game.setPaused(true);
  $("#pResume").textContent = room.code ? "VOLVER AL PARTIDO" : "CONTINUAR";
  $("#pQuit").textContent = room.code ? (room.isHost ? "TERMINAR PARTIDO PARA TODOS" : "SALIR DE LA SALA") : "SALIR AL MENÚ";
  $("#mdl-pause").classList.add("show");
}
$("#btnMenu").addEventListener("click", openPause);
$("#pResume").addEventListener("click", () => { $("#mdl-pause").classList.remove("show"); if (game) game.setPaused(false); });
$("#pSettings").addEventListener("click", () => openModal("settings"));
$("#pQuit").addEventListener("click", () => {
  $("#mdl-pause").classList.remove("show");
  if (!room.code) { stopGame(); show("home", false); return; }
  if (room.isHost) { stopGame(); fb.updateRoom(room.code, { status: "lobby" }).catch(() => {}); show("lobby", false); renderLobby(room.data); }
  else { stopGame(); leaveRoom(); }
});
document.addEventListener("visibilitychange", () => { if (document.hidden && game && !room.code) openPause(); if (!document.hidden) voice.resume(); });

// ---------------------------------------------------------------- salas en línea
const room = { code: null, data: null, isHost: false, offRoom: null, offChat: null, lastStart: null, enteredAt: 0 };

async function createRoom() {
  loading(true, "Creando sala…");
  try {
    await fb.init();
    const code = await fb.createRoom(myName(), cfgFromPick());
    fb.updateMe(code, { char: myChar(), chair: profile.data.chair, fx: profile.data.fx, trail: profile.data.trail, acc: profile.data.acc }).catch(() => {});
    enterRoom(code);
  } catch (e) { toast(e.message || "No se pudo crear la sala"); }
  loading(false);
}

async function joinRoom(code) {
  $("#joinErr").textContent = "";
  code = (code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 6) { $("#joinErr").textContent = "El código tiene 6 caracteres"; return; }
  loading(true, "Entrando a la sala…");
  try {
    await fb.init();
    await fb.joinRoom(code, myName());
    fb.updateMe(code, { char: myChar(), chair: profile.data.chair, fx: profile.data.fx, trail: profile.data.trail, acc: profile.data.acc }).catch(() => {});
    enterRoom(code);
  } catch (e) { $("#joinErr").textContent = e.message || "No se pudo entrar"; }
  loading(false);
}
$("#joinGo").addEventListener("click", () => joinRoom($("#inCode").value));
$("#inCode").addEventListener("keydown", (e) => { if (e.key === "Enter") joinRoom($("#inCode").value); });
$("#inCode").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });

function enterRoom(code) {
  room.code = code; room.enteredAt = Date.now(); room.lastStart = null;
  $("#lobbyCode").textContent = code;
  $("#lobbyChat").innerHTML = ""; $("#gameChatList").innerHTML = "";
  signals.open(code);
  room.offRoom = fb.watchRoom(code, onRoom);
  room.offChat = fb.onChat(code, onChat);
  show("lobby");
  social.setRoom(code);
  sysChat(`Comparte el código ${code} con tus amigos para que entren.`);
}

function leaveRoom() {
  const code = room.code;
  stopGame();
  if (code) {
    const r = room.data;
    if (r && room.isHost) {
      const others = Object.entries(r.players || {}).filter(([u, v]) => u !== fb.uid && v.online !== false).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
      if (others.length) fb.updateRoom(code, { host: others[0][0], status: "lobby" }).catch(() => {});
    }
    voice.leave();
    fb.leaveRoom(code);
  }
  room.offRoom && room.offRoom(); room.offChat && room.offChat();
  signals.close();
  Object.assign(room, { code: null, data: null, isHost: false, offRoom: null, offChat: null });
  social.setRoom(null);
  document.body.classList.remove("is-host");
  show("home", false);
  history.length = 0;
}
$("#lobbyLeave").addEventListener("click", leaveRoom);

function humansOf(r) {
  return Object.entries((r && r.players) || {}).filter(([, v]) => v.online !== false).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
}
function buildRoster(r) {
  const teams = [[], []];
  for (const [u, v] of humansOf(r)) {
    let t = v.team || 0;
    if (teams[t].length >= 3) t = 1 - t;
    if (teams[t].length < 3) teams[t].push({ uid: u, name: v.name || "Jugador", human: true, char: v.char || null, chairSkin: chairOf(v.chair), fx: v.fx || "confeti", trail: v.trail || "ninguna", acc: v.acc || null });
  }
  const names = [...BOT_NAMES];
  const cfg = (r && r.cfg) || {};
  const manual = cfg.botMode === "manual" || (!cfg.botMode && cfg.bots === false);
  const botsT = cfg.botsT || [0, 0];
  const roster = [];
  for (const t of [0, 1]) {
    let nb = 0;
    for (let i = 0; i < 3; i++) {
      if (teams[t][i]) { roster.push({ ...teams[t][i], team: t }); continue; }
      if (!manual || nb < (cfg.botMode === "manual" ? botsT[t] : 0)) { nb++; roster.push({ uid: null, name: "Bot " + names[(t * 3 + i) % names.length], human: false, char: defaultBotChar(), team: t }); }
      else roster.push({ uid: null, name: "Libre", human: false, empty: true, team: t });
    }
  }
  return roster;
}

function onRoom(r) {
  if (!room.code) return;
  if (!r) { toast("La sala se cerró"); leaveRoom(); return; }
  room.data = r;
  const me = fb.uid;
  if (!r.players || !r.players[me]) { if (Date.now() - room.enteredAt > 3000) { toast("Saliste de la sala"); leaveRoom(); } return; }
  // si el anfitrión se fue estando en la sala, el siguiente toma el control
  const hostInfo = r.players[r.host];
  if ((!hostInfo || hostInfo.online === false) && r.status !== "playing") {
    const first = humansOf(r)[0];
    if (first && first[0] === me) fb.updateRoom(room.code, { host: me }).catch(() => {});
  }
  room.isHost = r.host === me;
  document.body.classList.toggle("is-host", room.isHost);
  voice.sync(room.code, r);
  paintVoice();

  if (r.status === "playing" && r.start && r.start.seq !== room.lastStart) {
    room.lastStart = r.start.seq;
    if (r.start.roster.some((p) => p.uid === me)) startOnline(r);
  }
  if (game && room.code) {
    if (room.isHost && game.mode === "host") {
      for (const p of game.players) if (p.human && p.uid !== me && (!r.players[p.uid] || r.players[p.uid].online === false)) { game.playerLeft(p.uid); session && session.removeRemote(p.uid); }
    } else if (game.mode === "client") {
      const h = r.players[r.host];
      if (r.status === "lobby" && !game.ended) { stopGame(); show("lobby", false); toast("El anfitrión terminó el partido"); }
      else if ((!h || h.online === false) && !game.ended) { stopGame(); show("lobby", false); toast("El anfitrión se desconectó"); }
    }
  }
  if (current === "lobby") renderLobby(r);
  paintRematch(r);
}

function renderLobby(r) {
  if (!r) return;
  const me = fb.uid;
  const roster = buildRoster(r);
  for (const t of [0, 1]) {
    $("#slots" + t).innerHTML = roster.slice(t * 3, t * 3 + 3).map((p) => {
      if (p.empty) return `<div class="slot bot add" data-t="${t}" data-a="add"><span class="nm">${room.isHost ? "＋ PONER BOT" : "Puesto libre"}</span></div>`;
      if (!p.human) return `<div class="slot bot botx" data-t="${t}" data-a="del"><span class="av">🤖</span><span class="nm">${esc(p.name)}</span><span class="tag" style="opacity:.6">${room.isHost ? "✕" : "BOT"}</span></div>`;
      const v = r.players[p.uid] || {};
      return `<div class="slot ${p.uid === me ? "me" : ""}"><span class="av">${p.uid === r.host ? "👑" : "🧑‍💼"}</span><span class="nm">${esc(p.name)}</span>${v.voice ? `<span title="voz">🔈</span>` : ""}${p.uid === me ? `<span class="tag">TÚ</span>` : ""}</div>`;
    }).join("");
  }
  const cfg = r.cfg || {};
  const TNl = teamNamesOf(cfg.names);
  $(".team-col.blue .team-h").textContent = TNl[0]; $(".team-col.red .team-h").textContent = TNl[1];
  const sp = cfg.sport === "random" || !cfg.sport ? "🎲 Aleatorio" : `${SPORTS[cfg.sport].emoji} ${SPORTS[cfg.sport].name}`;
  const ar = cfg.arena === "random" || !cfg.arena ? "🎲 Aleatorio" : `${ARENAS[cfg.arena].emoji} ${ARENAS[cfg.arena].name}`;
  const n = humansOf(r).length;
  const ru = (RULES[cfg.rules || "clasico"] ? RULES[cfg.rules || "clasico"].name : "CLÁSICO") + (cfg.format === "torneo" ? " · TORNEO (3)" : "");
  const auto = cfg.botMode ? cfg.botMode === "auto" : cfg.bots !== false;
  const nb = roster.filter((p) => !p.human && !p.empty).length;
  $("#lobbyCfg").innerHTML = `<b>Deporte:</b> ${sp} · <b>Escenario:</b> ${ar} · <b>Modo:</b> ${ru} · <b>${cfg.minutes || 3} min</b><br><b>Jugadores:</b> ${n}/${MAX_PLAYERS} personas · ${nb} bots · ${auto ? "los puestos libres se llenan con bots" : room.isHost ? "toca un puesto para poner o quitar bots" : "el anfitrión elige los bots"}.`;
  $("#btnBots").textContent = auto ? "🤖 BOTS: AUTO" : "✋ BOTS: MANUAL";
  $("#btnBots").classList.toggle("on", auto);
  $("#btnStart").textContent = nb ? "INICIAR (CON BOTS)" : "INICIAR PARTIDO";
}

$("#btnSwitch").addEventListener("click", () => {
  const r = room.data; if (!r) return;
  const mine = r.players[fb.uid]; const to = 1 - (mine.team || 0);
  const count = humansOf(r).filter(([, v]) => (v.team || 0) === to).length;
  if (count >= 3) return toast("Ese equipo ya tiene 3 personas");
  fb.updateMe(room.code, { team: to });
});
$("#btnBalance").addEventListener("click", () => {
  const hs = humansOf(room.data);
  hs.forEach(([u], i) => fb.updatePlayer(room.code, u, { team: i % 2 }).catch(() => {}));
  toast("Equipos equilibrados");
});
$("#btnCfg").addEventListener("click", () => openSetup("edit"));
$("#btnBots").addEventListener("click", () => {
  const r = room.data; if (!r || !room.isHost) return;
  const cfg = { ...(r.cfg || {}) };
  const auto = cfg.botMode ? cfg.botMode === "auto" : cfg.bots !== false;
  cfg.botMode = auto ? "manual" : "auto"; cfg.botsT = [0, 0]; cfg.bots = !auto;
  fb.updateRoom(room.code, { cfg }).catch(() => {});
  toast(auto ? "Manual: toca un puesto libre para poner un bot (sin bots = solo personas)" : "Auto: los puestos libres se llenan con bots");
});
function lobbySlotTap(e) {
  const el = e.target.closest(".slot[data-a]"); const r = room.data;
  if (!el || !r || !room.isHost) return;
  const t = +el.dataset.t, add = el.dataset.a === "add";
  const cfg = { ...(r.cfg || {}) };
  const ro = buildRoster(r);
  const cur = [0, 1].map((k) => ro.filter((p) => p.team === k && !p.human && !p.empty).length);
  cur[t] = Math.max(0, Math.min(3, cur[t] + (add ? 1 : -1)));
  cfg.botMode = "manual"; cfg.botsT = cur; cfg.bots = cur.some((x) => x > 0);
  fb.updateRoom(room.code, { cfg }).catch(() => {});
}
$("#slots0").addEventListener("click", lobbySlotTap);
$("#slots1").addEventListener("click", lobbySlotTap);
function hostStart(tourState) {
  const r = room.data; if (!r || !room.isHost) return;
  const cfg = r.cfg || {};
  let T = tourState || null;
  if (!T && cfg.format === "torneo") { const save = pick.arena; pick.arena = cfg.arena || "random"; T = newTour(); pick.arena = save; }
  {
    const ro = buildRoster(r);
    const per = [0, 1].map((t) => ro.slice(t * 3, t * 3 + 3).filter((p) => !p.empty).length);
    if (!per[0] || !per[1]) { toast("Cada equipo necesita al menos un jugador o bot. Toca un puesto libre para poner un bot."); return; }
  }
  const start = {
    seq: Date.now(),
    sport: resolve(cfg.sport || "random", Object.keys(SPORTS)),
    arena: resolve(cfg.arena || "random", Object.keys(ARENAS)),
    minutes: cfg.minutes || 3,
    rules: cfg.rules || "clasico",
    events: cfg.events !== false,
    roster: buildRoster(r),
    names: teamNamesOf(cfg.names),
  };
  if (T) { start.tour = T; start.sport = T.sports[T.round - 1]; start.arena = T.arenas[T.round - 1]; start.minutes = Math.min(start.minutes, 2); }
  fb.updateRoom(room.code, { status: "playing", start, snap: null, in: null }).catch((e) => toast(e.message));
}
$("#btnStart").addEventListener("click", () => hostStart(null));

async function startOnline(r) {
  $("#mdl-end").classList.remove("show");
  room.votedRematch = false;
  await ensureAssets();
  const st = r.start;
  const isHost = r.host === fb.uid;
  session = new Session(room.code, isHost, r.host);
  const mode = isHost ? "host" : "client";
  if (isHost) session.connect(st.roster.filter((p) => p.human && p.uid !== fb.uid).map((p) => p.uid));
  const s = session;
  session = null; // launchGame llama a stopGame(): guardar la sesión nueva aparte
  launchGame({ mode, sport: st.sport, arena: st.arena, roster: st.roster, minutes: st.minutes, rules: st.rules || "clasico", events: st.events !== false, difficulty: "normal", myUid: fb.uid, session: s,
    teamNames: st.names, tour: st.tour || null, tourLabel: st.tour ? `TORNEO ${st.tour.round}/${st.tour.n}` : "" });
  session = s;
  $("#chatBadge").classList.remove("show"); unread = 0;
}

// ---------------------------------------------------------------- invitar
async function invite() {
  const code = room.code; if (!code) return;
  const link = `${WEB_URL}?sala=${code}`;
  const text = `¡Ven a jugar Caos Corporativo conmigo! ⚽🏀🏒🏐 en sillas de oficina\n\nCódigo de sala: ${code}\n\nJuega desde el navegador: ${link}\nO instala la app Android: ${APK_URL}`;
  try {
    if (Capacitor.isNativePlatform()) { await Share.share({ title: "Caos Corporativo", text, dialogTitle: "Invitar a Caos Corporativo" }); return; }
    if (navigator.share) { await navigator.share({ title: "Caos Corporativo", text }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  copy(text);
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("Copiado"); }
  catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); toast("Copiado"); } catch {} t.remove(); }
}
$("#btnInvite").addEventListener("click", invite);
$("#btnCopy").addEventListener("click", () => copy(room.code || ""));

// ---------------------------------------------------------------- chat
const QUICK = ["¡Golazo! ⚽", "¡Pásala!", "¡Defensa! 🛡️", "jajaja 😂", "¡Buena esa! 👏", "¡Cuidado con el carrito! 🛒", "¡GG! 🤝", "¡Revancha! 🔥", "Espérenme 🙏"];
let unread = 0;
function fillQuick(sel) {
  const box = $(sel);
  box.innerHTML = QUICK.map((q) => `<span>${q}</span>`).join("");
  box.addEventListener("click", (e) => { const s = e.target.closest("span"); if (s) sendChat(s.textContent); });
}
fillQuick("#lobbyQuick"); fillQuick("#gameQuick");
function sendChat(text) {
  text = String(text || "").trim();
  if (!text || !room.code) return;
  fb.sendChat(room.code, myName(), text).catch(() => toast("No se pudo enviar"));
}
for (const [form, input] of [["#lobbyChatForm", "#lobbyChatIn"], ["#gameChatForm", "#gameChatIn"]]) {
  $(form).addEventListener("submit", (e) => { e.preventDefault(); sendChat($(input).value); $(input).value = ""; });
}
function chatLine(html, cls = "") {
  for (const sel of ["#lobbyChat", "#gameChatList"]) {
    const list = $(sel);
    const d = document.createElement("div"); d.className = "m " + cls; d.innerHTML = html;
    list.appendChild(d);
    while (list.children.length > 60) list.firstChild.remove();
    list.scrollTop = list.scrollHeight;
  }
}
function sysChat(t) { chatLine(esc(t), "sys"); }
function onChat(m) {
  if (!m) return;
  const team = room.data && room.data.players && room.data.players[m.uid] ? room.data.players[m.uid].team : null;
  const color = team === 0 ? "#6ec1ff" : team === 1 ? "#ff7e7e" : "#ffd166";
  chatLine(`<b style="color:${color}">${esc(m.name)}:</b>${esc(m.text)}`);
  if (m.t < room.enteredAt - 1000) return;
  if (m.uid !== fb.uid) sfx.play("chat");
  if (current === "game" && !$("#gameChat").classList.contains("show")) {
    const t = document.createElement("div");
    t.className = "toast"; t.innerHTML = `<b style="color:${color}">${esc(m.name)}:</b>${esc(m.text)}`;
    $("#toasts").appendChild(t);
    while ($("#toasts").children.length > 4) $("#toasts").firstChild.remove();
    setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 400); }, 4500);
    if (m.uid !== fb.uid) { unread++; $("#chatBadge").textContent = unread; $("#chatBadge").classList.add("show"); }
  }
}
$("#btnChatG").addEventListener("click", () => {
  const p = $("#gameChat");
  p.classList.toggle("show");
  if (p.classList.contains("show")) { unread = 0; $("#chatBadge").classList.remove("show"); $("#gameChatList").scrollTop = 1e6; }
});

// ---------------------------------------------------------------- emotes
function paintEmotes() {
  const mine = new Set([...EMOTES.slice(0, 8), ...profile.myEmotes()]);
  $("#emoteBar").innerHTML = EMOTES.map((e, i) => (mine.has(e) ? `<button data-i="${i}">${e}</button>` : "")).join("");
}
paintEmotes();
$("#btnEmote").addEventListener("click", () => { paintEmotes(); $("#emoteBar").classList.toggle("show"); });
$("#emoteBar").addEventListener("pointerdown", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  e.preventDefault();
  if (game) game.emote(+b.dataset.i);
  $("#emoteBar").classList.remove("show");
});

// ---------------------------------------------------------------- voz
async function toggleMic() {
  sfx.init();
  try { await voice.setMic(!voice.micOn); toast(voice.micOn ? "🎙️ Micrófono encendido" : "Micrófono apagado", 1400); }
  catch (e) { toast(e.message); }
  paintVoice();
}
function paintVoice() {
  for (const b of ["#btnMicL", "#btnMicG"]) $(b).classList.toggle("on", voice.micOn);
  $("#btnMicL").textContent = voice.micOn ? "🎙️ MIC ENCENDIDO" : "🎙️ MICRÓFONO";
  $("#btnSpkL").textContent = voice.speakerOn ? "🔊" : "🔇";
  $("#btnSpkG").textContent = voice.speakerOn ? "🔊" : "🔇";
}
voice.onChange(paintVoice);
$("#btnMicL").addEventListener("click", toggleMic);
$("#btnMicG").addEventListener("click", toggleMic);
$("#btnSpkL").addEventListener("click", () => { voice.setSpeaker(!voice.speakerOn); paintVoice(); });
$("#btnSpkG").addEventListener("click", () => { voice.setSpeaker(!voice.speakerOn); paintVoice(); toast(voice.speakerOn ? "🔊 Escuchando a los demás" : "🔇 Voz de los demás silenciada", 1400); });

// ---------------------------------------------------------------- botón atrás de Android y enlaces de invitación
try { App.addListener("backButton", () => { if (current === "home") App.exitApp(); else back(); }); } catch {}
const params = new URLSearchParams(location.search);
const salaParam = (params.get("sala") || "").toUpperCase();
if (salaParam) {
  $("#inCode").value = salaParam;
  history.length = 0;
  show("join");
  if (!inName.value.trim()) $("#joinErr").textContent = "Escribe tu nombre en el inicio y vuelve a entrar con el código";
  history.push("home");
}
if (!inName.value.trim() && !salaParam) setTimeout(() => askName(), 600);
// prepara la conexión de fondo para que crear/unirse sea más rápido
setTimeout(() => fb.init().catch(() => {}), 1500);

// ---------------------------------------------------------------- billetes
function paintCoins() { $$(".coinsVal").forEach((e) => (e.textContent = profile.data.coins.toLocaleString("es"))); }
paintCoins();
profile.onChange(() => {
  paintCoins();
  if (room.code) fb.updateMe(room.code, { char: myChar(), chair: profile.data.chair, fx: profile.data.fx, trail: profile.data.trail, acc: profile.data.acc }).catch(() => {});
});

// ---------------------------------------------------------------- tienda
let shopTab = "char", shopSel = null, shopView = null;
const shopItems = () => shopTab === "char"
  ? [{ id: "clasico", nombre: "Muñeco Clásico", precio: 0, desc: "El de toda la vida, ligero para cualquier teléfono" }, ...assets.chars.map((c) => ({ id: c.id, nombre: c.nombre, precio: c.precio || 0, desc: c.precio ? "Personaje 3D animado" : "Personaje 3D animado · gratis" }))]
  : shopTab === "chair" ? [...CHAIRS.map((c) => ({ id: c.id, nombre: c.name, precio: c.price, desc: c.desc, color: c.frame })), ...assets.chairs.map((c) => ({ id: c.id, nombre: c.nombre, precio: c.precio, desc: "Silla 3D · el cojín toma el color de tu equipo", model: true }))].sort((a, b) => a.precio - b.precio)
  : profile.catalog(shopTab).map((c) => ({ id: c.id, nombre: c.name, precio: c.price, slot: c.slot, desc: (c.slot ? { cabeza: "Cabeza", cara: "Cara", cuello: "Cuello" }[c.slot] + " · " : "") + c.desc + (c.emotes ? " · " + c.emotes.join(" ") : ""), icon: c.icon || (c.emotes && c.emotes[0]) }));
const owns = (it) => (shopTab === "char" ? (it.id === "clasico" || profile.ownsChar(it.id, it.precio)) : shopTab === "chair" ? profile.ownsChair(it.id) : profile.owns(shopTab, it.id));
const equipped = (it) => (shopTab === "char" ? myChar() === it.id : shopTab === "chair" ? profile.data.chair === it.id : shopTab === "fx" ? profile.data.fx === it.id : shopTab === "trail" ? profile.data.trail === it.id : shopTab === "acc" ? Object.values(profile.data.acc || {}).includes(it.id) : false);
async function openShop() {
  show("shop");
  if (!assets.ready) { loading(true, "Cargando tienda…"); await Promise.race([assets.load(), new Promise((r) => setTimeout(r, 12000))]); loading(false); }
  await Promise.race([assets.loadChairs(), new Promise((r) => setTimeout(r, 8000))]);
  shopSel = null;
  renderShop();
  startShopView();
}
$$(".shop-tabs [data-shop]").forEach((b) => b.addEventListener("click", () => {
  shopTab = b.dataset.shop; shopSel = null;
  $$(".shop-tabs [data-shop]").forEach((x) => x.classList.toggle("sel", x === b));
  renderShop();
}));
const KIND_LABEL = { char: "PERSONAJE", chair: "SILLA", acc: "ACCESORIO", fx: "EFECTO DE GOL", trail: "ESTELA", pack: "PACK DE EMOTES" };
function renderShop() {
  const items = shopItems();
  if (!shopSel || !items.find((i) => i.id === shopSel)) shopSel = (items.find(equipped) || items[0]).id;
  const coins = profile.data.coins;
  $("#shopGrid").innerHTML = items.map((it) => {
    const eq = equipped(it), own = owns(it);
    const st = eq ? `<span class="pr eq">EQUIPADO</span>` : own ? `<span class="pr own">TUYO</span>` : `<span class="pr">💵 ${it.precio.toLocaleString("es")}</span>`;
    const thumb = thumbCache.get(thumbKey(it));
    const inner = thumb ? "" : shopTab === "char" ? (it.id === "clasico" ? "🧍" : "🧑‍💼") : shopTab === "chair" ? (it.model ? "🪑" : `<span class="sw" style="background:#${it.color.toString(16).padStart(6, "0")}"></span>`) : it.icon || "✨";
    return `<div class="tile2 ${it.id === shopSel ? "sel" : ""} ${eq ? "eqd" : ""} ${!own && coins < it.precio ? "lock" : ""}" data-id="${esc(it.id)}"><span class="th" ${thumb ? `style="background-image:url(${thumb})"` : ""}>${inner}</span><b>${esc(it.nombre)}</b>${st}</div>`;
  }).join("");
  const it = items.find((i) => i.id === shopSel);
  $("#shopKind").textContent = KIND_LABEL[shopTab];
  $("#shopName").textContent = it.nombre;
  $("#shopDesc").textContent = it.desc || "";
  const tag = $("#shopTag");
  tag.className = "stage-tag " + (equipped(it) ? "eq" : owns(it) ? "own" : "price");
  tag.textContent = equipped(it) ? "✔ EQUIPADO" : owns(it) ? "TUYO" : `💵 ${it.precio.toLocaleString("es")}`;
  const charName = (assets.getChar(myChar()) || { nombre: "Muñeco Clásico" }).nombre;
  const chairName = (CHAIRS.find((c) => c.id === profile.data.chair) || assets.getChair(profile.data.chair) || CHAIRS[0]).name || (assets.getChair(profile.data.chair) || {}).nombre;
  $("#shopCombo").innerHTML = shopTab === "char" ? `Así se ve <b>${esc(it.nombre)}</b> en tu silla <b>${esc(chairName)}</b>`
    : shopTab === "chair" ? `Así se ve <b>${esc(charName)}</b> en la silla <b>${esc(it.nombre)}</b>`
    : `Tienes 💵 <b>${coins.toLocaleString("es")}</b>`;
  const btn = $("#shopBtn");
  btn.disabled = false;
  if (equipped(it) && shopTab === "acc") btn.textContent = "QUITAR";
  else if (equipped(it)) { btn.textContent = "✔ EQUIPADO"; btn.disabled = true; }
  else if (owns(it)) { btn.textContent = shopTab === "pack" ? "✔ YA ES TUYO" : "EQUIPAR"; btn.disabled = shopTab === "pack"; }
  else if (coins >= it.precio) btn.textContent = `COMPRAR 💵 ${it.precio.toLocaleString("es")}`;
  else { btn.textContent = `TE FALTAN 💵 ${(it.precio - coins).toLocaleString("es")}`; btn.disabled = true; }
  updateShopView();
  queueThumbs();
}
$("#shopGrid").addEventListener("click", (e) => { const c = e.target.closest(".tile2"); if (c) { shopSel = c.dataset.id; renderShop(); } });
const shopStep = (d) => { const items = shopItems(); const i = items.findIndex((x) => x.id === shopSel); shopSel = items[(i + d + items.length) % items.length].id; renderShop(); };
$("#shopPrev").addEventListener("click", () => shopStep(-1));
$("#shopNext").addEventListener("click", () => shopStep(1));
$("#shopBtn").addEventListener("click", () => {
  const it = shopItems().find((i) => i.id === shopSel); if (!it) return;
  const kind = shopTab;
  const extra = !["char", "chair"].includes(kind);
  if (!owns(it)) {
    if (!(extra ? profile.buyItem(kind, it.id) : profile.buy(kind, it.id, it.precio))) return toast("No te alcanzan los billetes");
    sfx.play("goal"); toast(`¡Compraste ${it.nombre}!`);
    profile.checkShopAchievements().forEach((a) => toast(`🏅 Logro: ${a.name} (+${a.reward} 💵)`, 3500));
  }
  if (extra) profile.equipItem(kind, it.id); else profile.equip(kind, it.id);
  if (room.code) fb.updateMe(room.code, { char: myChar(), chair: profile.data.chair, fx: profile.data.fx, trail: profile.data.trail, acc: profile.data.acc }).catch(() => {});
  paintCoins(); paintEmotes();
  if (kind === "chair") [...thumbCache.keys()].forEach((k) => k.startsWith("char|") && thumbCache.delete(k));
  renderShop();
});

// ---- miniaturas 3D de cada personaje y silla (se dibujan una vez y se guardan)
const thumbCache = new Map();
let thumbR = null, thumbBusy = false;
const thumbKey = (it) => (shopTab === "char" ? `char|${it.id}|${profile.data.chair}` : shopTab === "chair" ? `chair|${it.id}` : null);
function buildModel(charId, chairId, withChar, acc = profile.data.acc) {
  const g = new THREE.Group();
  const { chair } = makeChair(0, chairOf(chairId));
  g.add(chair);
  let ch = null;
  if (withChar) {
    const useCustom = charId !== "clasico" && assets.getChar(charId);
    ch = useCustom ? makeCustomCharacter(0, charId, 0x2f78c6) : makeCharacter(0, 0, 10);
    const root = new THREE.Group(); root.add(ch.person); g.add(root);
    dressCharacter(ch, acc);
  }
  return { g, ch };
}
function frameCamera(cam, obj, pad = 1.15) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const r = Math.max(sz.y * 0.5, sz.x * 0.5 / Math.max(0.6, cam.aspect), 1) * pad;
  const d = r / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  cam.position.set(c.x, c.y + r * 0.35, c.z + d);
  cam.lookAt(c.x, c.y, c.z);
}
function queueThumbs() {
  if (thumbBusy || !["char", "chair"].includes(shopTab)) return;
  const todo = shopItems().filter((it) => !thumbCache.has(thumbKey(it)));
  if (!todo.length) return;
  thumbBusy = true;
  const tab = shopTab;
  setTimeout(() => {
    try {
      if (!thumbR) {
        thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        thumbR.setSize(180, 200); thumbR.outputColorSpace = THREE.SRGBColorSpace;
      }
      const it = todo[0];
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.7));
      const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(3, 6, 5); sc.add(dl);
      const { g, ch } = tab === "char" ? buildModel(it.id, profile.data.chair, true) : buildModel(myChar(), it.id, false);
      g.rotation.y = 0.55;
      sc.add(g);
      if (ch && ch.custom) { updateCustom(ch, 0.02, 0, "seated"); updateCustom(ch, 0.02, 0.02, "seated"); }
      const cam = new THREE.PerspectiveCamera(30, 180 / 200, 0.1, 80);
      frameCamera(cam, g, 1.05);
      thumbR.render(sc, cam);
      thumbCache.set(tab === "char" ? `char|${it.id}|${profile.data.chair}` : `chair|${it.id}`, thumbR.domElement.toDataURL("image/png"));
      if (current === "shop" && shopTab === tab) {
        const el = $(`#shopGrid .tile2[data-id="${CSS.escape(it.id)}"] .th`);
        if (el) { el.style.backgroundImage = `url(${thumbCache.get(thumbKey(it))})`; el.textContent = ""; }
      }
    } catch (e) { console.warn("miniatura", e); thumbCache.set(thumbKey(todo[0]) || "x", ""); }
    thumbBusy = false;
    if (current === "shop") queueThumbs();
  }, 30);
}

// vista previa 3D: personaje sentado en su silla sobre una tarima, se gira deslizando
function startShopView() {
  if (shopView) return;
  const cv = $("#shopCanvas");
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true;
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xdfefff, 0x1a2a3a, 1.4));
  const key = new THREE.SpotLight(0xffffff, 60, 30, 0.6, 0.5, 1.2); key.position.set(2.5, 8, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); sc.add(key);
  const rim = new THREE.DirectionalLight(0x7cc4ff, 1.6); rim.position.set(-4, 3, -5); sc.add(rim);
  // tarima
  const podium = new THREE.Group(); sc.add(podium);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.05, 0.3, 48), new THREE.MeshStandardMaterial({ color: 0x1b2737, roughness: 0.35, metalness: 0.4 }));
  top.position.y = -0.43; top.receiveShadow = true; podium.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.28; podium.add(ring);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const holder = new THREE.Group(); sc.add(holder);
  shopView = { r, sc, cam, holder, ch: null, last: performance.now(), raf: 0, rot: 0.5, vel: 0, drag: null, needFrame: true };
  // girar con el dedo
  const st = $("#shopStage");
  st.onpointerdown = (e) => { if (e.target.closest("button")) return; shopView.drag = { x: e.clientX }; st.setPointerCapture(e.pointerId); };
  st.onpointermove = (e) => { const v = shopView; if (!v || !v.drag) return; const dx = e.clientX - v.drag.x; v.drag.x = e.clientX; v.rot += dx * 0.012; v.vel = dx * 0.012 * 30; };
  st.onpointerup = st.onpointercancel = () => { if (shopView) shopView.drag = null; };
  const loop = (t) => {
    if (current !== "shop") { stopShopView(); return; }
    shopView.raf = requestAnimationFrame(loop);
    const v = shopView, dt = Math.min(0.05, (t - v.last) / 1000); v.last = t;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (w && h && (cv.width !== Math.round(w * r.getPixelRatio()) || cv.height !== Math.round(h * r.getPixelRatio()))) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); v.needFrame = true; }
    if (!v.drag) { v.vel *= Math.pow(0.05, dt); v.rot += (Math.abs(v.vel) > 0.05 ? v.vel : 0.35) * dt; }
    holder.rotation.y = v.rot; podium.rotation.y = v.rot;
    if (v.ch && v.ch.custom) updateCustom(v.ch, dt, t / 1000, "seated");
    if (v.needFrame && holder.children.length) { frameCamera(cam, holder, 1.3); v.needFrame = false; }
    r.render(sc, cam);
  };
  shopView.raf = requestAnimationFrame(loop);
}
function stopShopView() {
  if (!shopView) return;
  cancelAnimationFrame(shopView.raf);
  shopView.r.dispose();
  shopView = null;
}
function updateShopView() {
  if (!shopView) return;
  const H = shopView.holder;
  while (H.children.length) H.remove(H.children[0]);
  const flat = ["fx", "trail", "pack"].includes(shopTab);
  $("#shopCanvas").style.display = flat ? "none" : "";
  $("#shopBig").style.display = flat ? "" : "none";
  $(".stage-hint").style.display = flat ? "none" : "";
  if (flat) { const it = shopItems().find((i) => i.id === shopSel); $("#shopBig").textContent = it ? it.icon || "✨" : ""; return; }
  const charId = shopTab === "char" ? shopSel : myChar();
  const chairId = shopTab === "chair" ? shopSel : profile.data.chair;
  let acc = profile.data.acc;
  if (shopTab === "acc") { const it = shopItems().find((i) => i.id === shopSel); if (it) acc = { ...(acc || {}), [it.slot]: it.id }; }
  const { g, ch } = buildModel(charId, chairId, true, acc);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  H.add(g);
  shopView.ch = ch;
  if (ch && ch.custom) updateCustom(ch, 0.02, 0, "seated");
  shopView.needFrame = true;
}

// ---------------------------------------------------------------- perfil y logros
function openProfile() {
  const d = profile.data, st = d.stats;
  const pct = st.matches ? Math.round((st.wins / st.matches) * 100) : 0;
  const cards = [["PARTIDOS", st.matches], ["VICTORIAS", st.wins], ["% VICTORIAS", pct + "%"], ["DERROTAS", st.losses], ["EMPATES", st.ties], ["GOLES / PUNTOS", st.goals], ["PASES", st.passes], ["ROBOS", st.steals], ["DERRIBOS", st.knocks], ["TIROS ESPECIALES", st.specials], ["GOLES ESPECIALES", st.specialGoals], ["TORNEOS GANADOS", st.tours], ["PARTIDOS EN LÍNEA", st.online], ["BILLETES", d.coins.toLocaleString("es")]];
  const lg = profile.league();
  $("#profLeagueBox").innerHTML = `<span class="li">${lg.icon}</span><span>Liga <b>${lg.name}</b> · ${lg.lp} LP${lg.next ? ` · faltan ${lg.next.min - lg.lp} para ${lg.next.name}` : " · ¡Lo más alto!"}<br><small>Historia: ${profile.data.story.length}/${STORY.length} departamentos</small></span>`;
  $("#statsGrid").innerHTML = cards.map(([k, v]) => `<div class="stat"><b>${v}</b><small>${k}</small></div>`).join("");
  const sw = st.sportWins || {};
  $("#sportWins").innerHTML = Object.entries(SPORTS).map(([k, sp]) => `<span>${sp.emoji} ${sp.name}: <b>${sw[k] || 0}</b></span>`).join("");
  $("#achCount").textContent = `(${d.achieved.length}/${ACHIEVEMENTS.length})`;
  $("#achGrid").innerHTML = ACHIEVEMENTS.map((a) => {
    const done = d.achieved.includes(a.id);
    return `<div class="ach ${done ? "done" : ""}"><span class="ai">${done ? "🏅" : "🔒"}</span><span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span><span class="rw">+${a.reward} 💵</span></div>`;
  }).join("");
  show("profile");
}

// ---------------------------------------------------------------- inicio: progreso
function paintHome() {
  const lg = profile.league();
  $("#profLeague").textContent = `${lg.icon} ${lg.name.toUpperCase()} · ${lg.lp} LP`;
  const done = profile.data.story.length;
  $("#storyProg").textContent = done >= STORY.length ? "¡Completado! Ya eres el jefe" : `Piso ${done + 1}/${STORY.length} · ${STORY[done].dept}`;
  const ch = profile.challenges();
  const all = [...ch.daily, ...ch.weekly], ok = all.filter((c) => c.done).length;
  $("#retosProg").textContent = `${ok}/${all.length} retos · Liga ${lg.name}`;
  const pend = profile.dailyStatus().claimed ? 0 : 1;
  $("#retosBadge").textContent = pend ? "🎁" : ""; $("#retosBadge").classList.toggle("show", !!pend);
}
profile.onChange(() => { paintCoins(); paintHome(); });

// ---------------------------------------------------------------- modo historia
function openStory() {
  const done = profile.data.story;
  const nextIdx = STORY.findIndex((l) => !done.includes(l.id));
  $("#storySub").textContent = `${done.length}/${STORY.length} departamentos`;
  $("#storyMap").innerHTML = STORY.map((l, i) => {
    const st = done.includes(l.id) ? "done" : i === nextIdx ? "next" : i > nextIdx && nextIdx !== -1 ? "lock" : "";
    const sp = SPORTS[l.sport], ar = ARENAS[l.arena];
    const df = { facil: "Fácil", normal: "Normal", dificil: "Difícil" }[l.diff];
    return `<button class="lvl ${st} ${i === STORY.length - 1 ? "boss" : ""}" data-i="${i}"><span class="fl">PISO ${i + 1}</span><span class="em">${st === "lock" ? "🔒" : sp.emoji}</span><b>${esc(l.dept)}</b><small>${esc(l.desc)}</small><span class="meta">${sp.name} · ${ar ? ar.name : ""}<br>${df} · ${RULES[l.rules] ? RULES[l.rules].name : ""} · 💵 ${l.reward}</span></button>`;
  }).join("");
  show("story");
  const n = $("#storyMap .lvl.next"); if (n) setTimeout(() => n.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }), 60);
}
$("#storyMap").addEventListener("click", async (e) => {
  const b = e.target.closest(".lvl"); if (!b) return;
  if (b.classList.contains("lock")) return toast("Primero vence al departamento anterior");
  if (!inName.value.trim()) { askName(() => b.click()); return; }
  story = STORY[+b.dataset.i];
  pick.slots = { myTeam: 0, bots: [2, 3] };
  setupMode = "solo";
  await startSolo();
});

// ---------------------------------------------------------------- retos y liga
function timeLeft(weekly) {
  const now = new Date(), end = new Date(now);
  end.setHours(24, 0, 0, 0);
  if (weekly) end.setDate(end.getDate() + ((7 - now.getDay()) % 7));
  const h = Math.max(0, Math.round((end - now) / 3600000));
  return h >= 24 ? `quedan ${Math.floor(h / 24)} d ${h % 24} h` : `quedan ${h} h`;
}
function openRetos() {
  const lg = profile.league();
  const span = lg.next ? lg.next.min - LEAGUES[lg.idx].min : 1;
  const pct = lg.next ? Math.round(((lg.lp - LEAGUES[lg.idx].min) / span) * 100) : 100;
  $("#leagueCard").innerHTML = `<span class="li">${lg.icon}</span><b>${lg.name.toUpperCase()}</b><span class="lp">${lg.lp} LP</span>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <small>${lg.next ? `${lg.next.min - lg.lp} LP para ascender a ${lg.next.icon} ${lg.next.name}` : "¡Llegaste a lo más alto de la empresa!"}</small>
    <div class="ladder">${LEAGUES.map((l, i) => `<span class="${i <= lg.idx ? "on" : ""}" title="${l.name}">${l.icon}</span>`).join("")}</div>
    <small>Victoria +25 LP (en línea +35) · Empate +8 · Derrota −12. Cada ascenso paga billetes.</small>`;
  const ch = profile.challenges();
  const row = (c) => `<div class="ch ${c.done ? "done" : ""}"><div class="t"><span>${c.done ? "✅ " : ""}${esc(c.text)}</span><span>💵 ${c.reward}</span></div><div class="bar"><i style="width:${Math.round((c.prog / c.n) * 100)}%"></i></div><small>${c.prog}/${c.n}</small></div>`;
  $("#chDaily").innerHTML = ch.daily.map(row).join("");
  $("#chWeekly").innerHTML = ch.weekly.map(row).join("");
  $("#chDayLeft").textContent = timeLeft(false);
  $("#chWeekLeft").textContent = timeLeft(true);
  show("retos");
  if (!profile.dailyStatus().claimed) openDaily();
}

// ---------------------------------------------------------------- recompensa diaria
function openDaily() {
  const st = profile.dailyStatus();
  if (st.claimed) return;
  $("#dailyRow").innerHTML = DAILY_REWARDS.map((v, i) => `<div class="dday ${i + 1 < st.streak ? "got" : ""} ${i + 1 === st.streak ? "today" : ""} ${i === 6 ? "big" : ""}"><span>DÍA ${i + 1}</span><span class="ic">${i + 1 < st.streak ? "✅" : i === 6 ? "💰" : "💵"}</span><b>${v}</b></div>`).join("");
  $("#dailyGo").textContent = `COBRAR 💵 ${st.reward}`;
  openModal("daily");
}
$("#dailyGo").addEventListener("click", () => {
  const got = profile.claimDaily();
  $("#mdl-daily").classList.remove("show");
  if (got) { sfx.init(); sfx.play("goal"); toast(`🎁 +${got} 💵 · ¡Vuelve mañana!`); cloudSaveSoon(); }
  if (current === "retos") openRetos();
});

// ---------------------------------------------------------------- cuenta de Google y respaldo
let cloudT = 0;
function cloudSaveSoon() {
  clearTimeout(cloudT);
  cloudT = setTimeout(() => { if (fb.uid && fb.googleInfo && fb.googleInfo()) fb.saveCloud(profile.exportData()).catch(() => {}); }, 1500);
}
profile.onChange(() => cloudSaveSoon());
const G_SVG = `<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
function paintGoogle() {
  const box = $("#googleBox"); if (!box) return;
  const g = fb.uid && fb.googleInfo ? fb.googleInfo() : null;
  if (g) {
    box.innerHTML = `<b>✅ Conectado con Google</b><small>${esc(g.name)} · ${esc(g.email)}<br>Tu progreso se guarda en la nube y lo recuperas al entrar con esta cuenta en otro teléfono o en la web.</small><div class="seg-btns"><button class="pill-btn" id="gSync">☁️ GUARDAR AHORA</button><button class="pill-btn" id="gOut">CERRAR SESIÓN</button></div>`;
  } else {
    box.innerHTML = `<b>Guarda tu progreso con Google</b><small>Billetes, personajes, logros, liga e historia quedan en tu cuenta. Si cambias de teléfono, entras con Google y sigues donde ibas.${Capacitor.isNativePlatform() ? "<br>⚠️ En la APK, Google aún necesita activarse en Firebase; mientras tanto entra con Google desde la versión web o usa el respaldo manual." : ""}</small><button class="google-btn" id="gIn">${G_SVG} INICIAR CON GOOGLE</button>`;
  }
}
$("#googleBox").addEventListener("click", async (e) => {
  const id = e.target.closest("button") && e.target.closest("button").id;
  if (id === "gIn") {
    if (Capacitor.isNativePlatform()) { toast("En la APK todavía no: abre la versión web, entra con Google y usa el respaldo manual para pasar el progreso", 5000); return; }
    try {
      loading(true, "Conectando con Google…");
      const res = await fb.googleSignIn();
      const cloud = await fb.loadCloud();
      const local = profile.data;
      if (cloud && (res.switched || (cloud.at || 0) > (local.savedAt || 0))) {
        profile.importData(cloud.data);
        toast("☁️ Progreso recuperado de tu cuenta");
      } else { await fb.saveCloud(profile.exportData()); toast("☁️ Progreso guardado en tu cuenta de Google"); }
      if (res.switched) { setTimeout(() => location.reload(), 900); }
    } catch (err) { toast(err.message || "No se pudo conectar con Google", 4500); }
    loading(false);
    paintGoogle();
  } else if (id === "gSync") {
    fb.saveCloud(profile.exportData()).then(() => toast("☁️ Guardado")).catch(() => toast("No se pudo guardar"));
  } else if (id === "gOut") {
    await fb.saveCloud(profile.exportData()).catch(() => {});
    await fb.googleSignOut().catch(() => {});
    toast("Sesión cerrada. Tu progreso sigue en este teléfono.");
    setTimeout(() => location.reload(), 900);
  }
});
$$('.set-nav [data-tab="cuenta"]').forEach((b) => b.addEventListener("click", () => { fb.init().then(paintGoogle).catch(paintGoogle); paintGoogle(); }));
$("#btnBackupCopy").addEventListener("click", async () => {
  const code = "OFC1:" + btoa(unescape(encodeURIComponent(JSON.stringify(profile.exportData()))));
  await copy(code);
  toast("Código copiado. Pégalo en el otro teléfono en Ajustes › Cuenta › PEGAR", 4500);
});
$("#btnBackupPaste").addEventListener("click", async () => {
  let txt = "";
  try { txt = await navigator.clipboard.readText(); } catch {}
  if (!txt || !txt.startsWith("OFC1:")) txt = prompt("Pega aquí tu código de respaldo") || "";
  txt = txt.trim();
  if (!txt.startsWith("OFC1:")) return toast("Ese no es un código de respaldo de Caos Corporativo");
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob(txt.slice(5)))));
    if (!confirm(`¿Reemplazar tu progreso por el del respaldo? (💵 ${d.coins})`)) return;
    profile.importData(d);
    toast("✅ Progreso restaurado");
  } catch { toast("El código está dañado o incompleto"); }
});

// ---------------------------------------------------------------- amigos
let ftab = "friends", inviteMode = false;
const fstatus = new Map(); // uid -> {online, room, lastSeen, name}
const fwatch = new Map();
function syncFriendWatches() {
  for (const uid of Object.keys(social.friends)) if (!fwatch.has(uid)) fwatch.set(uid, social.watch(uid, (v) => { fstatus.set(uid, v); paintFriendsBadge(); if (current === "friends") renderFriends(); }));
  for (const [uid, off] of fwatch) if (!social.friends[uid]) { off(); fwatch.delete(uid); fstatus.delete(uid); }
}
function paintFriendsBadge() {
  const n = [...fstatus.values()].filter((v) => v.online).length;
  $("#friendsOnline").textContent = n; $("#friendsOnline").classList.toggle("show", n > 0);
}
social.onChange(() => { syncFriendWatches(); if (current === "friends") renderFriends(); });
function openFriends(invite) {
  inviteMode = !!invite && !!room.code;
  if (inviteMode) { ftab = "friends"; $$(".shop-tabs [data-ftab]").forEach((x) => x.classList.toggle("sel", x.dataset.ftab === "friends")); }
  fb.init().then(() => social.init(myName(), onInvite)).catch(() => toast("Sin conexión: no se pueden cargar los amigos"));
  renderFriends();
  show("friends");
}
$$(".shop-tabs [data-ftab]").forEach((b) => b.addEventListener("click", () => {
  ftab = b.dataset.ftab;
  $$(".shop-tabs [data-ftab]").forEach((x) => x.classList.toggle("sel", x === b));
  renderFriends();
}));
const ago = (t) => { if (!t) return ""; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "hace un momento" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
function renderFriends() {
  const list = $("#friendList");
  if (ftab === "friends") {
    const fr = Object.entries(social.friends).map(([uid, v]) => ({ uid, name: v.name, ...(fstatus.get(uid) || {}) }));
    fr.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0));
    $("#friendsNote").textContent = inviteMode ? `Toca INVITAR para mandarles la sala ${room.code}. Les llega un aviso si tienen el juego abierto.` : fr.length ? "Tus amigos y si están conectados ahora." : "Todavía no tienes amigos. Juega en línea y agrégalos desde RECIENTES.";
    list.innerHTML = fr.map((f) => `<div class="friend"><span class="dot ${f.online ? "on" : ""}"></span><span class="fn"><b>${esc(f.name || "Jugador")}</b><small>${f.online ? (f.room ? "Conectado · en una sala" : "Conectado") : "Desconectado " + ago(f.lastSeen)}</small></span>
      ${room.code ? `<button class="pill-btn" data-inv="${f.uid}" ${f.online ? "" : "disabled"}>📨 INVITAR</button>` : ""}<button class="pill-btn ghost" data-del="${f.uid}">✕</button></div>`).join("");
  } else {
    const rc = Object.entries(social.recent).map(([uid, v]) => ({ uid, ...v })).sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 30);
    $("#friendsNote").textContent = rc.length ? "Personas con las que jugaste en línea. Agrégalas para verlas conectadas e invitarlas." : "Aquí aparecen las personas con las que juegues en línea.";
    list.innerHTML = rc.map((f) => `<div class="friend"><span class="dot"></span><span class="fn"><b>${esc(f.name || "Jugador")}</b><small>Jugaron ${ago(f.t)}</small></span>
      ${social.friends[f.uid] ? `<span class="note">✔ Amigo</span>` : `<button class="pill-btn" data-add="${f.uid}" data-name="${esc(f.name || "Jugador")}">➕ AGREGAR</button>`}</div>`).join("");
  }
}
$("#friendList").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.add) { social.addFriend(b.dataset.add, b.dataset.name); toast(`${b.dataset.name} agregado a tus amigos`); }
  if (b.dataset.del) { social.removeFriend(b.dataset.del); }
  if (b.dataset.inv && room.code) { try { await social.invite(b.dataset.inv, room.code, myName()); toast("Invitación enviada"); b.disabled = true; b.textContent = "✔ ENVIADA"; } catch { toast("No se pudo enviar"); } }
});
$("#btnInviteFriends").addEventListener("click", () => openFriends(true));
let pendingInvite = null;
function onInvite(v) {
  if (room.code === v.code) return;
  pendingInvite = v;
  $("#invTitle").textContent = "¡TE INVITAN A JUGAR!";
  $("#invBody").textContent = `${v.name} te invita a su sala ${v.code}.`;
  sfx.init(); sfx.play("chat");
  openModal("invite");
}
$("#invGo").addEventListener("click", async () => {
  $("#mdl-invite").classList.remove("show");
  if (!pendingInvite) return;
  if (game) stopGame();
  if (room.code) leaveRoom();
  await joinRoom(pendingInvite.code);
  pendingInvite = null;
});

// ---------------------------------------------------------------- actualizaciones
let updUrl = null;
async function doCheckUpdate(manual) {
  try {
    if (manual) $("#updTxt").textContent = "Buscando…";
    const u = await checkUpdate(BUILD);
    if (u.newer) {
      updUrl = u.url;
      $("#updTitle").textContent = `¡NUEVA VERSIÓN ${u.tag}!`;
      $("#updBody").textContent = Capacitor.isNativePlatform() ? "Toca DESCARGAR, abre el archivo descargado e instálalo encima (no se borra tu progreso)." : "Recarga la página para jugar la versión nueva.";
      $("#updGo").textContent = Capacitor.isNativePlatform() ? "DESCARGAR E INSTALAR" : "RECARGAR";
      openModal("update");
      if (manual) $("#updTxt").textContent = `Hay una versión nueva: ${u.tag}`;
    } else if (manual) $("#updTxt").textContent = `Ya tienes la última versión (${u.tag || "v1.0." + BUILD}).`;
  } catch (e) { if (manual) $("#updTxt").textContent = "No se pudo revisar ahora. Revisa tu conexión."; }
}
$("#btnUpdate").addEventListener("click", () => doCheckUpdate(true));
$("#updGo").addEventListener("click", () => {
  $("#mdl-update").classList.remove("show");
  if (!Capacitor.isNativePlatform()) { location.reload(); return; }
  if (updUrl) location.href = updUrl;
});
if (Capacitor.isNativePlatform() && BUILD > 0) setTimeout(() => doCheckUpdate(false), 4000);

// conectar amigos e invitaciones al arrancar
setTimeout(() => fb.init().then(() => social.init(myName(), onInvite)).catch(() => {}), 2500);
paintHome();
setTimeout(() => { if (current === "home" && !profile.dailyStatus().claimed && !$("#mdl-name").classList.contains("show")) openDaily(); }, 1200);
// si hay cuenta de Google, trae el progreso más nuevo de la nube
setTimeout(() => fb.init().then(async () => {
  if (!fb.googleInfo()) return;
  const cloud = await fb.loadCloud();
  if (cloud && (cloud.at || 0) > (profile.data.savedAt || 0) + 5000) { profile.importData(cloud.data); toast("☁️ Progreso sincronizado"); }
  else cloudSaveSoon();
}).catch(() => {}), 3000);

// para pruebas
window.__ofc = { get game() { return game; }, get shop() { return shopView; }, room, startSolo, pick, Game, hud };
