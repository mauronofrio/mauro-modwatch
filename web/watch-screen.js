// Uno schermo del Bangle.js 2 simulato (176x176, 8 colori), con gli stessi font dell'orologio.
// Offre le funzioni grafiche usate da engine.js, così l'anteprima esegue lo stesso codice dell'orologio.

class Screen {
  constructor() { this.W = 176; this.H = 176; this.buf = new Uint8Array(176 * 176); this.reset(); }
  static bits(c) {                          // "#rgb" -> 3 bit
    return c.slice(1).split("").reduce((a, h) => a << 1 | (parseInt(h, 16) >= 8 ? 1 : 0), 0);
  }
  reset() { this.fg = 7; this.bg = 0; this.font = "6x8"; this.size = 1; this.ax = -1; this.ay = -1; this.k = null; return this; }
  setColor(c) { this.fg = Screen.bits(c); return this; }
  setBgColor(c) { this.bg = Screen.bits(c); return this; }
  clear() { this.buf.fill(this.bg); return this; }
  setClipRect(x1, y1, x2, y2) { this.k = [x1, y1, x2, y2]; return this; }
  px(x, y) {
    const k = this.k;
    if (x >= 0 && y >= 0 && x < 176 && y < 176 && (!k || x >= k[0] && y >= k[1] && x <= k[2] && y <= k[3])) this.buf[y * 176 + x] = this.fg;
  }

  fillRect(a, b, c, d) {
    let [x1, y1, x2, y2] = [a, b, c, d].map(Math.round);
    if (x2 < x1) [x1, x2] = [x2, x1];
    if (y2 < y1) [y1, y2] = [y2, y1];
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) this.px(x, y);
    return this;
  }
  drawRect(x1, y1, x2, y2) {
    return this.drawLine(x1, y1, x2, y1).drawLine(x2, y1, x2, y2).drawLine(x2, y2, x1, y2).drawLine(x1, y2, x1, y1);
  }
  drawLine(a, b, c, d) {
    let [x, y, x2, y2] = [a, b, c, d].map(Math.round);
    const dx = Math.abs(x2 - x), dy = -Math.abs(y2 - y), sx = x < x2 ? 1 : -1, sy = y < y2 ? 1 : -1;
    for (let e = dx + dy; ;) {
      this.px(x, y);
      if (x == x2 && y == y2) return this;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x += sx; }
      if (e2 <= dx) { e += dx; y += sy; }
    }
  }
  fillEllipse(x1, y1, x2, y2) {
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = (x2 - x1) / 2 + 0.5, ry = (y2 - y1) / 2 + 0.5;
    for (let y = Math.floor(y1); y <= y2; y++) for (let x = Math.floor(x1); x <= x2; x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.px(x, y);
    return this;
  }
  fillCircle(cx, cy, r) { cx = Math.round(cx); cy = Math.round(cy); return this.fillEllipse(cx - r, cy - r, cx + r, cy + r); }
  drawCircle(cx, cy, r) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    for (let x = 0, y = r, d = 1 - r; x <= y; x++) {
      for (const [a, b] of [[x, y], [y, x]]) for (const s of [1, -1]) for (const t of [1, -1]) this.px(cx + s * a, cy + t * b);
      if (d < 0) d += 2 * x + 3; else { d += 2 * (x - y) + 5; y--; }
    }
    return this;
  }
  fillPoly(p) {
    const n = p.length / 2;
    let top = 176, bot = 0;
    for (let i = 0; i < n; i++) { top = Math.min(top, p[2 * i + 1]); bot = Math.max(bot, p[2 * i + 1]); }
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(175, Math.ceil(bot)); y++) {
      const c = y + 0.5, xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const y1 = p[2 * i + 1], y2 = p[2 * j + 1];
        if (y1 <= c != y2 <= c) xs.push([p[2 * i] + (c - y1) / (y2 - y1) * (p[2 * j] - p[2 * i]), y1 < y2 ? 1 : -1]);
      }
      xs.sort((a, b) => a[0] - b[0]);
      for (let i = 0, w = 0; i + 1 < xs.length; i++) {        // regola "non zero": i tratti sovrapposti restano pieni
        w += xs[i][1];
        if (w) for (let x = Math.ceil(xs[i][0] - 0.5); x < xs[i + 1][0] - 0.5; x++) this.px(x, y);
      }
    }
    return this;
  }

  setFont(f, s) { this.font = f; this.size = s || 1; return this; }
  setFontMW(h) { return this.setFont("Vector", h); }    // sull'orologio: il font scelto dal telefono
  setFontAlign(x, y) { this.ax = x; this.ay = y; return this; }
  charWidth(c) {
    if (this.font != "Vector") return 6 * this.size;
    return Math.round((WFONT.v[c] || WFONT.v["?"])[0] * this.size / 100);
  }
  stringWidth(s) { return [...String(s)].reduce((w, c) => w + this.charWidth(c), 0); }
  drawString(s, x, y) {
    s = String(s);
    const w = this.stringWidth(s), h = this.font == "Vector" ? this.size : 8 * this.size;
    x = Math.round(x) - (this.ax == 0 ? w >> 1 : this.ax > 0 ? w : 0);
    y = Math.round(y) - (this.ay == 0 ? h >> 1 : this.ay > 0 ? h : 0);
    for (const c of s) {
      if (this.font == "Vector") {
        const k = this.size / 256;              // unità del font: 1/256 dell'altezza
        for (const p of (WFONT.v[c] || WFONT.v["?"])[1]) this.fillPoly(p.map((v, i) => v * k + (i & 1 ? y : x)));
      } else {
        (WFONT.b[c] || []).forEach((row, j) => { for (let i = 0; i < 8; i++) if (row >> 7 - i & 1) this.px(x + i, y + j); });
      }
      x += this.charWidth(c);
    }
    return this;
  }

  paint(canvas) {
    const ctx = canvas.getContext("2d"), im = ctx.createImageData(176, 176);
    this.buf.forEach((v, i) => im.data.set([v & 4 ? 255 : 0, v & 2 ? 255 : 0, v & 1 ? 255 : 0, 255], i * 4));
    ctx.putImageData(im, 0, 0);
  }
}

// --- Ciò che engine.js si aspetta di trovare: qui con dati d'esempio ---
var g = new Screen(), FG = "#fff", BG = "#000";
var cfg = { h12: false };
var GIORNI = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
var MESI = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];
var previewAccent = "#0ff";
var E = { getBattery: () => 72 }, Bangle = { isCharging: () => false };
var SAMPLE = { steps: "6.240", kcal: "250", dist: "4.68", goal: "78%", bpm: "68", batt: "72%",
               timer: "5'", last: "5,20 km", temp: "17°", notif: "2", alarm: "07:00" };
function pad(n) { return ("0" + n).slice(-2); }
function accent() { return previewAccent; }
function btState() { return 2; }
function activeStates() { return ["moon", "timer", "bell"]; }
function modOn() { return true; }
function val(k) { return SAMPLE[k] || ""; }
function pct(k) { return { steps: 0.78, goal: 0.78, kcal: 0.62, dist: 0.9 }[k] || 0; }
