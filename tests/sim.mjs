// Orologio simulato con uno schermo vero (quello dell'editor): esegue l'app completa e se ne leggono i pixel
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { source, iconFile } from "../tools/build.mjs";
const web = f => readFileSync(new URL("../web/" + f, import.meta.url), "utf8");

export function simulate() {
  const files = { "modwatch.icons": iconFile.toString("latin1") }, on = {}, timers = [];
  const w = { now: Date.UTC(2026, 11, 21, 12, 0, 0), ui: null, charging: false, hrm: 0, locked: true, light: false, buzz: 0, online: true, sent: [], health: [], steps: 6240 };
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
    read: (f, o, n) => /^health-\d/.test(f) ? healthRaw(f) : files[f] === undefined ? undefined : n ? files[f].substr(o, n) : files[f],
    write: (f, d) => (files[f] = d, true), erase: f => { delete files[f]; },
    readJSON: f => files[f] === undefined ? undefined : JSON.parse(files[f]),
    writeJSON: (f, o) => (files[f] = JSON.stringify(o), true), list: re => Object.keys(files).filter(f => re.test(f)),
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
  const rec = h => ({ ...h, bpmMin: h.bpm, bpmMax: h.bpm, day: h.date.getDate(), hr: h.date.getHours(), min: h.date.getMinutes() });
  const Health = {
    readDay: (d, cb) => w.health.filter(h => h.date.toDateString() == d.toDateString()).forEach(h => cb(rec(h))),
    readAllRecordsSince: (d, cb) => w.health.filter(h => h.date >= d).forEach(h => cb(rec(h)))
  };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(w.now); } static now() { return w.now; } }
  const ctx = vm.createContext({
    require: n => n == "health" ? Health : Storage, process: { env: { VERSION: "2v29", HWVERSION: 2 }, version: "2v29", memory: () => ({ free: 1 }) },
    atob, Bluetooth: { println: s => { if (s) w.sent.push(JSON.parse(s)); } }, print: m => { throw new Error(m); }, BTN: 0, setWatch() {}, load() {}, Date: FakeDate,
    setTimeout: f => timers.push(f), clearTimeout: i => { if (i) timers[i - 1] = null; }, setInterval: () => 1, clearInterval() {},
    NRF: { on: (e, f) => (on[e] ||= []).push(f), getSecurityStatus: () => ({ connected: w.online }) },
    E: { on() {}, showMenu() {}, showAlert: () => ({ then() {} }), getBattery: () => 80 },
    Bangle: {
      on: (e, f) => (on[e] ||= []).push(f), setUI: u => w.ui = u, buzz: () => { w.buzz++; return Promise.resolve(); }, isLocked: () => w.locked, setLocked: v => w.locked = v, setLCDPower: v => w.light = !!v,
      getStepCount: () => w.steps, showLauncher() {}, setLCDTimeout() {}, setOptions() {}, isGPSOn: () => false, setLCDBrightness() {},
      isCharging: () => w.charging, getHealthStatus: () => ({ steps: w.steps }), setHRMPower: v => w.hrm = v, setGPSPower() {}
    }
  });
  const run = c => vm.runInContext(c, ctx);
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
  run(source);
  return {
    w, run, on, files,
    pixels: () => Buffer.from(run("g.buf")).toString("base64"),
    flush() { const t = timers.splice(0, timers.length, ...timers.map(() => null)); t.forEach(f => f && f()); }     // esegue i timer in attesa
  };
}
