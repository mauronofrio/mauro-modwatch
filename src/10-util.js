// ---------------------------------------------------------------
//  UTILITÀ
// ---------------------------------------------------------------
function pad(n) { return ("0" + n).substr(-2); }
function save() { require("Storage").writeJSON(FILE, cfg); }
function accent() { return ACC[cfg.accent][1]; }
// Orario breve per liste e notifiche, nel formato scelto
function clk(d) {
  var h = d.getHours(), m = ":" + pad(d.getMinutes());
  return cfg.h12 ? (h % 12 || 12) + m + (h < 12 ? "am" : "pm") : pad(h) + m;
}
// Accorcia un testo con ".." perché stia in w pixel, col font già impostato
function fit(t, w) {
  t = String(t);
  if (g.stringWidth(t) <= w) return t;
  while (t.length > 1 && g.stringWidth(t + "..") > w) t = t.substr(0, t.length - 1);
  return t.trim() + "..";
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

