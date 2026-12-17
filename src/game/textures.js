import * as THREE from "three";

function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function grain(ctx, w, h, amount, alpha) {
  for (let i = 0; i < amount; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}

// Canchas (1024x512 = 36 x 22 metros aprox.)
export function makeCourtTexture(sport) {
  const [c, ctx] = canvas(1024, 512);
  if (sport === "football") {
    // césped artificial de oficina con franjas
    ctx.fillStyle = "#2f8049"; ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 12; i++) if (i % 2 === 0) { ctx.fillStyle = "#2a7341"; ctx.fillRect(i * (1024 / 12), 0, 1024 / 12, 512); }
    grain(ctx, 1024, 512, 9000, 0.05);
  } else if (sport === "basketball") {
    // parquet
    ctx.fillStyle = "#c98c50"; ctx.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 16) {
      for (let x = (y / 16) % 2 ? -40 : 0; x < 1024; x += 80) {
        const l = 0.92 + Math.random() * 0.14;
        ctx.fillStyle = `rgb(${Math.round(201 * l)},${Math.round(140 * l)},${Math.round(80 * l)})`;
        ctx.fillRect(x, y, 79, 15);
      }
    }
    ctx.fillStyle = "#1d4e89aa"; ctx.fillRect(28, 176, 150, 160); ctx.fillRect(1024 - 178, 176, 150, 160);
    ctx.fillStyle = "#1d4e8955"; ctx.beginPath(); ctx.arc(512, 256, 68, 0, Math.PI * 2); ctx.fill();
  } else if (sport === "handball") {
    ctx.fillStyle = "#2b5d8c"; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#e0874a";
    for (const [x, a0, a1] of [[28, -Math.PI / 2, Math.PI / 2], [996, Math.PI / 2, Math.PI * 1.5]]) { ctx.beginPath(); ctx.moveTo(x, 256); ctx.arc(x, 256, 120, a0, a1); ctx.fill(); }
    grain(ctx, 1024, 512, 4000, 0.04);
  } else if (sport === "dodgeball") {
    ctx.fillStyle = "#4b3482"; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#5c42a0"; ctx.fillRect(36, 24, 952, 464);
    ctx.fillStyle = "#ffd16633"; ctx.fillRect(496, 24, 32, 464);
    grain(ctx, 1024, 512, 4000, 0.04);
  } else if (sport === "carrera") {
    ctx.fillStyle = "#3b3f46"; ctx.fillRect(0, 0, 1024, 512);
    grain(ctx, 1024, 512, 12000, 0.06);
    ctx.strokeStyle = "#f4f6f0aa"; ctx.lineWidth = 5; ctx.setLineDash([26, 22]);
    ctx.beginPath(); ctx.roundRect(150, 105, 724, 302, 150); ctx.stroke(); ctx.setLineDash([]);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { ctx.fillStyle = (x + y) % 2 ? "#111" : "#fff"; ctx.fillRect(504 + x * 10, 400 + y * 12, 10, 12); }
  } else if (sport === "bandera") {
    ctx.fillStyle = "#3d7f3a"; ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 14; i++) if (i % 2) { ctx.fillStyle = "#377536"; ctx.fillRect(i * 73, 0, 73, 512); }
    for (const [x, c] of [[82, "#2b7de988"], [942, "#e6394688"]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, 256, 70, 0, Math.PI * 2); ctx.fill(); }
  } else if (sport === "bolos") {
    ctx.fillStyle = "#d9a86c"; ctx.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 18) { ctx.fillStyle = (y / 18) % 2 ? "#cf9b5e" : "#ddb07a"; ctx.fillRect(0, y, 1024, 17); }
    ctx.fillStyle = "#1d4e8955"; ctx.fillRect(0, 150, 120, 212); ctx.fillStyle = "#a32b2b55"; ctx.fillRect(904, 150, 120, 212);
  } else if (sport === "royale") {
    ctx.fillStyle = "#3a3f47"; ctx.fillRect(0, 0, 1024, 512);
    grain(ctx, 1024, 512, 12000, 0.06);
    for (let i = 0; i < 1024; i += 40) { ctx.fillStyle = (i / 40) % 2 ? "#ffbe0b" : "#111"; ctx.fillRect(i, 0, 40, 14); ctx.fillRect(i, 498, 40, 14); }
    ctx.strokeStyle = "#ff595e"; ctx.lineWidth = 10;
    for (const r of [80, 170]) { ctx.beginPath(); ctx.arc(512, 256, r, 0, Math.PI * 2); ctx.stroke(); }
  } else if (sport === "sumo") {
    ctx.fillStyle = "#3b3b44"; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#c9a46b"; ctx.beginPath(); ctx.ellipse(512, 256, 300, 275, 0, 0, Math.PI * 2); ctx.fill();
    grain(ctx, 1024, 512, 14000, 0.07);
    ctx.fillStyle = "#d8b97f"; ctx.beginPath(); ctx.ellipse(512, 256, 245, 225, 0, 0, Math.PI * 2); ctx.fill();
  } else if (sport === "beisbol") {
    ctx.fillStyle = "#2f8049"; ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 16; i++) if (i % 2) { ctx.fillStyle = "#2a7341"; ctx.fillRect(i * 64, 0, 64, 512); }
    grain(ctx, 1024, 512, 9000, 0.05);
    const X = (x) => ((x + 17) / 34) * 1024, Y = (z) => ((z + 9.3) / 18.6) * 512;
    ctx.fillStyle = "#b7875a";
    ctx.beginPath(); ctx.moveTo(X(-14.4), Y(0)); ctx.lineTo(X(-9.1), Y(5.4)); ctx.lineTo(X(-3.7), Y(0)); ctx.lineTo(X(-9.1), Y(-5.4)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2f8049"; ctx.beginPath(); ctx.moveTo(X(-12.6), Y(0)); ctx.lineTo(X(-9.1), Y(3.5)); ctx.lineTo(X(-5.6), Y(0)); ctx.lineTo(X(-9.1), Y(-3.5)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5;
    for (const s2 of [1, -1]) { ctx.beginPath(); ctx.moveTo(X(-13.6), Y(0)); ctx.lineTo(X(-13.6 + 9.3), Y(s2 * 9.3)); ctx.stroke(); }
  } else if (sport === "golf") {
    ctx.fillStyle = "#3a9d4f"; ctx.fillRect(0, 0, 1024, 512);
    grain(ctx, 1024, 512, 20000, 0.05);
    ctx.strokeStyle = "#2c7a3d"; ctx.lineWidth = 16; ctx.strokeRect(8, 8, 1008, 496);
  } else if (sport === "almohadas" || sport === "boxeo") {
    ctx.fillStyle = sport === "boxeo" ? "#262a33" : "#6d597a"; ctx.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 ? 0 : 32; x < 1024; x += 64) { ctx.fillStyle = sport === "boxeo" ? "#2c313b" : "#75628a"; ctx.fillRect(x, y, 32, 32); }
    grain(ctx, 1024, 512, 14000, 0.05);
  } else if (sport === "ligas") {
    ctx.fillStyle = "#b98b5e"; ctx.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 18) { ctx.fillStyle = (y / 18) % 2 ? "#b28457" : "#c09466"; ctx.fillRect(0, y, 1024, 17); }
    ctx.fillStyle = "#e63946"; ctx.fillRect(((-12.9 + 17) / 34) * 1024, 0, 10, 512);
  } else if (sport === "volleyball") {
    ctx.fillStyle = "#256a92"; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = "#d88a3d"; ctx.fillRect(36, 24, 952, 464);
    ctx.fillStyle = "#e39c55"; ctx.fillRect(342, 24, 340, 464);
    grain(ctx, 1024, 512, 5000, 0.04);
  } else {
    // hielo
    const g = ctx.createRadialGradient(512, 256, 40, 512, 256, 600);
    g.addColorStop(0, "#f4fbff"); g.addColorStop(1, "#d3e7f3");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = "rgba(140,170,190,.25)"; ctx.lineWidth = 1;
    for (let i = 0; i < 160; i++) { ctx.beginPath(); const x = Math.random() * 1024, y = Math.random() * 512; ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 120, y + (Math.random() - 0.5) * 40); ctx.stroke(); }
    ctx.strokeStyle = "#3b82f6aa"; ctx.lineWidth = 8;
    for (const x of [350, 674]) { ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, 498); ctx.stroke(); }
    ctx.fillStyle = "#ef444466";
    for (const [x, y] of [[200, 130], [200, 382], [824, 130], [824, 382]]) { ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill(); }
  }

  ctx.strokeStyle = sport === "hockey" ? "#ef4444cc" : "#f4f6f0ee";
  ctx.lineWidth = 7;
  if (["royale", "carrera", "bandera", "sumo", "beisbol", "golf", "almohadas", "boxeo", "ligas", "curling"].includes(sport)) {
    // sin líneas de cancha
  } else if (sport === "volleyball" || sport === "dodgeball") {
    ctx.strokeRect(36, 24, 952, 464);
    ctx.beginPath(); ctx.moveTo(512, 24); ctx.lineTo(512, 488); ctx.stroke();
    ctx.lineWidth = 5;
    for (const x of [342, 682]) { ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, 488); ctx.stroke(); }
  } else {
    ctx.strokeRect(28, 18, 968, 476);
    ctx.beginPath(); ctx.moveTo(512, 18); ctx.lineTo(512, 494); ctx.stroke();
    ctx.beginPath(); ctx.arc(512, 256, 68, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(512, 256, 6, 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill();
    if (sport === "basketball") {
      ctx.beginPath(); ctx.arc(178, 256, 56, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(1024 - 178, 256, 56, Math.PI / 2, -Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(70, 256, 185, -1.22, 1.22); ctx.stroke();
      ctx.beginPath(); ctx.arc(1024 - 70, 256, 185, Math.PI - 1.22, Math.PI + 1.22); ctx.stroke();
      ctx.strokeRect(28, 176, 150, 160); ctx.strokeRect(1024 - 178, 176, 150, 160);
    } else {
      ctx.strokeRect(28, 146, 110, 220); ctx.strokeRect(1024 - 138, 146, 110, 220);
      ctx.strokeRect(28, 196, 46, 120); ctx.strokeRect(1024 - 74, 196, 46, 120);
      if (sport === "football") {
        ctx.beginPath(); ctx.arc(138, 256, 40, -1.2, 1.2); ctx.stroke();
        ctx.beginPath(); ctx.arc(1024 - 138, 256, 40, Math.PI - 1.2, Math.PI + 1.2); ctx.stroke();
      }
    }
  }
  // logo central
  ctx.save();
  ctx.translate(512, 256);
  ctx.globalAlpha = sport === "hockey" ? 0.18 : 0.14;
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 34px Arial";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("CAOS CORPORATIVO", 0, 0);
  ctx.restore();
  return toTex(c);
}

// Balón de baloncesto (mapa equirectangular)
export function makeBasketballTexture() {
  const [c, ctx] = canvas(512, 256);
  ctx.fillStyle = "#e0661a"; ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9000; i++) { ctx.fillStyle = `rgba(${Math.random() > 0.5 ? "120,40,0" : "255,170,90"},.18)`; ctx.fillRect(Math.random() * 512, Math.random() * 256, 1.5, 1.5); }
  ctx.strokeStyle = "#1a0d05"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(512, 128); ctx.stroke();
  for (const x of [0, 256, 512]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
  for (const off of [128, 384]) {
    ctx.beginPath();
    for (let y = 0; y <= 256; y += 4) { const x = off + Math.sin((y / 256) * Math.PI) * 70 * (off === 128 ? 1 : -1); y === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke();
  }
  return toTex(c);
}

export function makePuckTexture() {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = "#15181d"; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#3a414c"; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(128, 128, 100, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#e9eef3"; ctx.font = "900 46px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("OFC", 128, 132);
  return toTex(c);
}

// Barra de equilibrio flotante sobre cada jugador
export function createBarCanvas() {
  const [c, ctx] = canvas(256, 40);
  const tex = toTex(c); tex.minFilter = THREE.LinearFilter;
  return { canvas: c, ctx, tex };
}
export function drawBar(hb, ratio, ghost, regen, team) {
  const { ctx, canvas: cv, tex } = hb;
  const w = cv.width, h = cv.height;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(2, 4, w - 4, h - 8, 10);
  const fg = ctx.createLinearGradient(0, 4, 0, h - 4);
  fg.addColorStop(0, "#3a4b5c"); fg.addColorStop(0.5, "#16212c"); fg.addColorStop(1, "#0a1017");
  ctx.fillStyle = fg; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = regen ? "#72efdd" : (team === 0 ? "#58b4fa" : "#ff7e7e"); ctx.stroke();
  const ix = 9, iy = 10, iw = w - 18, ih = h - 20;
  ctx.beginPath(); ctx.roundRect(ix, iy, iw, ih, 5); ctx.fillStyle = "#070c12"; ctx.fill(); ctx.clip();
  if (ghost > ratio) { ctx.fillStyle = "rgba(255,89,94,.6)"; ctx.fillRect(ix, iy, iw * ghost, ih); }
  const fw = Math.max(0, iw * ratio);
  if (fw > 0) {
    const g = ctx.createLinearGradient(0, iy, 0, iy + ih);
    const cols = ratio > 0.55 ? ["#9bf6ff", "#2ec4b6", "#156b63"] : ratio > 0.28 ? ["#ffe169", "#ffbe0b", "#b37400"] : ["#ff8fa3", "#ff595e", "#9e1922"];
    g.addColorStop(0, cols[0]); g.addColorStop(0.35, cols[1]); g.addColorStop(1, cols[2]);
    ctx.fillStyle = g; ctx.fillRect(ix, iy, fw, ih);
    ctx.fillStyle = "rgba(255,255,255,.26)"; ctx.fillRect(ix, iy, fw, ih * 0.36);
  }
  ctx.fillStyle = "rgba(7,12,18,.55)";
  for (let s = 1; s < 5; s++) ctx.fillRect(ix + (iw / 5) * s - 1, iy, 2.2, ih);
  ctx.restore();
  tex.needsUpdate = true;
}

// Etiqueta con el nombre
export function makeNameTag(name, team, isMe, isBot) {
  const [c, ctx] = canvas(256, 64);
  ctx.font = "800 30px Arial";
  const label = (isBot ? "🤖 " : "") + name;
  const tw = Math.min(236, ctx.measureText(label).width + 30);
  const x = (256 - tw) / 2;
  ctx.beginPath(); ctx.roundRect(x, 10, tw, 44, 22);
  ctx.fillStyle = isMe ? "#ffd166" : (team === 0 ? "#1f5fa3e6" : "#a32b2be6");
  ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = "#ffffffaa"; ctx.stroke();
  ctx.fillStyle = isMe ? "#1a1300" : "#fff";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, 128, 33, 220);
  const t = toTex(c); t.minFilter = THREE.LinearFilter;
  return t;
}

// Número en la espalda
export function makeNumberTex(num, team) {
  const [c, ctx] = canvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = "900 92px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 8; ctx.strokeStyle = team === 0 ? "#0b2d55" : "#4d0f12"; ctx.strokeText(String(num), 64, 70);
  ctx.fillStyle = "#ffffff"; ctx.fillText(String(num), 64, 70);
  return toTex(c);
}

// Cielo degradado
export function makeSkyTexture(stops) {
  const [c, ctx] = canvas(8, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  stops.forEach(([p, col]) => g.addColorStop(p, col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 512);
  return toTex(c);
}

// Ventanas iluminadas para edificios
export function makeWindowsTexture(lit = 0.45, tint = "#ffd89a") {
  const [c, ctx] = canvas(128, 256);
  ctx.fillStyle = "#151b26"; ctx.fillRect(0, 0, 128, 256);
  for (let y = 6; y < 256; y += 16) for (let x = 6; x < 128; x += 14) {
    ctx.fillStyle = Math.random() < lit ? tint : "#232b3a";
    ctx.fillRect(x, y, 8, 10);
  }
  const t = toTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Pantalla de monitor con "gráficas" de oficina
export function makeScreenTexture(seed = 0) {
  const [c, ctx] = canvas(128, 80);
  ctx.fillStyle = seed % 2 ? "#0e2a4a" : "#13283a"; ctx.fillRect(0, 0, 128, 80);
  ctx.fillStyle = "#3b82f6"; ctx.fillRect(0, 0, 128, 10);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = ["#22c55e", "#facc15", "#38bdf8", "#f472b6"][(i + seed) % 4]; const h = 10 + ((i * 37 + seed * 13) % 45); ctx.fillRect(10 + i * 18, 72 - h, 12, h); }
  ctx.fillStyle = "#cbd5e1"; for (let i = 0; i < 3; i++) ctx.fillRect(10, 16 + i * 6, 40 + ((seed * 7 + i * 11) % 40), 3);
  return toTex(c);
}

// Emojis como textura (para los emotes sobre los jugadores)
const emojiCache = new Map();
export function emojiTex(e) {
  if (emojiCache.has(e)) return emojiCache.get(e);
  const [c, ctx] = canvas(128, 128);
  ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fillStyle = "rgba(15,24,34,.85)"; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = "#ffd166"; ctx.stroke();
  ctx.font = "72px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(e, 64, 70);
  const t = toTex(c); t.minFilter = THREE.LinearFilter;
  emojiCache.set(e, t);
  return t;
}
