// Genera src/73-app-icon-data.js: icone delle app a 28x28, 3 bit per pixel più trasparenza.
// Le forme vengono da simple-icons; Chrome le rasterizza. Serve solo quando si aggiunge un'icona:
//   node tools/icons.mjs [anteprima.png]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as si from "simple-icons";
const chrome = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";

// Forme: sq = quadrato arrotondato, logo = logo a tutta grandezza, sub = solo un tracciato del logo.
// [forma, colore, grandezza, spostamento y]. Colori pieni oppure [r,g,b] 0-255, resi col retino.
const ICONS = {
  whatsapp:  [["sub:whatsapp:outer", [0, 205, 0], 28], ["sub:whatsapp:phone", "#fff", 28]],
  telegram:  [["circle", [0, 150, 255], 27], ["hole:telegram", "#fff", 27]],
  messenger: [["circle", "#fff", 18], ["logo:messenger", "#f0f", 27]],
  signal:    [["sq", [0, 60, 255]], ["logo:signal", "#fff", 22]],
  sms:       [["sq", [0, 120, 255]], ["bubble", "#fff"]],
  gmail:     [["envelope", "#fff"], ["logo:gmail", "#f00", 27]],
  mail:      [["sq", [0, 90, 255]], ["letter", "#fff"]],
  instagram: [["sq", "insta"], ["logo:instagram", "#fff", 21]],
  facebook:  [["circle", "#fff", 24], ["logo:facebook", [0, 70, 255], 27]],
  youtube:   [["circle", "#fff", 12], ["logo:youtube", "#f00", 28]],
  spotify:   [["logo:spotify", "#0f0", 27]],
  maps:      [["circle", "#fff", 10, -4], ["logo:googlemaps", "#f00", 27]],
  tiktok:    [["logo:tiktok", "#0ff", 25, 0, -1], ["logo:tiktok", "#f00", 25, 1, 1], ["logo:tiktok", "#fff", 25]],
  x:         [["logo:x", "#fff", 24]],
  discord:   [["sq", [90, 0, 255]], ["logo:discord", "#fff", 22]],
  paypal:    [["sq", [0, 60, 200]], ["logo:paypal", "#fff", 21]],
  netflix:   [["logo:netflix", "#f00", 26]],
  twitch:    [["sq", [150, 0, 255]], ["logo:twitch", "#fff", 20]],
  reddit:    [["circle", "#fff", 24], ["logo:reddit", [255, 70, 0], 27]],
  snapchat:  [["sq", "#ff0"], ["logo:snapchat", "#000", 22]],
  threads:   [["logo:threads", "#fff", 26]],
  phone:     [["sq", [0, 205, 0]], ["sub:whatsapp:phone", "#fff", 36]],
  calendar:  [["cal", "#fff"]]
};
const paths = {};
for (const d of Object.values(ICONS)) for (const [f] of d) {
  const n = f.split(":")[1];
  if (n) paths[n] = si["si" + n[0].toUpperCase() + n.slice(1)].path;
}

