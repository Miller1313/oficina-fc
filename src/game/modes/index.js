// Deportes nuevos (cada uno en su archivo) y su ficha para el menú
import { Sumo } from "./sumo.js";
import { Boxeo } from "./boxeo.js";
import { Almohadas } from "./almohadas.js";
import { Beisbol } from "./beisbol.js";
import { Golf } from "./golf.js";
import { Curling } from "./curling.js";
import { Ligas } from "./ligas.js";

export const MODE_SPORTS = {
  boxeo: { name: "BOXEO", emoji: "🥊", action: "JAB", radius: 0.3, minY: 0.2, desc: "1 vs 1 de pie: rounds, caídas, cuenta de 10, nocaut y jueces" },
  sumo: { name: "SUMO", emoji: "🔵", action: "EMBESTIR", radius: 0.3, minY: 0.2, desc: "Saca a los rivales del círculo a empujones; salirte es perder" },
  almohadas: { name: "ALMOHADAS", emoji: "🛏️", action: "ALMOHADAZO", radius: 0.3, minY: 0.2, desc: "Guerra de almohadas de pie: el último equipo de pie gana" },
  beisbol: { name: "BÉISBOL", emoji: "⚾", action: "BATEAR", radius: 0.3, minY: 0.2, desc: "Batea, lanza y atrapa; 3 strikes out, 3 outs cambio" },
  golf: { name: "MINI GOLF", emoji: "⛳", action: "TIRAR", radius: 0.3, minY: 0.2, desc: "3 hoyos entre escritorios: menos golpes gana el hoyo" },
  curling: { name: "CURLING", emoji: "🥌", action: "LANZAR", radius: 0.3, minY: 0.2, desc: "Lanza tu silla lo más cerca de la orilla de la azotea sin caerte" },
  ligas: { name: "TIRO CON LIGAS", emoji: "🎯", action: "DISPARAR", radius: 0.3, minY: 0.2, desc: "Dispara ligas a vasos, patitos y al jefe" },
};
export const MODE_TARGET = { boxeo: 99, sumo: 5, almohadas: 5, beisbol: 99, golf: 99, curling: 99, ligas: 40 };
export const STANDING = ["boxeo", "almohadas"];
const MODES = { sumo: Sumo, boxeo: Boxeo, almohadas: Almohadas, beisbol: Beisbol, golf: Golf, curling: Curling, ligas: Ligas };
export function createMode(g) { const C = MODES[g.sport]; return C ? new C(g) : null; }
