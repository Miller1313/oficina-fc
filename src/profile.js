import { ACCESSORIES } from "./game/models.js";
// Perfil local del jugador: billetes (monedas), estadísticas, logros, compras y equipamiento.
const KEY = "ofc-profile";

export const CHAIRS = [
  { id: "clasica", name: "Silla Clásica", price: 0, frame: 0x161b22, metal: 0x4a5560, desc: "La de siempre, fiel y gastada" },
  { id: "cuero", name: "Ejecutiva de Cuero", price: 1500, frame: 0x5b3a22, metal: 0xc9a227, desc: "Para el gerente que llevas dentro" },
  { id: "madera", name: "Madera Vintage", price: 1800, frame: 0x8c5a32, metal: 0x3a2a1a, desc: "Rechina, pero con estilo" },
  { id: "rosa", name: "Rosa Chicle", price: 2200, frame: 0xff7eb6, metal: 0xffffff, desc: "Imposible no verte" },
  { id: "neon", name: "Gamer Neón", price: 3200, frame: 0x0a0a12, metal: 0x00e5ff, emissive: 0x00e5ff, desc: "Con luces que no sirven para nada" },
  { id: "cromo", name: "Cromo Total", price: 4500, frame: 0xd6dde3, metal: 0xffffff, metalness: 0.9, desc: "Brilla más que el piso de la oficina" },
  { id: "dorada", name: "Trono Dorado", price: 8000, frame: 0xd4a017, metal: 0xffe28a, metalness: 0.85, desc: "Solo para leyendas del caos corporativo" },
];

