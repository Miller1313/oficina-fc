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
  stats: { matches: 0, wins: 0, losses: 0, ties: 0, goals: 0, passes: 0, steals: 0, knocks: 0, specials: 0, specialGoals: 0, online: 0, tours: 0, sportWins: {} },
});

let data;
try { data = Object.assign(empty(), JSON.parse(localStorage.getItem(KEY) || "{}")); data.stats = Object.assign(empty().stats, data.stats || {}); }
catch { data = empty(); }
const listeners = new Set();
function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} listeners.forEach((f) => f()); }

export const profile = {
  get data() { return data; },
  onChange(f) { listeners.add(f); return () => listeners.delete(f); },
  ownsChar(id, price) { return !price || data.ownedChars.includes(id); },
  ownsChair(id) { return data.ownedChairs.includes(id) || (CHAIRS.find((c) => c.id === id) || {}).price === 0; },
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
    const unlocked = [];
    for (const a of ACHIEVEMENTS) if (!data.achieved.includes(a.id) && a.test(s, m, data)) { data.achieved.push(a.id); unlocked.push(a); coins += a.reward; }
    data.coins += coins;
    save();
    return { coins, unlocked, win, tie };
  },
  checkShopAchievements() {
    const unlocked = [];
    for (const a of ACHIEVEMENTS) if (!data.achieved.includes(a.id) && a.test(data.stats, null, data)) { data.achieved.push(a.id); unlocked.push(a); data.coins += a.reward; }
    if (unlocked.length) save();
    return unlocked;
  },
};
