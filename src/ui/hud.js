// Interfaz sobre el juego: marcador, medidor, botones, joystick y carteles
const $ = (s) => document.querySelector(s);

export function createHud() {
  const el = {
    bs: $("#bs"), rs: $("#rs"), clock: $("#clock"), mode: $("#modeTag"),
    stabBox: $("#stabBox"), stabFill: $("#stabFill"), stabGhost: $("#stabGhost"), stabPct: $("#stabPct"), chair: $("#chairSvg"),
    vHud: $("#volleyHUD"), vTxt: $("#volleyTxt"), vd: [$("#vd1"), $("#vd2"), $("#vd3")],
    banner: $("#banner"), status: $("#status"), net: $("#netTag"),
    boost: $("#btnBoost"), boostLbl: $("#boostLbl"), act: $("#actLbl"), pass: $("#btnPass"), passLbl: $("#passLbl"),
    skip: $("#btnSkip"), count: $("#countdown"), mini: $("#miniBanner"), replayTag: $("#replayTag"), actBtn: $("#btnAct"),
    tnB: document.querySelector(".tn.blue"), tnR: document.querySelector(".tn.red"),
    sk: { turbo: $("#skTurbo"), magnet: $("#skMagnet"), chaos: $("#skChaos"), extra: $("#skExtra") },
  };
  const last = {};
  const set = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } };
  let bannerT = null;

  return {
    banner(text, d = 1400, team) {
      el.banner.textContent = text;
      el.banner.className = "show" + (team === 0 ? " t0" : team === 1 ? " t1" : "");
      clearTimeout(bannerT);
      bannerT = setTimeout(() => el.banner.classList.remove("show"), d);
    },
    status(text) { el.status.textContent = text; },
    mini(text, d = 1400, team) {
      el.mini.textContent = text;
      el.mini.className = "show" + (team === 0 ? " t0" : team === 1 ? " t1" : "");
      clearTimeout(this._mt);
      this._mt = setTimeout(() => el.mini.classList.remove("show"), d);
    },
    replay(on) { if (last.rp !== on) { last.rp = on; el.replayTag.classList.toggle("show", on); } },
    hitShake() {
      el.stabBox.classList.remove("hit"); void el.stabBox.offsetWidth; el.stabBox.classList.add("hit");
    },
    reset() { for (const k in last) delete last[k]; el.banner.className = ""; el.status.textContent = ""; },
    update(s) {
      set("bs", s.blue, (v) => (el.bs.textContent = v));
      set("rs", s.red, (v) => (el.rs.textContent = v));
      set("clock", s.clock, (v) => (el.clock.textContent = v));
      set("mode", s.stage, (v) => (el.mode.textContent = v));
      const pct = Math.round(Math.max(0, Math.min(100, s.stab)));
      set("pct", pct, (v) => {
        el.stabFill.style.width = v + "%";
        el.stabPct.textContent = v + "%";
        const c = v > 55 ? ["linear-gradient(180deg,#80ffdb,#2ec4b6 50%,#1b8a7f)", "#72efdd"] : v > 28 ? ["linear-gradient(180deg,#ffe169,#ffbe0b 50%,#b37400)", "#ffbe0b"] : ["linear-gradient(180deg,#ff8fa3,#ff595e 50%,#9e1922)", "#ff595e"];
        el.stabFill.style.background = c[0]; el.stabPct.style.color = c[1]; el.chair.style.fill = c[1];
      });
      set("ghost", Math.round(s.ghost), (v) => (el.stabGhost.style.width = `calc(${Math.max(0, Math.min(100, v))}% - 3px)`));
      set("regen", s.regen, (v) => el.stabFill.classList.toggle("regen", v));
      // impulso
      const bOn = s.boostT > 0, bCool = !bOn && s.boostCd > 0;
      set("bOn", bOn, (v) => el.boost.classList.toggle("active", v));
      set("bCool", bCool, (v) => el.boost.classList.toggle("cooling", v));
      const B = s.btns;
      set("bTxt", B && B.boost ? B.boost : bOn ? `⚡ ${s.boostT.toFixed(1)}s` : "IMPULSO", (v) => (el.boostLbl.textContent = v));
      set("bBlock", !!s.boostOn, (v) => el.boost.classList.toggle("active", v || bOn));
      // botones según el deporte (los deportes nuevos cambian nombres y ocultan los que no usan)
      set("btns", B ? JSON.stringify(B) : "", () => {
        const def = { turbo: ["⚡", "TURBO"], magnet: ["🧲", "IMÁN"], chaos: ["💥", "CAOS"], extra: ["💥", "PODER"] };
        for (const k of ["turbo", "magnet", "chaos", "extra"]) {
          const b = el.sk[k]; if (!b) continue;
          const v = B ? B[k] : k === "extra" ? null : def[k];
          b.style.display = v ? "" : "none";
          if (v) { const [ic, lb] = Array.isArray(v) ? v : ["", v]; b.firstChild.nodeValue = ic; b.querySelector("small").textContent = lb; }
        }
        el.boost.style.display = !B || B.boost ? "" : "none";
        el.pass.style.display = !B || B.pass ? "" : "none";
        if (B && B.pass) el.passLbl.textContent = B.pass;
        el.actBtn.style.display = !B || B.act ? "" : "none";
        document.body.classList.toggle("sk4", !!(B && B.extra));
      });
      set("hideStab", !!s.hideStab, (v) => (el.stabBox.style.display = v ? "none" : ""));
      set("stabLabel", s.stabLabel || "EQUILIBRIO", (v) => { const e = el.stabBox.querySelector(".stab-label"); if (e) e.textContent = v; });
      set("bCd", bCool ? s.boostCd.toFixed(1) + "s" : "", (v) => (el.boost.querySelector(".cd").textContent = v));
      for (const k of ["turbo", "magnet", "chaos", "extra"]) {
        const cd = (s.cd && s.cd[k]) || 0, b = el.sk[k];
        if (!b) continue;
        set("c" + k, cd > 0, (v) => b.classList.toggle("cooling", v));
        set("ct" + k, cd > 0 ? cd.toFixed(1) + "s" : "", (v) => (b.querySelector(".cd").textContent = v));
        const on = k === "turbo" ? s.turboOn : k === "magnet" ? s.magnetOn : s.chaosOn;
        set("a" + k, !!on, (v) => b.classList.toggle("active", v));
      }
      set("act", B && B.act ? B.act : s.action, (v) => (el.act.textContent = v));
      set("count", s.count || 0, (v) => { el.count.textContent = v || ""; el.count.classList.toggle("show", v > 0); if (v) { el.count.classList.remove("tick"); void el.count.offsetWidth; el.count.classList.add("tick"); } });
      set("skip", !!s.skip, (v) => el.skip.classList.toggle("show", v));
      set("charge", Math.round((s.charge || 0) * 20), (v) => { el.actBtn.style.setProperty("--charge", v / 20); el.actBtn.classList.toggle("charging", v > 0); el.actBtn.classList.toggle("full", v >= 19); });
      if (s.teams) { set("tnB", s.teams[0], (v) => (el.tnB.textContent = v)); set("tnR", s.teams[1], (v) => (el.tnR.textContent = v)); }
      if (!B) {
        set("pass", !!s.pass, (v) => (el.pass.style.display = v ? "" : "none"));
        set("passLbl", s.passLabel || "PASAR", (v) => (el.passLbl.textContent = v));
      } else { last.pass = undefined; last.passLbl = undefined; }
      // voleibol
      if (s.info) {
        set("vshow", true, () => (el.vHud.style.display = "flex"));
        set("vtxt", s.info, (t) => { el.vTxt.textContent = t; el.vTxt.style.color = "#ffd166"; });
        set("vdots", 0, () => el.vd.forEach((d) => (d.style.display = "none")));
      } else if (s.volley) {
        set("vdots", 1, () => el.vd.forEach((d) => (d.style.display = "")));
        set("vshow", true, () => (el.vHud.style.display = "flex"));
        const v = s.volley;
        const T = s.teams || ["AZUL", "ROJO"];
        const txt = v.serve ? `SAQUE ${T[v.serveTeam]}` : (v.team === -1 || v.count === 0 ? "BALÓN LIBRE" : `TOQUES ${T[v.team]}: ${v.count}/3`);
        set("vtxt", txt, (t) => { el.vTxt.textContent = t; el.vTxt.style.color = v.serve || v.team === -1 ? "#ffd166" : v.team === 0 ? "#6ec1ff" : "#ff7e7e"; });
        set("vcount", v.serve ? 0 : v.count, (c) => el.vd.forEach((d, i) => d.classList.toggle("used", i < c)));
      } else set("vshow", false, () => (el.vHud.style.display = "none"));
      // estado de la conexión
      if (s.net) {
        const lagging = s.lag > 1500;
        const txt = lagging ? "⚠ RECONECTANDO" : `● ${s.net}`;
        set("net", txt, (t) => { el.net.textContent = t; el.net.className = "net show" + (lagging || s.net === "SERVIDOR" ? " warn" : ""); });
      } else set("net", "", () => (el.net.className = "net"));
    },
  };
}

