// Genera public/modelos.json con los personajes y animaciones que haya en las carpetas.
// Se ejecuta solo antes de cada compilación (npm run build).
// Precio de un personaje en la tienda: ponlo al final del nombre del archivo, por ejemplo
//   vaquero_3500.fbx  ->  "Vaquero", 3500 billetes
// Sin precio: el primero es gratis y los demás cuestan 3000. Con "_gratis" al final es gratis.
// Los guiones bajos son espacios: el_capitan_3500.fbx -> "El Capitán" (se agregan tildes comunes).
const fs = require("fs");
const path = require("path");
const pub = path.join(__dirname, "..", "public");
const files = (dir) => {
  const d = path.join(pub, dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => /\.(fbx|glb|gltf)$/i.test(f)).sort();
};
const TILDES = { capitan: "capitán", ergonomica: "ergonómica", clasica: "clásica", clasico: "clásico", tecnico: "técnico", medico: "médico", rapido: "rápido", rapida: "rápida", lider: "líder", campeon: "campeón", ejecutivo: "ejecutivo", jardin: "jardín", jose: "josé", maria: "maría", ingeniero: "ingeniero", pasante: "pasante", raton: "ratón", camion: "camión", bebe: "bebé", cafe: "café", mama: "mamá", papa: "papá", abogada: "abogada" };
const LOWER = new Set(["de", "del", "la", "las", "los", "el", "y"]);
const nice = (s) => s.replace(/[_-]+/g, " ").replace(/([a-zñ])(\d)/gi, "$1 $2").trim().split(/\s+/)
  .map((w, i) => { const t = TILDES[w.toLowerCase()] || w.toLowerCase(); return i > 0 && LOWER.has(t) ? t : t.charAt(0).toUpperCase() + t.slice(1); }).join(" ");
// precio al final del nombre ("_3500") o "_gratis"
const priced = (base, def) => {
  let m = base.match(/^(.*?)[_-](\d{3,6})$/);
  if (m) return [m[1], parseInt(m[2], 10)];
  m = base.match(/^(.*?)[_-](gratis|free)$/i);
  if (m) return [m[1], 0];
  return [base, def];
};
const personajes = files("personajes").map((f, i) => {
  const base = f.replace(/\.(fbx|glb|gltf)$/i, "");
  const [name, precio] = priced(base, i === 0 ? 0 : 3000);
  // el id no lleva el precio: si cambias el precio no se pierde la compra
  return { file: `personajes/${f}`, id: name.toLowerCase(), nombre: nice(name), precio };
});
// Sillas: igual que los personajes (public/sillas/gamer_4000.glb -> "Gamer", 4000 billetes; sin precio cuestan 2000)
const sillas = files("sillas").map((f) => {
  const base = f.replace(/\.(fbx|glb|gltf)$/i, "");
  const [name, precio] = priced(base, 2000);
  return { file: `sillas/${f}`, id: "m-" + name.toLowerCase(), nombre: nice(name), precio };
});
personajes.sort((a, b) => a.precio - b.precio || a.nombre.localeCompare(b.nombre));
sillas.sort((a, b) => a.precio - b.precio || a.nombre.localeCompare(b.nombre));
// paquetes de animaciones de pie (se cargan solo al jugar ese deporte)
const paquetes = {};
for (const k of ["boxeo", "almohadas"]) paquetes[k] = files("animaciones/" + k).map((f) => `animaciones/${k}/${f}`);
const out = { personajes, sillas, animaciones: files("animaciones").map((f) => `animaciones/${f}`), paquetes };
fs.writeFileSync(path.join(pub, "modelos.json"), JSON.stringify(out, null, 2));
console.log("modelos.json:", personajes.length, "personajes,", sillas.length, "sillas,", out.animaciones.length, "animaciones");
