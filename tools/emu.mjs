// Orologio virtuale: il firmware vero del Bangle.js 2 (l'emulatore dell'IDE Espruino) che gira sul PC.
// Serve a provare le modifiche senza staccare l'orologio dal telefono.
//
//   node tools/emu.mjs serve [--pulito]   avvia l'orologio virtuale, pagina su http://localhost:8090
//                                         --pulito: riparte da zero invece che dallo stato salvato
//   node tools/emu.mjs push               compila e installa ModWatch sull'orologio virtuale, poi lo avvia
//   node tools/emu.mjs eval "espressione" esegue codice sull'orologio virtuale e stampa il risultato
//   node tools/emu.mjs shot file.png      cattura lo schermo
//   node tools/emu.mjs tap X Y | swipe sinistra|destra|su|giu | btn [ms]
//   node tools/emu.mjs gb '{"t":"notify",...}'   finge un messaggio dal telefono (Gadgetbridge)
//   node tools/emu.mjs log                messaggi ed errori della console
//
// Al primo avvio scarica l'emulatore (Apache 2.0, github.com/espruino/EspruinoWebIDE) in tools/emu/,
// alla versione fissata qui sotto e verificata con SHA-256. Parte da una copia dell'ultimo backup
// dell'orologio vero (backup/), se c'è, altrimenti dalle app di fabbrica.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { deflateSync, crc32 } from "node:zlib";
import http from "node:http";

const ROOT = new URL("..", import.meta.url);
const DIR = new URL("emu/", import.meta.url);
const SAVE = new URL("build/emu-flash.bin", ROOT);
const PORT = 8090, W = 176, BTN1 = 17, IODEV = 21;
const COMMIT = "dddce0d9a3aad74e3f959511d51bd6dc6d8461fc";
const VENDOR = {
  "emulator_banglejs2.js": "4979a9e8b07854a105db23f8a6a52b03576fadae04b58ea8329d373e9db79637",
  "emu_banglejs2.js": "04dd3be7d84fc0d764d430779ff61420112e6b5783fd252baf16688cb8e2c46b",
  "common.js": "336dd004306192a883a75f1c6b9a7a5ad7a4177e763dec7c32311ca3f93aadbf"
};
const APP = ["modwatch.app.js", "modwatch.5.boot.js", "modwatch.icons", "modwatch.info"];
// Solo sull'orologio virtuale, prima di tutti gli altri file di avvio: l'emulatore non ha il Bluetooth
// e segna la batteria a 0 (farebbe scattare l'avviso di batteria scarica)
const SHIM = `if(!NRF.setSecurity){NRF.setSecurity=function(){};NRF.startBonding=function(){};NRF.resolveAddress=function(){};}
E.getBattery=function(){return 80;};`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha = b => createHash("sha256").update(b).digest("hex");

async function vendor() {
  mkdirSync(DIR, { recursive: true });
  for (const [f, want] of Object.entries(VENDOR)) {
    const p = new URL(f, DIR);
    if (existsSync(p) && sha(readFileSync(p)) == want) continue;
    console.log("Scarico l'emulatore:", f);
    const r = await fetch(`https://raw.githubusercontent.com/espruino/EspruinoWebIDE/${COMMIT}/emu/${f}`);
    const b = Buffer.from(await r.arrayBuffer());
    if (!r.ok || sha(b) != want) throw new Error(`${f}: download non riuscito o file diverso da quello atteso`);
    writeFileSync(p, b);
  }
}

// ---------------------------------------------------------------
//  L'orologio virtuale
// ---------------------------------------------------------------
export class Emu {
  static async start({ flash } = {}) {
    await vendor();
    const dir = fileURLToPath(DIR);
    const src = Object.keys(VENDOR).map(f => readFileSync(new URL(f, DIR), "utf8")).join("\n;\n");
    const emu = new Emu();
    // L'emulatore è scritto per il browser: lo si chiude in una funzione e se ne prendono i comandi
    emu.e = new Function("require", "__dirname", "onConsoleOutput", "__rx", src + `
      ;jsUpdateGfx = function () {};
      jsRXCallback = __rx;
      return { M: () => Module, init: jsInit, idle: jsIdle, stop: jsStopIdle, gfx: jsGetGfxContents,
               touch: jsSendTouchEvent, pin: jsTransmitPinEvent, setPin: hwSetPinValue, flash: flashMemory };`)
      (createRequire(import.meta.url), dir, l => emu.line(l), c => emu.rx.push(c));
    const M = emu.e.M();
    if (!M.calledRun) await new Promise(r => { M.onRuntimeInitialized = r; });
    if (flash) emu.e.flash.set(flash);
    emu.e.setPin(BTN1, 1);                 // tasto rilasciato (il segnale è invertito)
    emu.e.init();
    emu.e.idle();
    await sleep(300);
    return emu;
  }
  constructor() { this.rx = []; this.log = []; this.n = 0; }
  line(l) { this.log.push(l); this.n++; if (this.log.length > 500) this.log.shift(); }
  stop() { this.e.stop(); }

