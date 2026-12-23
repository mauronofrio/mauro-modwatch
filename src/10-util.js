// ---------------------------------------------------------------
//  UTILITÀ
// ---------------------------------------------------------------
function pad(n) { return ("0" + n).substr(-2); }
function save() {
  var d = defaults(), o = {};
  for (var k in cfg) if (cfg[k] !== undefined && (typeof d[k] == "object" || cfg[k] !== d[k])) o[k] = cfg[k];
  require("Storage").writeJSON(FILE, o);
}
function dayKey(d) { return "d" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
function accent() { return ACC[cfg.accent][1]; }
// Orario breve per liste e notifiche, nel formato scelto
function clk(d) {
  var h = d.getHours(), m = ":" + pad(d.getMinutes());
  return cfg.h12 ? (h % 12 || 12) + m + (h < 12 ? "am" : "pm") : pad(h) + m;
}
// Scorrimento veloce: sposta i pixel già disegnati di dy e ridisegna solo la striscia scoperta.
// Vale per la zona sotto "top"; la colonna 171-175 è della barra. paint(y0, y1) disegna quella striscia.
function scrollArea(top, dy, paint) {
  var y0 = top, y1 = 175;
  if (!dy) return;
  if (Math.abs(dy) < 176 - top) {
    // A tutta larghezza: 4 ms. Escludendo la colonna della barra, che si ridisegna comunque: 49 ms
    g.reset().setClipRect(0, top, 175, 175).scroll(0, dy);
    if (dy < 0) y0 = 176 + dy; else y1 = top + dy - 1;
  }
  g.reset().setClipRect(0, y0, 170, y1).clearRect(0, y0, 170, y1);
  paint(y0, y1);
  g.setClipRect(0, 0, 175, 175);
}
// Barra di scorrimento a destra
function scrollBar(top, off, maxOff) {
  if (maxOff <= 0) return;
  var view = 176 - top, bh = Math.max(12, Math.round(view * view / (view + maxOff))), by = top + Math.round((view - bh) * off / maxOff);
  g.setColor(g.theme.bg).fillRect(171, top, 175, 175).setColor(accent()).fillRect(172, by, 174, by + bh - 1);
}
// Emoji: il telefono le manda come "\x01" + 8 cifre esadecimali e salva a parte l'immagine (mwe.<cifre>).
// Qui il segnaposto diventa l'immagine ("\0" + immagine: drawString, stringWidth e wrapString la sanno disegnare).
// Un segnaposto troncato o senza immagine sparisce.
function emo(s) {
  s = String(s);
  var i = s.indexOf("\x01"), o = "", j = 0, k, im, n = 0;
  if (i < 0) return s;
  while (i >= 0) {
    o += s.substring(j, i);
    k = s.substr(i + 1, 8);
    im = k.length == 8 && n++ < 30 && require("Storage").read("mwe." + k);      // al massimo 30 immagini: la RAM
    if (im) o += "\0" + im;
    j = i + 9;
    i = s.indexOf("\x01", j);
  }
  return o + s.substring(j);
}
// Le immagini delle emoji si accumulano: oltre 150 si tengono solo quelle dei messaggi salvati
// (il telefono rimanda comunque l'immagine con ogni messaggio che la contiene)
function emoClean() {
  var S = require("Storage"), f = S.list(/^mwe\./), keep;
  if (f.length < 150) return;
  keep = JSON.stringify(readMsgs());
  f.forEach(function (n) { if (keep.indexOf(n.substr(4)) < 0) S.erase(n); });
}
// Accorcia un testo con ".." perché stia in w pixel, col font già impostato. Con le emoji, a pezzi interi
function fit(t, w) {
  t = String(t);
  if (t.indexOf("\0") < 0) t = emo(t);
  var tw = g.stringWidth(t), n, u = [], i = 0, l, b;
  if (tw <= w) return t;
  w -= g.stringWidth("..");
  if (t.indexOf("\0") >= 0) {
    while (i < t.length) {
      l = 1;
      if (t[i] == "\0") {                                // immagine: intestazione, tavolozza, punti
        b = t.charCodeAt(i + 3) & 31;                       // le immagini dell'app: al massimo 8 bit per punto
        l = b > 8 ? t.length - i : 4 + (t.charCodeAt(i + 3) & 128 ? 1 : 0) + (t.charCodeAt(i + 3) & 64 ? 2 << b : 0) +
            Math.ceil(t.charCodeAt(i + 1) * t.charCodeAt(i + 2) * b / 8);
        l = Math.max(1, Math.min(l, t.length - i));
      }
      u.push(t.substr(i, l));
      i += l;
    }
    while (u.length > 1 && g.stringWidth(u.join("")) > w) u.pop();
    // Gli spazi in fondo si tolgono solo dal testo: in un'immagine sono dati
    while (u.length > 1 && u[u.length - 1] == " ") u.pop();
    return u.join("") + "..";
  }
  n = Math.max(1, Math.floor(t.length * w / tw));       // stima, poi si aggiusta di poche lettere
  while (n < t.length && g.stringWidth(t.substr(0, n + 1)) <= w) n++;
  while (n > 1 && g.stringWidth(t.substr(0, n)) > w) n--;
  return t.substr(0, n).trim() + "..";
}
// Scrive una riga che sta sempre in w pixel: se serve la rimpicciolisce. Colore e allineamento già impostati
function say(s, x, y, size, w) {
  g.setFontMW(size);
  while (size > 9 && g.stringWidth(s) > (w || 168)) g.setFontMW(--size);
  g.drawString(s, x, y);
}
function readLog() { return require("Storage").readJSON(LOGFILE, 1) || []; }

function fmtNum(n) {
  var s = String(n), out = "";
  while (s.length > 3) { out = "." + s.substr(-3) + out; s = s.substr(0, s.length - 3); }
  return s + out;
}
function fmtKm(m) { return (m / 1000).toFixed(2).replace(".", ",") + " km"; }
function fmtDur(sec) {
  var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
  return (h ? h + ":" + pad(m) : m) + ":" + pad(s);
}
function paceStr(type, ms, m) {
  if (m < 50) return "--";
  if (type == 2) return (m / 1000 / (ms / 3600000)).toFixed(1).replace(".", ",") + " km/h";
  var t = Math.round(ms / 1000 / (m / 1000));
  return Math.floor(t / 60) + "'" + pad(t % 60) + "\"/km";
}

function stepsToday() {
  var h = Bangle.getHealthStatus && Bangle.getHealthStatus("day");
  return h ? h.steps : 0;
}
function btState() {
  try {
    var st = NRF.getSecurityStatus();
    return st.connected ? 2 : (st.advertising === false ? 0 : 1);
  } catch (e) { return 1; }
}
function updateLastKm() {
  var log = readLog();
  lastKm = log.length ? fmtKm(log[log.length - 1].m) : "--";
}
function applyTheme() {
  g.setTheme(cfg.dark ?
    { fg: "#fff", bg: "#000", fg2: "#fff", bg2: "#000", fgH: "#000", bgH: "#fff", dark: true } :
    { fg: "#000", bg: "#fff", fg2: "#000", bg2: "#fff", fgH: "#fff", bgH: "#000", dark: false });
}

