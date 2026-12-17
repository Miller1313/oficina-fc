// Sintetizador de efectos con Web Audio (no necesita archivos de sonido)
class SoundFX {
  constructor() { this.ctx = null; this.master = null; this.enabled = true; this.noiseBuf = null; }
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }
  tone(type, f0, f1, dur, vol, ramp = "exp", delay = 0) {
    const c = this.ctx, now = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, now);
    if (ramp === "exp") o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), now + dur);
    else o.frequency.linearRampToValueAtTime(f1, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.01);
    o.connect(g); g.connect(this.master);
    o.start(now); o.stop(now + dur + 0.02);
  }
  noise(dur, vol, freq = 1200, q = 0.7, delay = 0, attack = 0.01) {
    const c = this.ctx, now = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(now); s.stop(now + dur + 0.05);
  }
  play(type) {
    if (!this.ctx || !this.enabled) return;
    switch (type) {
      case "kick": this.tone("triangle", 160, 48, 0.14, 0.35); this.noise(0.06, 0.15, 900); break;
      case "punch": this.tone("sine", 140, 45, 0.16, 0.45); this.noise(0.09, 0.35, 900, 0.8); break;
      case "block": this.tone("triangle", 260, 120, 0.09, 0.25); this.noise(0.05, 0.12, 2200); break;
      case "swoosh": this.noise(0.18, 0.14, 1600, 0.6, 0, 0.06); break;
      case "bell": for (let i = 0; i < 3; i++) { this.tone("sine", 1180, 1150, 0.6, 0.22, "exp", i * 0.22); this.tone("sine", 2420, 2380, 0.4, 0.08, "exp", i * 0.22); } break;
      case "pop": this.tone("square", 620, 1240, 0.06, 0.14); this.noise(0.05, 0.15, 3000); break;
      case "putt": this.tone("triangle", 520, 380, 0.06, 0.22); break;
      case "cup": this.tone("sine", 660, 990, 0.12, 0.2, "lin"); this.tone("sine", 990, 1320, 0.18, 0.16, "lin", 0.12); break;
      case "bat": this.tone("triangle", 900, 300, 0.09, 0.35); this.noise(0.08, 0.3, 2600, 1.4); break;
      case "pillow": this.noise(0.22, 0.28, 500, 0.5, 0, 0.02); this.tone("sine", 160, 90, 0.12, 0.15); break;
      case "volley": this.tone("sine", 250, 110, 0.11, 0.32); this.noise(0.05, 0.12, 1800); break;
      case "slap": this.tone("sawtooth", 320, 75, 0.11, 0.25); this.noise(0.07, 0.25, 2500, 1.2); break;
      case "bounce": this.tone("sine", 190, 95, 0.08, 0.18); break;
      case "rim": this.tone("triangle", 270, 140, 0.09, 0.28); this.tone("sine", 900, 700, 0.18, 0.06); break;
      case "bump": this.tone("sine", 125, 52, 0.1, 0.25); this.noise(0.08, 0.1, 400); break;
      case "crash": this.tone("square", 125, 32, 0.32, 0.3); this.noise(0.35, 0.3, 700, 0.5); break;
      case "cartRoll": this.tone("triangle", 95, 135, 0.12, 0.18, "lin"); this.tone("triangle", 135, 85, 0.12, 0.15, "lin", 0.12); break;
      case "turbo": this.tone("sawtooth", 180, 520, 0.35, 0.18); break;
      case "magnet": this.tone("sine", 440, 660, 0.25, 0.2, "lin"); this.tone("sine", 660, 880, 0.2, 0.1, "lin", 0.12); break;
      case "chaos": this.tone("sawtooth", 220, 28, 0.55, 0.4); this.noise(0.5, 0.3, 300, 0.4); break;
      case "fault": this.tone("sawtooth", 150, 95, 0.28, 0.28, "lin"); break;
      case "whistle": this.tone("sine", 2350, 2250, 0.18, 0.18, "lin"); this.tone("sine", 2350, 2300, 0.35, 0.18, "lin", 0.22); break;
      case "click": this.tone("sine", 880, 660, 0.05, 0.12); break;
      case "chat": this.tone("sine", 990, 1320, 0.08, 0.1, "lin"); this.tone("sine", 1320, 1320, 0.08, 0.08, "lin", 0.09); break;
      case "goal":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone("triangle", f, f, 0.35, 0.22, "lin", i * 0.09));
        this.noise(1.6, 0.22, 1100, 0.3, 0.05, 0.25);
        break;
      case "end":
        [783.99, 659.25, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone("triangle", f, f, 0.3, 0.2, "lin", i * 0.13));
        break;
    }
  }
}
export const sfx = new SoundFX();
export function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch {} }