  // Testo verso la console, a blocchi: un carattere alla volta sarebbe lentissimo
  tx(s) {
    const M = this.e.M();
    for (let i = 0; i < s.length; i++) {
      M.ccall("jshPushIOCharEvent", "number", ["number", "number"], [IODEV, s.charCodeAt(i) & 255]);
      if (i % 64 == 63) this.e.idle();
    }
    this.e.idle();
  }
  async eval(expr, timeout = 10000) {
    const show = "print('<'+'<<'+__r.length+':'+__r+'>'+'>>')";
    this.rx = [];
    this.tx("\x10(()=>{let r;try{r=JSON.stringify({v:(" + expr + ")})}catch(e){r=JSON.stringify({e:e.toString()})}global.__r=r})();" + show + "\n");
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const s = Buffer.from(this.rx).toString("latin1"), m = s.match(/<<<(\d+):([\s\S]*?)>>>/);
      if (m && m[2].length == +m[1]) {
        const r = JSON.parse(m[2]);
        if ("e" in r) throw new Error("Errore sull'orologio virtuale: " + r.e);
        return r.v;
      }
      await sleep(10);
    }
    throw new Error("Nessuna risposta a: " + expr.slice(0, 80));
  }
  // Scrive un file e lo verifica. Restituisce false se era già identico: riscriverlo consumerebbe flash
  async writeFile(name, data) {
    const q = JSON.stringify(name), crc = () => this.eval(`(d=>d===undefined?-1:E.CRC32(d))(require("Storage").read(${q}))`);
    if (((await crc()) >>> 0) == crc32(data)) return false;
    for (let off = 0; off < data.length || off == 0; off += 768) {
      const txt = [...data.subarray(off, off + 768).toString("latin1")]
        .map(c => c >= " " && c < "\x7f" && c != '"' && c != "\\" ? c : "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
      this.tx(`\x10require("Storage").write(${q},"${txt}",${off}${off ? "" : "," + data.length})\n`);
      if (!data.length) break;
    }
    if (((await crc()) >>> 0) != crc32(data)) throw new Error(name + ": scrittura non riuscita");
    return true;
  }

  // Schermo: un valore da 0 a 7 per pixel (bit 0 rosso, 1 verde, 2 blu)
  screen() {
    const rgba = new Uint8Array(W * W * 4), out = new Uint8Array(W * W);
    this.e.gfx(rgba);
    for (let i = 0; i < W * W; i++) out[i] = (rgba[i * 4] ? 1 : 0) | (rgba[i * 4 + 1] ? 2 : 0) | (rgba[i * 4 + 2] ? 4 : 0);
    return out;
  }
  png(k = 2) {
    const px = this.screen(), rows = [];
    for (let y = 0; y < W * k; y++) {
      const row = Buffer.alloc(1 + W * k * 3);
      for (let x = 0; x < W * k; x++) {
        const v = px[(y / k | 0) * W + (x / k | 0)];
        row[1 + x * 3] = v & 1 ? 255 : 0; row[2 + x * 3] = v & 2 ? 255 : 0; row[3 + x * 3] = v & 4 ? 255 : 0;
      }
      rows.push(row);
    }
    const ch = (t, b) => { const h = Buffer.alloc(4), c = Buffer.alloc(4), tb = Buffer.concat([Buffer.from(t), b]); h.writeUInt32BE(b.length); c.writeUInt32BE(crc32(tb)); return Buffer.concat([h, tb, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W * k, 0); ihdr.writeUInt32BE(W * k, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch("IHDR", ihdr), ch("IDAT", deflateSync(Buffer.concat(rows))), ch("IEND", Buffer.alloc(0))]);
  }

  // Tocchi e tasto, come li manda la pagina dell'IDE. gesture: 5 tocco, 3/4 swipe sinistra/destra, 2/1 su/giù
  touch(x, y, pts, g = 0) { this.e.touch(x, y, pts, g); }
  async tap(x, y) { this.touch(x, y, 1); await sleep(40); this.touch(x, y, 0); this.touch(x, y, 0, 5); await sleep(150); }
  async swipe(dir) {
    const [dx, dy, g] = { sinistra: [-1, 0, 3], destra: [1, 0, 4], su: [0, -1, 2], giu: [0, 1, 1] }[dir];
    let x = 88 - dx * 50, y = 88 - dy * 50;
    for (let i = 0; i <= 10; i++) { this.touch(x + dx * i * 10, y + dy * i * 10, 1); await sleep(15); }
    this.touch(x + dx * 100, y + dy * 100, 0); this.touch(x + dx * 100, y + dy * 100, 0, g);
    await sleep(200);
  }
  button(down) { this.e.setPin(BTN1, down ? 0 : 1); this.e.pin(BTN1); }
  async btn(ms = 100) { this.button(1); await sleep(ms); this.button(0); await sleep(200); }

  // Installa ModWatch (build/) e lo avvia. Restituisce gli errori comparsi all'avvio
  // files: { nome: Buffer } già compilati (i test); senza, quelli in build/
  async push(files) {
    files ||= Object.fromEntries(APP.map(f => [f, readFileSync(new URL("build/" + f, ROOT))]));
    const n0 = this.n;
    this.tx("\x10reset()\n");
    await sleep(800);
    await this.eval(`(setTime(${Date.now() / 1000}),E.setTimeZone(${-new Date().getTimezoneOffset() / 60}),1)`);
    let changed = false;
    for (const f in files) changed = await this.writeFile(f, files[f]) || changed;
    changed = await this.writeFile("emu.0.boot.js", Buffer.from(SHIM)) || changed;
    if (changed) {
      // Timer e gestori di chiusura del vecchio .boot0 (es. la batteria) punterebbero a codice riscritto: via prima
      this.tx("\x10E.removeAllListeners('kill');clearInterval();clearTimeout();eval(require('Storage').read('bootupdate.js'))\n");
      await sleep(800);
      await this.eval("1", 30000);
    }
    // Durante l'installazione il vecchio .boot0 dà un falso errore di sintassi (succede anche sull'orologio
    // vero): .boot0 è appena stato rigenerato, quindi quelle righe si tolgono
    this.log.splice(Math.max(0, this.log.length - (this.n - n0)));
    return this.run("load('modwatch.app.js')");
  }
  // Esegue un comando e restituisce gli errori (Uncaught...) comparsi nei ms successivi
  async run(cmd, ms = 2500) {
    const n = this.n;
    this.tx("\x10" + cmd + "\n");
    await sleep(ms);
    return this.log.slice(Math.max(0, this.log.length - (this.n - n))).filter(l => /Uncaught|Error|ERROR/.test(l));
  }
  // App di fabbrica del firmware (per i test: sempre uguali, non dipendono dal backup)
  async factory() { this.tx("\x10Bangle.factoryReset()\n"); await sleep(1500); await this.eval("1"); }
  // Copia dell'orologio vero: tutti i file dell'ultimo backup
  async fromBackup() {
    const dirs = existsSync(new URL("backup/", ROOT)) ? readdirSync(new URL("backup/", ROOT)).filter(d => existsSync(new URL(`backup/${d}/index.json`, ROOT))).sort() : [];
    if (!dirs.length) { await this.factory(); return "app di fabbrica"; }
    const d = dirs.at(-1), index = JSON.parse(readFileSync(new URL(`backup/${d}/index.json`, ROOT), "utf8"));
    this.tx("\x10require('Storage').eraseAll()\n");
    await sleep(500);
    for (const [fn, name] of Object.entries(index)) {
      if (/^health-.*\.raw$/.test(name)) continue;          // dati di salute: non servono e sono grandi
      await this.writeFile(name, readFileSync(new URL(`backup/${d}/${fn}`, ROOT)));
    }
    return "backup " + d;
  }
  saveFlash() { mkdirSync(new URL("build/", ROOT), { recursive: true }); writeFileSync(SAVE, this.e.flash); }
}

// ---------------------------------------------------------------
//  Server: la pagina per usarlo a mano e i comandi per usarlo da qui
// ---------------------------------------------------------------
async function serve(clean) {
  let emu, busy = Promise.resolve();
  const lock = f => (busy = busy.then(f, f));
  async function fresh() {
    emu?.stop();
    emu = await Emu.start();
    const from = await emu.fromBackup();
    emu.log.length = 0;
    const { build } = await import("./build.mjs?" + Date.now());
    await build();
    const err = await emu.push();
    emu.saveFlash();
    console.log(`Orologio virtuale pronto (${from} + ModWatch)` + (err.length ? "\nErrori: " + err.join("\n") : ""));
  }
  if (!clean && existsSync(SAVE)) {
    emu = await Emu.start({ flash: readFileSync(SAVE) });
    await emu.eval(`(setTime(${Date.now() / 1000}),1)`);
    const err = await emu.run("load('modwatch.app.js')");
    console.log("Orologio virtuale ripreso dallo stato salvato" + (err.length ? "\nErrori: " + err.join("\n") : ""));
  } else await fresh();
  const save = () => { try { emu.saveFlash(); } catch {} process.exit(0); };
  process.on("SIGINT", save); process.on("SIGTERM", save);

  const page = readFileSync(new URL("emu-page.html", import.meta.url));
  const body = req => new Promise(r => { let b = ""; req.on("data", c => b += c); req.on("end", () => r(b)); });
  http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x"), send = (code, data, type = "application/json") => { res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" }); res.end(typeof data == "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data)); };
    try {
      switch (u.pathname) {
        case "/": return send(200, page, "text/html; charset=utf-8");
        case "/screen": {                // attende fino a 3 s che lo schermo cambi
          const was = u.searchParams.get("h");
          for (let i = 0; i < 60; i++) {
            const px = emu.screen(), h = sha(px).slice(0, 16);
            if (h != was) { res.writeHead(200, { "Content-Type": "application/octet-stream", "X-Hash": h, "Cache-Control": "no-store" }); return res.end(Buffer.from(px)); }
            await sleep(50);
          }
          return send(204, "");
        }
        case "/touch": { const { x, y, pts, g } = JSON.parse(await body(req)); emu.touch(x, y, pts, g); return send(200, {}); }
        case "/button": { emu.button(JSON.parse(await body(req)).down); return send(200, {}); }
        case "/tap": { const { x, y } = JSON.parse(await body(req)); await emu.tap(x, y); return send(200, {}); }
        case "/swipe": { await emu.swipe(await body(req)); return send(200, {}); }
        case "/btn": { await emu.btn(+(await body(req)) || 100); return send(200, {}); }
        case "/eval": { const e = await body(req); return send(200, await lock(() => emu.eval(e).then(v => ({ v }), x => ({ e: x.message })))); }
        case "/gb": { const g = await body(req); return send(200, { err: await lock(() => emu.run(`GB(${g})`, 800)) }); }
        case "/push": return send(200, await lock(async () => {
          const { build } = await import("./build.mjs?" + Date.now());
          await build();
          const err = await emu.push(); emu.saveFlash(); return { err };
        }));
        case "/reset": await lock(fresh); return send(200, {});
        case "/shot.png": return send(200, emu.png(+(u.searchParams.get("k") || 2)), "image/png");
        case "/log": { const from = +(u.searchParams.get("from") || 0); return send(200, { n: emu.n, lines: emu.log.slice(Math.max(0, emu.log.length - (emu.n - from))) }); }
      }
      send(404, { e: "?" });
    } catch (x) { send(500, { e: x.message }); }
  }).listen(PORT, "127.0.0.1", () => console.log(`Apri http://localhost:${PORT}`));
}

