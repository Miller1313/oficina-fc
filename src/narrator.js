// Narrador del partido: voz del teléfono (APK) o del navegador.
import { Capacitor } from "@capacitor/core";
import { TextToSpeech } from "@capacitor-community/text-to-speech";

let enabled = true, busyUntil = 0, voice = null;
const native = Capacitor.isNativePlatform();

function pickVoice() {
  if (native || !window.speechSynthesis) return;
  const vs = speechSynthesis.getVoices();
  voice = vs.find((v) => /es[-_](VE|CO|MX|US|419)/i.test(v.lang)) || vs.find((v) => /^es/i.test(v.lang)) || null;
}
if (!native && window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

export const narrator = {
  get enabled() { return enabled; },
  set enabled(v) { enabled = v; if (!v) this.stop(); },
  say(text, prio = 0) {
    if (!enabled || !text) return;
    const now = performance.now();
    if (now < busyUntil && prio < 2) return;
    const clean = text.replace(/[^\p{L}\p{N}\s¡!¿?.,'-]/gu, "");
    busyUntil = now + Math.min(6000, 600 + clean.length * 65);
    if (native) {
      const go = () => TextToSpeech.speak({ text: clean, lang: "es-ES", rate: 1.12, pitch: 1.05, volume: 1, category: "playback" }).catch(() => {});
      if (prio >= 2) TextToSpeech.stop().catch(() => {}).finally(go); else go();
      return;
    }
    if (!window.speechSynthesis) return;
    if (prio >= 2) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = voice ? voice.lang : "es-ES";
    if (voice) u.voice = voice;
    u.rate = 1.12; u.pitch = 1.05;
    speechSynthesis.speak(u);
  },
  stop() {
    busyUntil = 0;
    if (native) TextToSpeech.stop().catch(() => {});
    else if (window.speechSynthesis) speechSynthesis.cancel();
  },
};
