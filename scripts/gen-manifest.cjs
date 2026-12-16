// Genera public/modelos.json con los personajes y animaciones que haya en las carpetas.
// Se ejecuta solo antes de cada compilación (npm run build).
// Precio de un personaje en la tienda: ponlo al final del nombre del archivo, por ejemplo
//   vaquero_3500.fbx  ->  "Vaquero", 3500 billetes
// Sin precio: el primero es gratis y los demás cuestan 3000.
const fs = require("fs");
const path = require("path");
const pub = path.join(__dirname, "..", "public");
const files = (dir) => {
  const d = path.join(pub, dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => /\.(fbx|glb|gltf)$/i.test(f)).sort();
};
const nice = (s) => s.replace(/[_-]+/g, " ").replace(/([a-zñ])(\d)/gi, "$1 $2").trim().replace(/\b\w/g, (c) => c.toUpperCase());
const personajes = files("personajes").map((f, i) => {
  const base = f.replace(/\.(fbx|glb|gltf)$/i, "");
  const m = base.match(/^(.*?)[_-](\d{3,6})$/);
  const nombre = nice(m ? m[1] : base);
  const precio = m ? parseInt(m[2], 10) : i === 0 ? 0 : 3000;
  return { file: `personajes/${f}`, id: base.toLowerCase(), nombre, precio };
});
// Sillas: igual que los personajes (public/sillas/gamer_4000.glb -> "Gamer", 4000 billetes; sin precio cuestan 2000)
const sillas = files("sillas").map((f) => {
  const base = f.replace(/\.(fbx|glb|gltf)$/i, "");
  const m = base.match(/^(.*?)[_-](\d{3,6})$/);
  return { file: `sillas/${f}`, id: "m-" + (m ? m[1] : base).toLowerCase(), nombre: nice(m ? m[1] : base), precio: m ? parseInt(m[2], 10) : 2000 };
});
const out = { personajes, sillas, animaciones: files("animaciones").map((f) => `animaciones/${f}`) };
fs.writeFileSync(path.join(pub, "modelos.json"), JSON.stringify(out, null, 2));
console.log("modelos.json:", personajes.length, "personajes,", sillas.length, "sillas,", out.animaciones.length, "animaciones");