// ---------------------------------------------------------------
//  Comandi
// ---------------------------------------------------------------
async function call(path, data) {
  let r;
  try { r = await fetch(`http://127.0.0.1:${PORT}${path}`, { method: data === undefined ? "GET" : "POST", body: data }); }
  catch { console.error("L'orologio virtuale non è acceso: avvialo con  npm run emu"); process.exit(1); }
  return r;
}
if (process.argv[1] && fileURLToPath(import.meta.url) == process.argv[1]) {
  const [cmd, ...a] = process.argv.slice(2);
  const json = async r => { const j = await r.json(); if (j.e) { console.error(j.e); process.exit(1); } return j; };
  switch (cmd) {
    case "serve": await serve(a.includes("--pulito")); break;
    case "push": { const j = await json(await call("/push", "")); if (j.err.length) { console.error("ERRORI all'avvio:\n" + j.err.join("\n")); process.exit(1); } console.log("Installato e avviato"); break; }
    case "eval": console.log(JSON.stringify((await json(await call("/eval", a.join(" ")))).v, null, 1)); break;
    case "gb": { const j = await json(await call("/gb", a.join(" "))); if (j.err.length) { console.error(j.err.join("\n")); process.exit(1); } break; }
    case "shot": writeFileSync(a[0] || "schermo.png", Buffer.from(await (await call("/shot.png")).arrayBuffer())); console.log("Salvato", a[0] || "schermo.png"); break;
    case "tap": await call("/tap", JSON.stringify({ x: +a[0], y: +a[1] })); break;
    case "swipe": await call("/swipe", a[0]); break;
    case "btn": await call("/btn", a[0] || "100"); break;
    case "reset": await call("/reset", ""); console.log("Ripartito da capo"); break;
    case "log": console.log((await (await call("/log")).json()).lines.join("\n")); break;
    default: console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 16).join("\n"));
  }
}
