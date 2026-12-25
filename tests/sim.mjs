// Orologio simulato: schermo vero (quello dell'editor), tempo virtuale, scheduler e riavvii.
//   simulate({ files, now, code })   files: quelli di un orologio precedente, per provare un riavvio
//   s.run(codice)  s.fire(evento, dato)  s.go(ms) fa passare il tempo  s.flush() solo ciò che è già dovuto
//   s.kill() spegne (l'app salva), s.boot() esegue il controllo del Bluetooth all'avvio
process.env.TZ = "Europe/Rome";          // con l'ora legale, come sull'orologio
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { source, iconFile } from "../tools/build.mjs";
const web = f => readFileSync(new URL("../web/" + f, import.meta.url), "utf8");

const bootFile = readFileSync(new URL("../src/modwatch.5.boot.js", import.meta.url), "utf8");

export function simulate({ files: old, now, code = source } = {}) {
  const files = Object.assign({ "modwatch.icons": iconFile.toString("latin1") }, old), on = {};
  let timers = [], tid = 0;
  const later = (f, ms = 0, every) => (timers.push({ id: ++tid, at: w.now + (ms || 0), f, every }), tid);
  const cancel = id => { timers = timers.filter(t => t.id != id); };
  const until = end => {
    for (;;) {
      const t = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!t) return;
      w.now = Math.max(w.now, t.at);
      if (t.every) t.at += t.every; else cancel(t.id);
      typeof t.f == "string" ? run(t.f) : t.f();
    }
  };
  const fire = (e, ...a) => (on[e] || []).forEach(f => f(...a));
  const w = { now: now ? +now : +new Date(2026, 11, 21, 12), ui: null, charging: false, hrm: 0, locked: true, light: false, buzz: 0, online: true, sent: [], lit: 0, batt: 80, bright: null, gps: 0, alert: null, peer: "aa:00:00:00:00:01 public", bonds: {}, kicked: 0, health: [], steps: 6240 };
  // Lo stesso formato binario che scrive il sistema
  const healthRaw = f => {
    const [, y, m] = f.match(/(\d+)-(\d+)/).map(Number), b = Buffer.alloc(8 + 1450 * 31, 255);
    b.write("HEALTH2\0", 0, "latin1");
    for (const h of w.health) if (h.date.getFullYear() == y && h.date.getMonth() + 1 == m) {
      const p = 8 + 10 * (145 * (h.date.getDate() - 1) + h.date.getHours() * 6 + (h.date.getMinutes() / 10 | 0));
      const act = ["UNKNOWN", "NOT_WORN", "WALKING", "EXERCISE", "LIGHT_SLEEP", "DEEP_SLEEP"].indexOf(h.activity);
      b.set([h.steps >> 8, h.steps & 255, h.bpm, h.bpm, h.movement, 80, 40, act << 5, 0, 0], p);
    }
    return b.toString("latin1");
  };
  const Storage = {
    getStats: () => ({ freeBytes: 4000000 - Object.values(files).reduce((n, f) => n + f.length, 0) }),
    read: (f, o, n) => /^health-\d/.test(f) ? healthRaw(f) : files[f] === undefined ? undefined : n ? files[f].substr(o, n) : files[f],
    write: (f, d) => (files[f] = d, true), erase: f => { delete files[f]; },
    readJSON: f => files[f] === undefined ? undefined : JSON.parse(files[f]),
    writeJSON: (f, o) => (files[f] = JSON.stringify(o), true), list: (re, o) => Object.keys(files).filter(f => re.test(f) && (!o || o.sf == /\.csv$/.test(f))),
    open(f, m) {
      let pos = 0;
      if (m == "w") files[f] = "";
      return {
        write: s => { files[f] = (files[f] || "") + s; }, erase: () => { delete files[f]; },
        readLine() { const s = files[f] || ""; if (pos >= s.length) return undefined; const e = s.indexOf("\n", pos) + 1 || s.length, l = s.slice(pos, e); pos = e; return l; }
      };
    }
  };
  // registro salute: w.health = [{ date, steps, bpm, movement, activity }]
  files.health = "si";
  files.sched = "si";
  // Come sched.boot.js 0.36: la prossima sveglia del giorno, con il ritardo calcolato adesso
  const Sched = {
    getAlarms: () => JSON.parse(files["sched.json"] || "[]"), setAlarms: a => { files["sched.json"] = JSON.stringify(a); },
    reload() {
      cancel(Sched.id);
      const d = new FakeDate(), cur = ((d.getHours() * 60 + d.getMinutes()) * 60 + d.getSeconds()) * 1000;
      const a = Sched.getAlarms().filter(a => a.on && a.last != d.getDate() && (w.sched37 || a.t + 60000 > cur) && a.dow >> d.getDay() & 1).sort((a, b) => a.t - b.t)[0];
      Sched.id = a ? later(a.js, Math.max(1000, a.t - cur)) : later(Sched.reload, 86400000 - cur);
    }
  };
  const rec = h => ({ ...h, bpmMin: h.bpm, bpmMax: h.bpm, day: h.date.getDate(), hr: h.date.getHours(), min: h.date.getMinutes() });
  const Health = {
    readDay: (d, cb) => w.health.filter(h => h.date.toDateString() == d.toDateString()).forEach(h => cb(rec(h))),
    readAllRecordsSince: (d, cb) => w.health.filter(h => h.date >= d).forEach(h => cb(rec(h)))
  };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(w.now); } static now() { return w.now; } }
  const ctx = vm.createContext({
    require: n => n == "health" ? Health : n == "sched" ? Sched : Storage, process: { env: { VERSION: "2v29", HWVERSION: 2 }, version: "2v29", memory: () => ({ free: 1 }) },
    atob, btoa, Bluetooth: { println: s => { if (s) w.sent.push(JSON.parse(s)); } }, print: m => { throw new Error(m); }, Serial1: { println: s => { w.gpsCmd = s; } }, BTN: 0, setWatch() {}, load() {}, Date: FakeDate,
    setTimeout: later, clearTimeout: cancel, setInterval: (f, ms) => later(f, ms, ms), clearInterval: cancel,
    NRF: {
      on: (e, f) => (on[e] ||= []).push(f), getSecurityStatus: () => ({ connected: w.online, connected_addr: w.online ? w.peer : undefined, encrypted: !!w.enc, mitm_protected: w.enc == "mitm" }),
      setSecurity: o => { w.security = o; }, setConnectionInterval: v => { if (w.bleBusy) throw new Error('busy'); w.ble = v; },
      resolveAddress: a => w.bonds[a], disconnect() { w.kicked++; w.online = false; }, eraseBonds() { w.bonds = {}; },
      startBonding: () => { w.asked = (w.asked || 0) + 1; return { then(f) { w.bond = f; return { catch() {} }; }, catch() {} }; }
    },
    E: {
      on: (e, f) => (on[e] ||= []).push(f), removeAllListeners: e => { on[e] = []; }, reboot() { w.rebooted = true; },
      showMenu() {}, showAlert: t => ({ then(f) { w.alert = { t, ok: f }; } }), getBattery: () => w.batt, setDST(...a) { w.zone = a; }, setTimeZone(h) { w.zone = h; }
    },
    Bangle: {
      on: (e, f) => (on[e] ||= []).push(f), setUI: u => w.ui = u, buzz: () => { w.buzz++; return Promise.resolve(); }, isLocked: () => w.locked, setLocked: v => { if (!v) w.lit = w.now; if (w.locked != v) { w.locked = v; fire("lock", v); } }, setLCDPower: v => { w.light = !!v; w.lit = w.now; },
      getStepCount: () => w.steps, showLauncher() {}, setLCDTimeout: v => { w.timeout = v; }, setOptions() {}, isGPSOn: () => false, setLCDBrightness: v => w.bright = v,
      isCharging: () => w.charging, getHealthStatus: () => ({ steps: w.steps }), setHRMPower: v => w.hrm = v, setGPSPower: v => w.gps = v
    }
  });
  const run = c => vm.runInContext(c, ctx);
  ctx.global = run("globalThis");
  // Nel firmware ogni oggetto ha già queste funzioni: un campo con lo stesso nome, se manca, non risulta vuoto
  run(`for (const k of ["on", "emit", "removeListener", "removeAllListeners", "clone"])
    Object.defineProperty(Object.prototype, k, { value() {}, writable: true, configurable: true })`);
  run(web("font.js") + web("watch-screen.js").split("// --- Ciò che engine.js")[0] + `
  class FullScreen extends Screen {
    constructor() { super(); this.theme = { fg: "#fff", bg: "#000" }; }
    setTheme(t) { this.theme = t; return this; }
    reset() { super.reset(); this.setBgColor((this.theme || { bg: "#000" }).bg); return this.setColor((this.theme || { fg: "#fff" }).fg); }
    clearRect(a, b, c, d) { const f = this.fg; this.fg = this.bg; super.fillRect(a, b, c, d); this.fg = f; return this; }
    scroll(dx, dy) {
      const o = this.buf.slice(), [a, b, c, d] = this.k || [0, 0, 175, 175];
      for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) this.buf[y * 176 + x] = y - dy >= b && y - dy <= d ? o[(y - dy) * 176 + x] : this.bg;
      return this;
    }
    drawPoly(p) { for (let i = 0; i + 3 < p.length; i += 2) this.drawLine(p[i], p[i + 1], p[i + 2], p[i + 3]); return this; }
    drawRect(a, b, c, d) { return typeof a == "object" ? super.drawRect(a.x, a.y, a.x2, a.y2) : super.drawRect(a, b, c, d); }
    fillRect(a, b, c, d) {
      if (typeof a != "object") return super.fillRect(a, b, c, d);
      const r = a.r || 0;
      for (let y = a.y; y <= a.y2; y++) for (let x = a.x; x <= a.x2; x++) {
        const u = Math.max(a.x + r - x, x - a.x2 + r, 0), v = Math.max(a.y + r - y, y - a.y2 + r, 0);
        if (u * u + v * v <= r * r + 1) this.px(x, y);
      }
      return this;
    }
    wrapString(s, w) {
      const o = []; let l = "";
      for (const t of s.split(" ")) if (l && this.stringWidth(l + " " + t) > w) { o.push(l); l = t; } else l = l ? l + " " + t : t;
      return o.concat(l);
    }
    drawImage(s, x, y) {
      let b = ""; for (const c of s) b += c.charCodeAt(0).toString(2).padStart(8, "0");
      const t = s.charCodeAt(3), f = this.fg;
      for (let i = 0; i < 784; i++) { const v = parseInt(b.substr(32 + i * 3, 3), 2); if (v != t) { this.fg = v; this.px(x + i % 28, y + (i / 28 | 0)); } }
      this.fg = f; return this;
    }
  }
  FullScreen.prototype.flip = function () { return this; };
  var g = new FullScreen();`);
  run(code);
  return {
    w, run, on, files, fire,
    pixels: () => Buffer.from(run("g.buf")).toString("base64"),
    // Come l'orologio vero: dopo 10 secondi senza tocchi né luce riaccesa lo schermo si blocca
    go(ms) {
      const end = w.now + ms;
      while (w.now < end) {
        const to = Math.min(end, w.now + 1000); until(to); w.now = to;
        if (!w.locked && w.now - w.lit >= 10000) ctx.Bangle.setLocked(true);
      }
    },
    flush: () => until(w.now),
    kill: () => { fire("kill"); return files; },
    boot: () => run(bootFile),
    connect(peer) { w.online = true; w.peer = peer; w.enc = 0; fire("connect", peer); },
    // Abbinamento finito: enc "mitm" con il codice, "plain" senza ("just works")
    secure(enc) { w.enc = enc; fire("security", {}); }
  };
}
