// Orologio simulato con uno schermo vero (quello dell'editor): esegue l'app completa e se ne leggono i pixel
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { source, iconFile } from "../tools/build.mjs";
const web = f => readFileSync(new URL("../web/" + f, import.meta.url), "utf8");

export function simulate() {
  const files = { "modwatch.icons": iconFile.toString("latin1") }, on = {}, timers = [];
  const w = { now: Date.UTC(2026, 11, 21, 12, 0, 0), ui: null, charging: false, hrm: 0 };
  const Storage = {
    read: (f, o, n) => files[f] === undefined ? undefined : n ? files[f].substr(o, n) : files[f],
    write: (f, d) => (files[f] = d, true), erase: f => { delete files[f]; },
    readJSON: f => files[f] === undefined ? undefined : JSON.parse(files[f]),
    writeJSON: (f, o) => (files[f] = JSON.stringify(o), true), list: re => Object.keys(files).filter(f => re.test(f))
  };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(w.now); } static now() { return w.now; } }
  const ctx = vm.createContext({
    require: () => Storage, print: m => { throw new Error(m); }, BTN: 0, setWatch() {}, Date: FakeDate,
    setTimeout: f => timers.push(f), clearTimeout: i => { if (i) timers[i - 1] = null; }, setInterval: () => 1, clearInterval() {},
    NRF: { on() {}, getSecurityStatus: () => ({ connected: true }) },
    E: { on() {}, showMenu() {}, getBattery: () => 80 },
    Bangle: {
      on: (e, f) => (on[e] ||= []).push(f), setUI: u => w.ui = u, buzz: () => Promise.resolve(), isLocked: () => true, setLocked() {}, setLCDPower() {},
      isCharging: () => w.charging, getHealthStatus: () => ({ steps: 6240 }), setHRMPower: v => w.hrm = v, setGPSPower() {}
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
  var g = new FullScreen();`);
  run(source);
  return {
    w, run, on, files,
    pixels: () => Buffer.from(run("g.buf")).toString("base64"),
    flush() { const t = timers.splice(0, timers.length, ...timers.map(() => null)); t.forEach(f => f && f()); }     // esegue i timer in attesa
  };
}
