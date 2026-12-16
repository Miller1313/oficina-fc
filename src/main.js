import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { App } from "@capacitor/app";
import { Game, SPORTS, RULES, EMOTES } from "./game/game.js";
import { narrator } from "./narrator.js";
import { assets, makeCustomCharacter, updateCustom } from "./game/assets.js";
import { makeChair, makeCharacter } from "./game/models.js";
import { profile, CHAIRS, ACHIEVEMENTS } from "./profile.js";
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
async function ensureAssets() {
  if (settings.models === "clasico" || assets.ready) return;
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
bindChips("#setNarr", () => (settings.narrator ? "1" : "0"), (v) => { settings.narrator = v === "1"; narrator.enabled = settings.narrator;
if (settings.models !== "clasico") assets.load();
async function ensureAssets() {
  if (settings.models === "clasico" || assets.ready) return;
  loading(true, "Cargando personajes…");
  await Promise.race([assets.load(), new Promise((r) => setTimeout(r, 12000))]);
  loading(false);
} store.set("settings", settings); });
bindChips("#setSound", () => (settings.sound ? "1" : "0"), (v) => { settings.sound = v === "1"; sfx.enabled = settings.sound;
narrator.enabled = settings.narrator;
if (settings.models !== "clasico") assets.load();
async function ensureAssets() {
  if (settings.models === "clasico" || assets.ready) return;
  loading(true, "Cargando personajes…");
  await Promise.race([assets.load(), new Promise((r) => setTimeout(r, 12000))]);
  loading(false);
} store.set("settings", settings); });
bindChips("#setVib", () => (settings.vibration ? "1" : "0"), (v) => { settings.vibration = v === "1"; store.set("settings", settings); });

// ---------------------------------------------------------------- configuración del partido
const pick = { sport: "random", arena: "random", minutes: 3, diff: "normal", rules: "clasico", format: "partido", names: store.get("teamNames", ["", ""]) };
let setupMode = "solo";
function renderSetupCards() {
  const sc = $("#sportCards");
  sc.innerHTML = `<div class="card" data-v="random"><div class="em">🎲</div><b>ALEATORIO</b><small>Que decida la suerte</small></div>` +
    Object.entries(SPORTS).map(([k, s]) => `<div class="card" data-v="${k}"><div class="em">${s.emoji}</div><b>${s.name}</b><small>${s.desc}</small></div>`).join("");
  const ac = $("#arenaCards");
  ac.innerHTML = `<div class="card" data-v="random"><div class="em">🎲</div><b>ALEATORIO</b><small>Cualquier escenario</small></div>` +
    Object.entries(ARENAS).map(([k, a]) => `<div class="card arena-${k}" data-v="${k}"><div class="em">${a.emoji}</div><b>${a.name.toUpperCase()}</b><small>${a.desc}</small></div>`).join("");
  const paint = () => {
    sc.querySelectorAll(".card").forEach((c) => c.classList.toggle("sel", c.dataset.v === pick.sport));
    ac.querySelectorAll(".card").forEach((c) => c.classList.toggle("sel", c.dataset.v === pick.arena));
  };
  sc.onclick = (e) => { const c = e.target.closest(".card"); if (c) { pick.sport = c.dataset.v; paint(); } };
  ac.onclick = (e) => { const c = e.target.closest(".card"); if (c) { pick.arena = c.dataset.v; paint(); } };
  paint();
}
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
function openSetup(mode) {
  setupMode = mode;
  $("#setupTitle").textContent = mode === "solo" ? "PARTIDO SOLO" : mode === "host" ? "CREAR SALA" : "CAMBIAR PARTIDO";
  $("#setupGo").textContent = mode === "solo" ? "¡A JUGAR!" : mode === "host" ? "CREAR SALA" : "GUARDAR";
  $("#diffBox").style.display = "";
  if (mode === "edit" && room.data && room.data.cfg) Object.assign(pick, room.data.cfg);
  renderSetupCards(); paintMin(); paintRules(); paintFormat(); $("#rulesNote").textContent = RULE_NOTES[pick.rules] || RULE_NOTES.clasico;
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
  if (go === "howto") return openModal("howto");
  if ((go === "host" || go === "join") && !inName.value.trim()) { askName(() => b.click()); return; }
  if (go === "solo" || go === "host") return openSetup(go);
  if (go === "join") { show("join"); setTimeout(() => $("#inCode").focus(), 50); }
}));
const readNames = () => { pick.names = [$("#inTeam0").value.trim().toUpperCase(), $("#inTeam1").value.trim().toUpperCase()]; store.set("teamNames", pick.names); };
const teamNamesOf = (n) => [(n && n[0]) || "AZUL", (n && n[1]) || "ROJO"];
$("#setupGo").addEventListener("click", () => {
  readNames();
  if (setupMode === "solo") startSolo();
  else if (setupMode === "host") createRoom();
  else { fb.updateRoom(room.code, { cfg: { ...pick } }).catch(() => {}); show("lobby", false); }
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

function launchGame(opts) {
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
const chairOf = (id) => CHAIRS.find((c) => c.id === id) || CHAIRS[0];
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
  if (!nextRound) tour = pick.format === "torneo" ? newTour() : null;
  const sport = tour ? tour.sports[tour.round - 1] : resolve(pick.sport, Object.keys(SPORTS));
  const arena = tour ? tour.arenas[tour.round - 1] : resolve(pick.arena, Object.keys(ARENAS));
  const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
  const roster = [{ name: myName(), human: true, uid: "me", char: myChar(), chairSkin: chairOf(profile.data.chair) }];
  for (let i = 1; i < 6; i++) roster.push({ name: "Bot " + names[i], human: false, uid: null, char: defaultBotChar() });
  lastSolo = { sport: pick.sport, arena: pick.arena };
  launchGame({ mode: "solo", sport, arena, roster, minutes: tour ? Math.min(pick.minutes, 2) : pick.minutes, difficulty: pick.diff, rules: pick.rules, myUid: "me",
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
  const label = r.sport === "dodgeball" ? "QUEMADOS" : r.sport === "basketball" || r.sport === "volleyball" ? "PUNTOS" : "GOLES";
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
  $("#endRewards").innerHTML = `<span class="rw">+${out.coins} 💵</span>` + out.unlocked.map((a) => `<span class="ach">🏅 ${esc(a.name)} (+${a.reward})</span>`).join("");
  if (online) social.addRecent((r.roster || []).filter((p) => p.human));
  // botones
  lastEnd = { T };
  if (T && !T.done) $("#endAgain").textContent = online && !room.isHost ? "ESPERANDO AL ANFITRIÓN…" : `SIGUIENTE PARTIDO (${T.round + 1}/${T.n})`;
  else $("#endAgain").textContent = online ? "VOLVER A LA SALA" : "REVANCHA";
  $("#endAgain").disabled = !!(T && !T.done && online && !room.isHost);
  $("#endMenu").textContent = online ? "SALIR" : "MENÚ";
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
  $("#mdl-end").classList.remove("show");
  if (room.code) { stopGame(); show("lobby", false); renderLobby(room.data); }
  else { Object.assign(pick, lastSolo || {}); startSolo(); }
});
$("#endMenu").addEventListener("click", () => {
  $("#mdl-end").classList.remove("show");
  stopGame();
  if (room.code) leaveRoom(); else show("home", false);
});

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
    const code = await fb.createRoom(myName(), { ...pick });
    fb.updateMe(code, { char: myChar(), chair: profile.data.chair }).catch(() => {});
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
    fb.updateMe(code, { char: myChar(), chair: profile.data.chair }).catch(() => {});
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
    if (teams[t].length < 3) teams[t].push({ uid: u, name: v.name || "Jugador", human: true, char: v.char || null, chairSkin: chairOf(v.chair) });
  }
  const names = [...BOT_NAMES];
  const noBots = r && r.cfg && r.cfg.bots === false;
  const roster = [];
  for (const t of [0, 1]) for (let i = 0; i < 3; i++) {
    roster.push(teams[t][i] || (noBots ? { uid: null, name: "Libre", human: false, empty: true } : { uid: null, name: "Bot " + names[(t * 3 + i) % names.length], human: false, char: defaultBotChar() }));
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
}

function renderLobby(r) {
  if (!r) return;
  const me = fb.uid;
  const roster = buildRoster(r);
  for (const t of [0, 1]) {
    $("#slots" + t).innerHTML = roster.slice(t * 3, t * 3 + 3).map((p) => {
      if (p.empty) return `<div class="slot bot"><span class="av">·</span><span class="nm">Puesto libre</span></div>`;
      if (!p.human) return `<div class="slot bot"><span class="av">🤖</span><span class="nm">${esc(p.name)}</span><span class="tag" style="opacity:.6">BOT</span></div>`;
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
  const bots = cfg.bots !== false;
  $("#lobbyCfg").innerHTML = `<b>Deporte:</b> ${sp} · <b>Escenario:</b> ${ar} · <b>Modo:</b> ${ru} · <b>${cfg.minutes || 3} min</b><br><b>Jugadores:</b> ${n}/${MAX_PLAYERS} personas · ${bots ? "los puestos libres los ocupan bots" : "sin bots: solo juegan personas"}.`;
  $("#btnBots").textContent = bots ? "🤖 BOTS: SÍ" : "🤖 BOTS: NO";
  $("#btnBots").classList.toggle("on", bots);
  $("#btnStart").textContent = n < 2 && bots ? "INICIAR (CON BOTS)" : "INICIAR PARTIDO";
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
  cfg.bots = cfg.bots === false;
  fb.updateRoom(room.code, { cfg }).catch(() => {});
  toast(cfg.bots ? "Los puestos libres se llenan con bots" : "Sin bots: juegan solo personas (ej. 1 vs 1)");
});
function hostStart(tourState) {
  const r = room.data; if (!r || !room.isHost) return;
  const cfg = r.cfg || {};
  let T = tourState || null;
  if (!T && cfg.format === "torneo") { const save = pick.arena; pick.arena = cfg.arena || "random"; T = newTour(); pick.arena = save; }
  if (cfg.bots === false) {
    const ro = buildRoster(r);
    const per = [0, 1].map((t) => ro.slice(t * 3, t * 3 + 3).filter((p) => p.human).length);
    if (!per[0] || !per[1]) { toast("Sin bots, cada equipo necesita al menos una persona. Usa ⇄ CAMBIAR EQUIPO o EQUILIBRAR."); return; }
  }
  const start = {
    seq: Date.now(),
    sport: resolve(cfg.sport || "random", Object.keys(SPORTS)),
    arena: resolve(cfg.arena || "random", Object.keys(ARENAS)),
    minutes: cfg.minutes || 3,
    rules: cfg.rules || "clasico",
    roster: buildRoster(r),
    names: teamNamesOf(cfg.names),
  };
  if (T) { start.tour = T; start.sport = T.sports[T.round - 1]; start.arena = T.arenas[T.round - 1]; start.minutes = Math.min(start.minutes, 2); }
  fb.updateRoom(room.code, { status: "playing", start, snap: null, in: null }).catch((e) => toast(e.message));
}
$("#btnStart").addEventListener("click", () => hostStart(null));

async function startOnline(r) {
  await ensureAssets();
  const st = r.start;
  const isHost = r.host === fb.uid;
  session = new Session(room.code, isHost, r.host);
  const mode = isHost ? "host" : "client";
  if (isHost) session.connect(st.roster.filter((p) => p.human && p.uid !== fb.uid).map((p) => p.uid));
  const s = session;
  session = null; // launchGame llama a stopGame(): guardar la sesión nueva aparte
  launchGame({ mode, sport: st.sport, arena: st.arena, roster: st.roster, minutes: st.minutes, rules: st.rules || "clasico", difficulty: "normal", myUid: fb.uid, session: s,
    teamNames: st.names, tour: st.tour || null, tourLabel: st.tour ? `TORNEO ${st.tour.round}/${st.tour.n}` : "" });
  session = s;
  $("#chatBadge").classList.remove("show"); unread = 0;
}

// ---------------------------------------------------------------- invitar
async function invite() {
  const code = room.code; if (!code) return;
  const link = `${WEB_URL}?sala=${code}`;
  const text = `¡Ven a jugar Oficina FC conmigo! ⚽🏀🏒🏐 en sillas de oficina\n\nCódigo de sala: ${code}\n\nJuega desde el navegador: ${link}\nO instala la app Android: ${APK_URL}`;
  try {
    if (Capacitor.isNativePlatform()) { await Share.share({ title: "Oficina FC", text, dialogTitle: "Invitar a Oficina FC" }); return; }
    if (navigator.share) { await navigator.share({ title: "Oficina FC", text }); return; }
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
$("#emoteBar").innerHTML = EMOTES.map((e, i) => `<button data-i="${i}">${e}</button>`).join("");
$("#btnEmote").addEventListener("click", () => $("#emoteBar").classList.toggle("show"));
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
  if (room.code) fb.updateMe(room.code, { char: myChar(), chair: profile.data.chair }).catch(() => {});
});

// ---------------------------------------------------------------- tienda
let shopTab = "char", shopSel = null, shopView = null;
const shopItems = () => shopTab === "char"
  ? [{ id: "clasico", nombre: "Muñeco Clásico", precio: 0, desc: "El de toda la vida, ligero para cualquier teléfono" }, ...assets.chars.map((c) => ({ id: c.id, nombre: c.nombre, precio: c.precio || 0, desc: c.precio ? "Personaje 3D" : "Personaje 3D gratis" }))]
  : CHAIRS.map((c) => ({ id: c.id, nombre: c.name, precio: c.price, desc: c.desc, color: c.frame }));
const owns = (it) => (shopTab === "char" ? (it.id === "clasico" || profile.ownsChar(it.id, it.precio)) : profile.ownsChair(it.id));
const equipped = (it) => (shopTab === "char" ? myChar() === it.id : profile.data.chair === it.id);
async function openShop() {
  show("shop");
  if (!assets.ready) { loading(true, "Cargando tienda…"); await Promise.race([assets.load(), new Promise((r) => setTimeout(r, 12000))]); loading(false); }
  shopSel = null;
  renderShop();
  startShopView();
}
$$(".shop-tabs [data-shop]").forEach((b) => b.addEventListener("click", () => {
  shopTab = b.dataset.shop; shopSel = null;
  $$(".shop-tabs [data-shop]").forEach((x) => x.classList.toggle("sel", x === b));
  renderShop();
}));
function renderShop() {
  const items = shopItems();
  if (!shopSel || !items.find((i) => i.id === shopSel)) shopSel = (items.find(equipped) || items[0]).id;
  $("#shopGrid").innerHTML = items.map((it) => {
    const st = equipped(it) ? `<span class="price eq">✔ EQUIPADO</span>` : owns(it) ? `<span class="price own">TUYO</span>` : `<span class="price">💵 ${it.precio.toLocaleString("es")}</span>`;
    const ic = shopTab === "char" ? `<span class="ic">${it.id === "clasico" ? "🧍" : "🧑‍💼"}</span>` : `<span class="swatch" style="background:#${it.color.toString(16).padStart(6, "0")}"></span>`;
    return `<div class="item ${it.id === shopSel ? "sel" : ""}" data-id="${esc(it.id)}">${ic}<b>${esc(it.nombre)}</b><small>${esc(it.desc || "")}</small>${st}</div>`;
  }).join("");
  const it = items.find((i) => i.id === shopSel);
  $("#shopName").textContent = it.nombre;
  $("#shopDesc").textContent = it.desc || "";
  const btn = $("#shopBtn");
  btn.disabled = false;
  if (equipped(it)) { btn.textContent = "✔ EQUIPADO"; btn.disabled = true; }
  else if (owns(it)) btn.textContent = "EQUIPAR";
  else if (profile.data.coins >= it.precio) btn.textContent = `COMPRAR · 💵 ${it.precio.toLocaleString("es")}`;
  else { btn.textContent = `TE FALTAN 💵 ${(it.precio - profile.data.coins).toLocaleString("es")}`; btn.disabled = true; }
  updateShopView();
}
$("#shopGrid").addEventListener("click", (e) => { const c = e.target.closest(".item"); if (c) { shopSel = c.dataset.id; renderShop(); } });
$("#shopBtn").addEventListener("click", () => {
  const it = shopItems().find((i) => i.id === shopSel); if (!it) return;
  const kind = shopTab === "char" ? "char" : "chair";
  if (!owns(it)) {
    if (!profile.buy(kind, it.id, it.precio)) return toast("No te alcanzan los billetes");
    sfx.play("goal"); toast(`¡Compraste ${it.nombre}!`);
    profile.checkShopAchievements().forEach((a) => toast(`🏅 Logro: ${a.name} (+${a.reward} 💵)`, 3500));
  }
  profile.equip(kind, it.id);
  renderShop();
});
// vista previa 3D del personaje sentado en su silla
function startShopView() {
  if (shopView) return;
  const cv = $("#shopCanvas");
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.6));
  const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(3, 6, 5); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 2.8, 7.2); cam.lookAt(0, 1.5, 0);
  const holder = new THREE.Group(); sc.add(holder);
  shopView = { r, sc, cam, holder, ch: null, last: performance.now(), raf: 0 };
  const loop = (t) => {
    if (current !== "shop") { stopShopView(); return; }
    shopView.raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - shopView.last) / 1000); shopView.last = t;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (w && h && (cv.width !== Math.round(w * r.getPixelRatio()) || cv.height !== Math.round(h * r.getPixelRatio()))) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    holder.rotation.y += dt * 0.6;
    if (shopView.ch && shopView.ch.custom) updateCustom(shopView.ch, dt, t / 1000, "seated");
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
  const charId = shopTab === "char" ? shopSel : myChar();
  const chairId = shopTab === "chair" ? shopSel : profile.data.chair;
  const { chair } = makeChair(0, chairOf(chairId));
  H.add(chair);
  const root = new THREE.Group(); H.add(root);
  const useCustom = charId !== "clasico" && assets.getChar(charId);
  const ch = useCustom ? makeCustomCharacter(0, charId, 0x2f78c6) : makeCharacter(0, 0, 10);
  root.add(ch.person);
  shopView.ch = ch;
}

// ---------------------------------------------------------------- perfil y logros
function openProfile() {
  const d = profile.data, st = d.stats;
  const pct = st.matches ? Math.round((st.wins / st.matches) * 100) : 0;
  const cards = [["PARTIDOS", st.matches], ["VICTORIAS", st.wins], ["% VICTORIAS", pct + "%"], ["DERROTAS", st.losses], ["EMPATES", st.ties], ["GOLES / PUNTOS", st.goals], ["PASES", st.passes], ["ROBOS", st.steals], ["DERRIBOS", st.knocks], ["TIROS ESPECIALES", st.specials], ["GOLES ESPECIALES", st.specialGoals], ["TORNEOS GANADOS", st.tours], ["PARTIDOS EN LÍNEA", st.online], ["BILLETES", d.coins.toLocaleString("es")]];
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

// para pruebas
window.__ofc = { get game() { return game; }, room, startSolo, pick, Game, hud };