export const GOALFX = [
  { id: "confeti", name: "Confeti", price: 0, icon: "🎊", desc: "Confeti con los colores del equipo" },
  { id: "dorado", name: "Confeti Dorado", price: 2000, icon: "✨", desc: "Lluvia de oro para tus goles" },
  { id: "corazones", name: "Corazones", price: 2500, icon: "❤️", desc: "Anota con amor" },
  { id: "billetes", name: "Lluvia de Billetes", price: 3500, icon: "💵", desc: "Como el día de quincena" },
  { id: "fuegos", name: "Fuegos Artificiales", price: 5000, icon: "🎆", desc: "Explosiones de colores en el cielo" },
];
export const TRAILS = [
  { id: "ninguna", name: "Sin estela", price: 0, color: 0x000000, icon: "⬜", desc: "Discreto" },
  { id: "chispas", name: "Chispas", price: 1500, color: 0xffd166, icon: "✨", desc: "Chispas doradas al correr" },
  { id: "humo", name: "Humo", price: 2000, color: 0xb8c4ce, icon: "💨", desc: "Ruedas echando humo" },
  { id: "fuego", name: "Fuego", price: 3000, color: 0xff7a1a, icon: "🔥", desc: "Silla a toda máquina" },
  { id: "electrica", name: "Eléctrica", price: 3500, color: 0x00e5ff, icon: "⚡", desc: "Cortocircuito con estilo" },
  { id: "arcoiris", name: "Arcoíris", price: 4500, color: -1, icon: "🌈", desc: "Todos los colores a la vez" },
];
export const EMOTE_PACKS = [
  { id: "fiesta", name: "Pack Fiesta", price: 2500, emotes: ["🎉", "🥳", "💃", "🕺"], desc: "Para celebrar a lo grande" },
  { id: "oficina", name: "Pack Oficina", price: 2000, emotes: ["☕", "📎", "🖨️", "💼"], desc: "Vida de oficinista" },
  { id: "criollo", name: "Pack Criollo", price: 3000, emotes: ["🇻🇪", "🥟", "🤙", "🫡"], desc: "Bien venezolano" },
];
export const LEAGUES = [
  { name: "Pasante", min: 0, icon: "🧑‍🎓" }, { name: "Asistente", min: 100, icon: "📎" }, { name: "Analista", min: 250, icon: "📊" },
  { name: "Coordinador", min: 450, icon: "📋" }, { name: "Gerente", min: 700, icon: "💼" }, { name: "Director", min: 1000, icon: "🏢" }, { name: "CEO", min: 1400, icon: "👑" },
];
export const leagueOf = (lp) => { let k = 0; LEAGUES.forEach((l, i) => { if (lp >= l.min) k = i; }); return k; };
export const STORY = [
  { id: "s1", dept: "Contabilidad", sport: "football", arena: "oficina", diff: "facil", rules: "clasico", minutes: 2, reward: 200, desc: "Los contadores juegan con calculadora en mano" },
  { id: "s2", dept: "Recursos Humanos", sport: "basketball", arena: "cafeteria", diff: "facil", rules: "clasico", minutes: 2, reward: 250, desc: "Te entrevistan en la cancha" },
  { id: "s3", dept: "Sistemas", sport: "hockey", arena: "servidores", diff: "normal", rules: "clasico", minutes: 2, reward: 300, desc: "Ellos conocen cada cable del cuarto de servidores" },
  { id: "s4", dept: "Mercadeo", sport: "volleyball", arena: "azotea", diff: "normal", rules: "clasico", minutes: 3, reward: 350, desc: "Saben vender cada remate" },
  { id: "s5", dept: "Logística", sport: "handball", arena: "estacionamiento", diff: "normal", rules: "clasico", minutes: 2, reward: 400, desc: "Entregan el balón a domicilio" },
  { id: "s6", dept: "Ventas", sport: "dodgeball", arena: "oficina", diff: "normal", rules: "puntos", minutes: 3, reward: 450, desc: "Te lanzan ofertas… y balonazos" },
  { id: "s7", dept: "Mensajería", sport: "carrera", arena: "estacionamiento", diff: "normal", rules: "puntos", minutes: 3, reward: 500, desc: "Nadie corre más rápido en silla" },
  { id: "s8", dept: "Seguridad", sport: "bandera", arena: "servidores", diff: "dificil", rules: "clasico", minutes: 3, reward: 550, desc: "Cuidan su bandera con la vida" },
  { id: "s9", dept: "Mantenimiento", sport: "bolos", arena: "cafeteria", diff: "dificil", rules: "clasico", minutes: 2, reward: 600, desc: "Expertos en tumbar papeleras" },
  { id: "s10", dept: "Finanzas", sport: "basketball", arena: "azotea", diff: "dificil", rules: "caos", minutes: 3, reward: 700, desc: "Invierten todo en triples" },
  { id: "s11", dept: "Junta Directiva", sport: "royale", arena: "merida", diff: "dificil", rules: "puntos", minutes: 3, reward: 800, desc: "Solo uno se queda con la silla" },
  { id: "s12", dept: "El CEO", sport: "football", arena: "merida", diff: "dificil", rules: "caos", minutes: 3, reward: 1500, desc: "La final: ganarle al jefe de jefes" },
];
const CH_POOL = [
  { id: "win", text: "Gana {n} partido(s)", key: "wins", d: [1, 2], w: [6, 10] },
  { id: "play", text: "Juega {n} partidos", key: "matches", d: [2, 3], w: [12, 18] },
  { id: "goals", text: "Anota {n} goles o puntos", key: "goals", d: [3, 6], w: [20, 35] },
  { id: "pass", text: "Da {n} pases", key: "passes", d: [4, 8], w: [25, 40] },
  { id: "knock", text: "Tumba a {n} rivales de su silla", key: "knocks", d: [2, 4], w: [12, 20] },
  { id: "special", text: "Haz {n} tiros especiales", key: "specials", d: [1, 3], w: [6, 10] },
  { id: "steal", text: "Roba el balón {n} veces", key: "steals", d: [2, 4], w: [10, 18] },
  { id: "online", text: "Juega {n} partidos en línea", key: "online", d: [1, 2], w: [4, 8] },
  { id: "sport", text: "Gana {n} partido(s) de {sport}", key: "sportWin", d: [1, 1], w: [3, 5] },
];
const SPORT_NAMES = { football: "Fútbol", basketball: "Baloncesto", hockey: "Hockey", volleyball: "Voleibol", handball: "Balonmano", dodgeball: "Quemado", carrera: "Carrera", bandera: "Bandera", bolos: "Bolos", royale: "Silla Royale" };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const weekKey = (d = new Date()) => { const t = new Date(d); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return "w" + dayKey(t); };
function seeded(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
function makeChallenges(key, weekly) {
  const r = seeded(key), pool = CH_POOL.slice(), out = [];
  const sports = Object.keys(SPORT_NAMES);
  while (out.length < 3 && pool.length) {
    const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
    const [a, b] = weekly ? t.w : t.d;
    const n = a + Math.floor(r() * (b - a + 1));
    const sport = sports[Math.floor(r() * sports.length)];
    out.push({ id: t.id, key: t.key, n, sport, text: t.text.replace("{n}", n).replace("{sport}", SPORT_NAMES[sport]), prog: 0, done: false, reward: (weekly ? 500 : 100) + n * (weekly ? 25 : 30) });
  }
  return out;
}
export const DAILY_REWARDS = [60, 90, 120, 160, 220, 300, 600];

export const ACHIEVEMENTS = [
  { id: "first", name: "Primer día de trabajo", desc: "Juega tu primer partido", reward: 100, test: (s) => s.matches >= 1 },
  { id: "win1", name: "Empleado del mes", desc: "Gana un partido", reward: 150, test: (s) => s.wins >= 1 },
  { id: "win10", name: "Ascenso", desc: "Gana 10 partidos", reward: 500, test: (s) => s.wins >= 10 },
  { id: "win50", name: "Gerente general", desc: "Gana 50 partidos", reward: 2000, test: (s) => s.wins >= 50 },
  { id: "goals10", name: "Goleador de pasillo", desc: "Anota 10 goles o puntos", reward: 200, test: (s) => s.goals >= 10 },
  { id: "goals100", name: "Máquina de goles", desc: "Anota 100 goles o puntos", reward: 1500, test: (s) => s.goals >= 100 },
  { id: "hat", name: "Hat-trick", desc: "Anota 3 en un solo partido", reward: 300, test: (s, m) => m && m.goals >= 3 },
  { id: "pass25", name: "Trabajo en equipo", desc: "Da 25 pases", reward: 300, test: (s) => s.passes >= 25 },
  { id: "steal20", name: "Recursos inhumanos", desc: "Roba el balón 20 veces", reward: 300, test: (s) => s.steals >= 20 },
  { id: "knock25", name: "Demoledor", desc: "Tumba a 25 rivales de su silla", reward: 400, test: (s) => s.knocks >= 25 },
  { id: "special", name: "¡Tiro especial!", desc: "Anota con un tiro especial", reward: 250, test: (s) => s.specialGoals >= 1 },
  { id: "allsports", name: "Todoterreno", desc: "Gana en 5 deportes distintos", reward: 800, test: (s) => Object.keys(s.sportWins || {}).length >= 5 },
  { id: "rout", name: "Paliza", desc: "Gana por 5 o más de diferencia", reward: 300, test: (s, m) => m && m.win && m.diff >= 5 },
  { id: "golden", name: "Sangre fría", desc: "Gana en muerte súbita", reward: 400, test: (s, m) => m && m.win && m.golden },
  { id: "online", name: "Hora del café", desc: "Termina un partido en línea", reward: 200, test: (s) => s.online >= 1 },
  { id: "nobots", name: "Sin ayuda", desc: "Gana en línea sin bots", reward: 500, test: (s, m) => m && m.win && m.noBots },
  { id: "tour", name: "Campeón de la oficina", desc: "Gana un torneo", reward: 1000, test: (s) => s.tours >= 1 },
  { id: "shop3", name: "Comprador compulsivo", desc: "Compra 3 cosas en la tienda", reward: 500, test: (s, m, p) => p.bought >= 3 },
];

const empty = () => ({
  coins: 300, bought: 0, ownedChars: [], ownedChairs: ["clasica"], char: null, chair: "clasica", achieved: [],
  ownedAcc: [], acc: { cabeza: null, cara: null, cuello: null },
  lp: 0, ownedFx: ["confeti"], ownedTrails: ["ninguna"], ownedPacks: [], fx: "confeti", trail: "ninguna", story: [], login: { last: "", streak: 0 }, ch: null,
  stats: { matches: 0, wins: 0, losses: 0, ties: 0, goals: 0, passes: 0, steals: 0, knocks: 0, specials: 0, specialGoals: 0, online: 0, tours: 0, sportWins: {} },
});

let data;
try { data = Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || "{}")); data.stats = Object.assign(empty().stats, data.stats || {}); }
catch { data = empty(); }
const listeners = new Set();
function save() { data.savedAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} listeners.forEach((f) => f()); }

