// Genera public/modelos.json con los personajes y animaciones que haya en las carpetas.
// Se ejecuta solo antes de cada compilación (npm run build).
const fs = require("fs");
const path = require("path");
const pub = path.join(__dirname, "..", "public");
const list = (dir) => {
  const d = path.join(pub, dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => /\.(fbx|glb|gltf)$/i.test(f)).sort().map((f) => `${dir}/${f}`);
};
const out = { personajes: list("personajes"), animaciones: list("animaciones") };
fs.writeFileSync(path.join(pub, "modelos.json"), JSON.stringify(out, null, 2));
console.log("modelos.json:", out.personajes.length, "personajes,", out.animaciones.length, "animaciones");