// Joystick flotante: aparece donde pongas el dedo en la mitad izquierda
export function bindControls(getGame) {
  const zone = $("#stickZone"), stick = $("#stick"), nub = $("#nub");
  let pid = null, cx = 0, cy = 0;
  const homeStyle = () => { stick.style.left = ""; stick.style.top = ""; stick.style.bottom = ""; };
  const move = (e) => {
    const r = stick.getBoundingClientRect(), max = r.width * 0.38;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy), k = d > max ? max / d : 1;
    dx *= k; dy *= k;
    nub.style.transform = `translate(${dx}px,${dy}px)`;
    const g = getGame(); if (g) g.setStick(dx / max, dy / max);
  };
  zone.addEventListener("pointerdown", (e) => {
    if (pid !== null) return;
    pid = e.pointerId;
    zone.setPointerCapture(pid);
    const zr = zone.getBoundingClientRect();
    const w = stick.offsetWidth;
    stick.style.left = (e.clientX - zr.left - w / 2) + "px";
    stick.style.top = (e.clientY - zr.top - w / 2) + "px";
    stick.style.bottom = "auto";
    cx = e.clientX; cy = e.clientY;
    move(e);
  });
  zone.addEventListener("pointermove", (e) => { if (e.pointerId === pid) move(e); });
  const up = (e) => {
    if (e.pointerId !== pid) return;
    pid = null; nub.style.transform = ""; homeStyle();
    const g = getGame(); if (g) g.setStick(0, 0);
  };
  zone.addEventListener("pointerup", up);
  zone.addEventListener("pointercancel", up);

  const btn = (sel, what) => {
    const b = $(sel);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.classList.add("press"); const g = getGame(); if (g) g.press(what); });
    const rel = () => b.classList.remove("press");
    b.addEventListener("pointerup", rel); b.addEventListener("pointercancel", rel); b.addEventListener("pointerleave", rel);
  };
  btn("#btnBoost", "boost"); btn("#btnPass", "pass");
  const bb = $("#btnBoost");
  const boostUp = () => { const g = getGame(); if (g && g.M && g.M.holdBoost && bb.classList.contains("press")) g.press("boost"); };
  bb.addEventListener("pointerup", boostUp, true); bb.addEventListener("pointercancel", boostUp, true); bb.addEventListener("pointerleave", boostUp, true);
  const act = $("#btnAct");
  act.addEventListener("pointerdown", (e) => { e.preventDefault(); act.classList.add("press"); act.setPointerCapture(e.pointerId); const g = getGame(); if (g) g.actionDown(); });
  const actUp = () => { act.classList.remove("press"); const g = getGame(); if (g) g.actionUp(); };
  act.addEventListener("pointerup", actUp); act.addEventListener("pointercancel", actUp);
  btn("#skTurbo", "turbo"); btn("#skMagnet", "magnet"); btn("#skChaos", "chaos"); btn("#skExtra", "extra");
}