export const profile = {
  get data() { return data; },
  onChange(f) { listeners.add(f); return () => listeners.delete(f); },
  ownsChar(id, price) { return !price || data.ownedChars.includes(id); },
  owns(kind, id) {
    const it = this.catalog(kind).find((x) => x.id === id);
    if (it && !it.price) return true;
    return (data[{ fx: "ownedFx", trail: "ownedTrails", pack: "ownedPacks", chair: "ownedChairs", acc: "ownedAcc" }[kind]] || []).includes(id);
  },
  catalog(kind) { return { fx: GOALFX, trail: TRAILS, pack: EMOTE_PACKS, chair: CHAIRS, acc: ACCESSORIES }[kind] || []; },
  buyItem(kind, id) {
    const it = this.catalog(kind).find((x) => x.id === id);
    if (!it || data.coins < it.price) return false;
    data.coins -= it.price; data.bought++;
    data[{ fx: "ownedFx", trail: "ownedTrails", pack: "ownedPacks", chair: "ownedChairs", acc: "ownedAcc" }[kind]].push(id);
    save(); return true;
  },
  equipItem(kind, id) {
    if (kind === "fx") data.fx = id; else if (kind === "trail") data.trail = id; else if (kind === "chair") data.chair = id;
    else if (kind === "acc") { const a = ACCESSORIES.find((x) => x.id === id); if (a) { data.acc = { ...(data.acc || {}) }; data.acc[a.slot] = data.acc[a.slot] === id ? null : id; } }
    save();
  },
  myEmotes() { return EMOTE_PACKS.filter((p) => data.ownedPacks.includes(p.id)).flatMap((p) => p.emotes); },
  league() { const k = leagueOf(data.lp || 0); return { ...LEAGUES[k], idx: k, lp: data.lp || 0, next: LEAGUES[k + 1] || null }; },
  // retos: se renuevan solos cada día y cada semana
  challenges() {
    const dk = dayKey(), wk = weekKey();
    if (!data.ch) data.ch = {};
    let changed = false;
    if (data.ch.day !== dk) { data.ch.day = dk; data.ch.daily = makeChallenges(dk, false); changed = true; }
    if (data.ch.week !== wk) { data.ch.week = wk; data.ch.weekly = makeChallenges(wk, true); changed = true; }
    if (changed) save();
    return data.ch;
  },
  // recompensa por entrar cada día (racha de 7 días)
  dailyStatus() {
    const today = dayKey(), y = new Date(); y.setDate(y.getDate() - 1);
    const L = data.login || { last: "", streak: 0 };
    if (L.last === today) return { claimed: true, streak: L.streak };
    const streak = L.last === dayKey(y) ? (L.streak % 7) + 1 : 1;
    return { claimed: false, streak, reward: DAILY_REWARDS[streak - 1] };
  },
  claimDaily() {
    const st = this.dailyStatus();
    if (st.claimed) return 0;
    data.login = { last: dayKey(), streak: st.streak };
    data.coins += st.reward;
    save();
    return st.reward;
  },
  storyDone(id) { return data.story.includes(id); },
  completeStory(id, reward) { if (data.story.includes(id)) return 0; data.story.push(id); data.coins += reward; save(); return reward; },
  exportData() { return JSON.parse(JSON.stringify(data)); },
  importData(d) { if (!d || typeof d !== "object") return; data = Object.assign(empty(), d); data.stats = Object.assign(empty().stats, d.stats || {}); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} listeners.forEach((f) => f()); },
  ownsChair(id) { return data.ownedChairs.includes(id) || (CHAIRS.find((c) => c.id === id) || {}).price === 0; },
  // las sillas 3D (id "m-...") se compran con su precio de la tienda; ownsChair sirve igual
  buy(kind, id, price) {
    if (data.coins < price) return false;
    data.coins -= price; data.bought++;
    if (kind === "char") data.ownedChars.push(id); else data.ownedChairs.push(id);
    save();
    return true;
  },
  equip(kind, id) { if (kind === "char") data.char = id; else data.chair = id; save(); },
  addCoins(n) { data.coins += n; save(); },

  // al terminar un partido: suma estadísticas, billetes y revisa logros
  finishMatch({ result, myIdx, online, noBots, difficulty, tourWon }) {
    const s = data.stats;
    const me = (result.stats || []).find((x) => x.idx === myIdx) || { goals: 0, passes: 0, steals: 0, knocks: 0, specials: 0, specialGoals: 0 };
    const myTeam = me.team ?? result.myTeam ?? 0;
    const win = result.winner === myTeam, tie = result.winner === -1;
    s.matches++; if (win) s.wins++; else if (tie) s.ties++; else s.losses++;
    for (const k of ["goals", "passes", "steals", "knocks", "specials", "specialGoals"]) s[k] += me[k] || 0;
    if (online) s.online++;
    if (win) s.sportWins[result.sport] = (s.sportWins[result.sport] || 0) + 1;
    if (tourWon) s.tours++;
    let coins = win ? 120 : tie ? 50 : 25;
    coins += Math.min(10, me.goals || 0) * 15 + Math.min(5, me.knocks || 0) * 10 + Math.min(10, me.passes || 0) * 5 + (me.specialGoals || 0) * 40;
    let mult = online ? 1.5 : difficulty === "dificil" ? 1.3 : difficulty === "facil" ? 0.7 : 1;
    coins = Math.round(coins * mult) + (tourWon ? 400 : 0);
    const m = { win, goals: me.goals || 0, diff: Math.abs(result.blue - result.red), golden: !!result.golden, noBots };
    // liga
    const before = leagueOf(data.lp || 0);
    data.lp = Math.max(0, (data.lp || 0) + (win ? (online ? 35 : 25) : tie ? 8 : -12));
    const after = leagueOf(data.lp);
    let promoted = null, demoted = null;
    if (after > before) { promoted = LEAGUES[after]; coins += 300 * after; } else if (after < before) demoted = LEAGUES[after];
    // retos
    const ch = this.challenges(), doneCh = [];
    const delta = { wins: win ? 1 : 0, matches: 1, goals: me.goals || 0, passes: me.passes || 0, knocks: me.knocks || 0, specials: me.specials || 0, steals: me.steals || 0, online: online ? 1 : 0 };
    for (const c of [...(ch.daily || []), ...(ch.weekly || [])]) {
      if (c.done) continue;
      c.prog += c.key === "sportWin" ? (win && result.sport === c.sport ? 1 : 0) : delta[c.key] || 0;
      if (c.prog >= c.n) { c.prog = c.n; c.done = true; coins += c.reward; doneCh.push(c); }
    }
    const unlocked = [];
    for (const a of ACHIEVEMENTS) if (!data.achieved.includes(a.id) && a.test(s, m, data)) { data.achieved.push(a.id); unlocked.push(a); coins += a.reward; }
    data.coins += coins;
    save();
    return { coins, unlocked, win, tie, promoted, demoted, doneCh, league: LEAGUES[after], lp: data.lp };
  },
  checkShopAchievements() {
    const unlocked = [];
    for (const a of ACHIEVEMENTS) if (!data.achieved.includes(a.id) && a.test(data.stats, null, data)) { data.achieved.push(a.id); unlocked.push(a); data.coins += a.reward; }
    if (unlocked.length) save();
    return unlocked;
  },
};
