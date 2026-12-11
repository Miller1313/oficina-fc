// Ajusta el proyecto Android que genera Capacitor: permisos, pantalla horizontal, ícono y pantalla de inicio
const fs = require("fs");
const path = require("path");
const res = "android/app/src/main/res";

// 1) Permisos y orientación
const mf = "android/app/src/main/AndroidManifest.xml";
let xml = fs.readFileSync(mf, "utf8");
for (const p of ["RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS", "VIBRATE", "INTERNET", "ACCESS_NETWORK_STATE"]) {
  if (!xml.includes(`android.permission.${p}"`)) xml = xml.replace("</manifest>", `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
}
if (!xml.includes("screenOrientation")) xml = xml.replace(/<activity\b/, '<activity\n            android:screenOrientation="sensorLandscape"');
fs.writeFileSync(mf, xml);

// 2) Pantalla completa (sin barra de estado)
const st = path.join(res, "values/styles.xml");
if (fs.existsSync(st)) {
  let s = fs.readFileSync(st, "utf8");
  if (!s.includes("windowFullscreen")) s = s.replace(/(<style name="AppTheme.NoActionBar"[^>]*>)/, `$1\n        <item name="android:windowFullscreen">true</item>`);
  fs.writeFileSync(st, s);
}

// 3) Ícono y pantalla de inicio
const assets = "android-assets";
const dens = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] };
for (const d of Object.keys(dens)) {
  const dir = path.join(res, `mipmap-${d}`);
  if (!fs.existsSync(dir)) continue;
  for (const f of ["ic_launcher.png", "ic_launcher_round.png"]) fs.copyFileSync(path.join(assets, `icon-${d}.png`), path.join(dir, f));
  fs.copyFileSync(path.join(assets, `fg-${d}.png`), path.join(dir, "ic_launcher_foreground.png"));
}
const bg = path.join(res, "values/ic_launcher_background.xml");
fs.writeFileSync(bg, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#122C4A</color>\n</resources>\n`);
for (const dir of fs.readdirSync(res)) {
  const f = path.join(res, dir, "splash.png");
  if (dir.startsWith("drawable") && fs.existsSync(f)) fs.copyFileSync(path.join(assets, "splash.png"), f);
}
// 4) Voz: altavoz encendido y audio sin tener que tocar (para el chat de voz)
const mainDir = "android/app/src/main/java/com/oficinafc/app";
const mainFile = path.join(mainDir, "MainActivity.java");
if (fs.existsSync(mainDir)) {
  fs.writeFileSync(mainFile, `package com.oficinafc.app;

import android.content.Context;
import android.media.AudioManager;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onResume() {
    super.onResume();
    try {
      getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
      AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
      am.setSpeakerphoneOn(true);
    } catch (Exception e) { }
  }
}
`);
}
console.log("Proyecto Android ajustado ✔");