function draw(P, ICONS) {                      // eseguita dentro Chrome
  const N = 28, Q = 8, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], out = {};
  const mask = fn => {
    const c = new OffscreenCanvas(N * Q, N * Q), x = c.getContext("2d"), m = [];
    x.scale(Q, Q); fn(x);
    const d = x.getImageData(0, 0, N * Q, N * Q).data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let s = 0;
      for (let v = 0; v < Q; v++) for (let u = 0; u < Q; u++) s += d[((j * Q + v) * N * Q + i * Q + u) * 4 + 3];
      m.push(s / (Q * Q * 255));
    }
    return m;
  };
  const subs = p => p.split(/(?=M)/);
  const shape = ([f, , S = N, dy = 0, dx = 0]) => mask(x => {
    const [kind, name, part] = f.split(":"), c = N / 2;
    x.beginPath();
    if (kind == "sq") { x.roundRect(0, 0, N, N, 6); x.fill(); }
    else if (kind == "circle") { x.arc(c, c + dy, S / 2, 0, 7); x.fill(); }
    else if (kind == "bubble") {
      x.roundRect(5, 6, 18, 13, 4); x.fill(); x.beginPath(); x.moveTo(8, 17); x.lineTo(8, 24); x.lineTo(15, 18); x.fill();
      x.globalCompositeOperation = "destination-out"; for (const i of [9, 13, 17]) x.fillRect(i, 12, 2, 2);
    } else if (kind == "letter") {
      x.roundRect(4, 7, 20, 14, 2); x.fill(); x.globalCompositeOperation = "destination-out";
      x.lineWidth = 1.6; x.beginPath(); x.moveTo(4, 8.5); x.lineTo(14, 16); x.lineTo(24, 8.5); x.stroke();
    } else if (kind == "envelope") x.fillRect(3, 6, 22, 17);
    else if (kind == "cal") { x.roundRect(1, 2, 26, 25, 4); x.fill(); }
    else {
      x.translate(c - S / 2 + dx, c - S / 2 + dy); x.scale(S / 24, S / 24);
      if (kind == "logo") x.fill(new Path2D(P[name]));
      else if (kind == "hole") { x.arc(12, 12, 11.4, 0, 7); x.fill(); x.globalCompositeOperation = "destination-out"; x.fill(new Path2D(P[name])); }
      else if (kind == "sub") {
        // WhatsApp: cornetta e contorno sono tracciati separati, si riconoscono dall'ingombro
        const c2 = new OffscreenCanvas(24, 24).getContext("2d"), whole = new Path2D(P[name]);
        if (part == "phone") { x.save(); x.beginPath(); x.arc(12, 11.8, 7.6, 0, 7); x.clip(); x.fill(whole); x.restore(); }
        else { x.fill(whole); x.beginPath(); x.arc(12, 11.9, 10.6, 0, 7); x.fill(); x.beginPath(); x.moveTo(1, 23); x.lineTo(3, 15); x.lineTo(9, 21); x.fill(); }
      }
    }
  });
  for (const k in ICONS) {
    const px = Array(N * N).fill(-1);
    for (const l of ICONS[k]) shape(l).forEach((a, i) => {
      if (a <= 0.46) return;
      const X = i % N, Y = i / N | 0, t = (B[(Y & 3) * 4 + (X & 3)] + 0.5) / 16 * 255;
      let c = l[1];
      if (c == "insta") { const g = Math.min(1, Math.hypot(X - 6, Y - 28) / 30); c = [255, Math.max(0, 230 - 420 * g), Math.max(0, 480 * g - 190)]; }
      if (typeof c == "string") c = [...c.slice(1)].map(h => h == "f" ? 255 : 0);
      px[i] = c.reduce((v, q) => v << 1 | (q > t ? 1 : 0), 0);
    });
    if (k == "calendar") for (let i = 0; i < N * N; i++) if (px[i] >= 0 && i < N * 9) px[i] = 4;
    out[k] = px;
  }
  const K = Object.keys(out), z = 6, c = document.createElement("canvas"), W = 8;
  c.width = W * 32 * z; c.height = Math.ceil(K.length / W) * 32 * z;
  const x = c.getContext("2d"); x.fillRect(0, 0, c.width, c.height);
  K.forEach((k, n) => out[k].forEach((v, i) => {
    if (v < 0) return;
    x.fillStyle = `rgb(${v & 4 ? 255 : 0},${v & 2 ? 255 : 0},${v & 1 ? 255 : 0})`;
    x.fillRect((n % W * 32 + 2 + i % N) * z, ((n / W | 0) * 32 + 2 + (i / N | 0)) * z, z, z);
  }));
  return { out, png: c.toDataURL() };
}

const dir = mkdtempSync(join(tmpdir(), "mwicons-"));
const p = spawn(chrome, ["--headless=new", "--remote-debugging-port=9335", "--user-data-dir=" + dir, "--no-first-run", "about:blank"], { stdio: "ignore" });
let tabs;
for (let i = 0; i < 80 && !tabs; i++) { await new Promise(r => setTimeout(r, 150)); try { tabs = await (await fetch("http://127.0.0.1:9335/json")).json(); } catch { /* Chrome si sta avviando */ } }
const ws = new WebSocket(tabs.find(t => t.type == "page").webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { returnByValue: true, expression: `(${draw})(${JSON.stringify(paths)},${JSON.stringify(ICONS)})` } }));
const r = await new Promise(r => ws.onmessage = m => r(JSON.parse(m.data).result));
p.kill();
if (r.exceptionDetails) { console.error(r.exceptionDetails.exception.description); process.exit(1); }
const { out, png } = r.result.value;

// Immagine Espruino: larghezza, altezza, bit | 0x80 (trasparenza), colore trasparente, dati.
// Il colore trasparente dev'essere uno non usato dall'icona.
const lines = Object.entries(out).map(([k, px]) => {
  const free = [2, 1, 3, 6, 5, 4, 7, 0].find(c => !px.includes(c));
  if (free === undefined) throw new Error(k + ": usa tutti gli 8 colori, manca quello trasparente");
  let bits = px.map(v => (v < 0 ? free : v).toString(2).padStart(3, "0")).join("");
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "0");
  const b = Buffer.from([28, 28, 3 | 0x80, free, ...bits.match(/.{8}/g).map(x => parseInt(x, 2))]);
  return `  ${k}: "${b.toString("base64")}"`;
});
writeFileSync(new URL("../src/73-app-icon-data.js", import.meta.url), "// Generato da tools/icons.mjs: non modificare\nvar APPIMG = {\n" + lines.join(",\n") + "\n};\n");
if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(png.split(",")[1], "base64"));
console.log(lines.length + " icone generate");
process.exit();
