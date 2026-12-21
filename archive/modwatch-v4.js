// =============================================================
//  ModWatch v4 - orologio modulare per Bangle.js 2
//
//  QUADRANTI DINAMICI
//   - Ogni quadrante è un file JSON nello Storage: "mwface.<nome>.json"
//   - L'app contiene solo il "motore" che li disegna: per aggiungerne
//     uno basta caricare un nuovo file (dal PC, o in futuro dal telefono)
//   - Al primo avvio installa 5 quadranti: Classico, Analogico,
//     Anelli, Cerchi, Blu
//
//  MODULI (si accendono/spengono dal menu)
//   - Passi (con stima di km e kcal), Cardio ogni 10', Timer, Allenamento GPS
//   - Un modulo spento nasconde i suoi dati da tutti i quadranti
//
//  COMANDI (come sull'Amazfit Bip)
//   - Swipe su: notifiche ricevute
//   - Swipe giù: funzioni rapide (non disturbare, torcia, timer, energia)
//   - Swipe sinistra: una pagina per funzione
//       battito -> passi -> meteo -> portafoglio -> app -> impostazioni
//       (swipe destra per tornare)
//   - Nelle notifiche: swipe giù per tornare al quadrante
//   - Nelle funzioni rapide: swipe su per tornare al quadrante
//   - App: timer, cronometro, sveglie, allenamento, storico
//   - Tasto: torna sempre al quadrante
//   - Tasto durante l'allenamento: pausa / termina
// =============================================================

var FILE = "modwatch.json";
var LOGFILE = "modwatch.log.json";
var MSGFILE = "modwatch.msgs.json";      // ultime 10 notifiche
var WFILE = "modwatch.weather.json";     // ultimo meteo ricevuto dal telefono
var APP = "modwatch";
var KCAL_PER_STEP = 0.04;   // stima grossolana, solo indicativa

var cfg = Object.assign({
  passi: true, goal: 8000, stride: 0.75, kcalGoal: 350, distGoal: 5,
  cardio: false,
  timer: false, timerMin: 5,
  sport: false,
  faceFile: "mwface.blu.json", accent: 3, dark: true,
  dnd: false, meteo: true, wallet: true,
  payPin: "0000",       // codice provvisorio: in futuro lo imposterà l'app sul telefono
  payLocked: false,     // true dopo 3 codici errati
  btnBuzz: 1,           // vibrazione alla pressione del tasto: 0 no, 1 normale, 2 forte
  alarms: []
}, require("Storage").readJSON(FILE, 1) || {});

var GIORNI = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
var MESI = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu",
            "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];
var ACC = [["Blu", "#00f"], ["Rosso", "#f00"], ["Verde", "#0f0"],
           ["Ciano", "#0ff"], ["Magenta", "#f0f"], ["Giallo", "#ff0"]];
var ACT = ["Corsa", "Camminata", "Bici"];
// quale modulo "possiede" ogni dato: se il modulo è spento, il dato sparisce
var MODK = { steps: "passi", kcal: "passi", dist: "passi", goal: "passi",
             timer: "timer", last: "sport" };

var mode = "clock";          // clock | menu | sport | sportmenu
var lastBpm = 0;
var clockTimer, hrmTimer, hrmStop, sportTimer, timerTO;
var timerEnd = 0;
var sport = null;
var lastKm = "--";
var face = null, FG, BG;

// ---------------------------------------------------------------
//  QUADRANTI PREDEFINITI (scritti nello Storage al primo avvio)
// ---------------------------------------------------------------
var DEFAULT_FACES = {
  classico: { name: "Classico", items: [
    { t: "date", fmt: "ddd dd mmm", x: 4, y: 12, a: -1, s: 16, c: "acc" },
    { t: "battery", x: 150, y: 6, p: 1 },
    { t: "bt", x: 96, y: 4, c: "acc" },
    { t: "time", fmt: "HH:MM", x: 88, y: 64, s: 58 },
    { t: "line", x: 8, y: 104, x2: 168, y2: 104 },
    { t: "tile", k: "steps", l: "PASSI", x: 0, y: 104, w: 58, s: 18, c: "acc", bar: 1 },
    { t: "line", x: 58, y: 112, x2: 58, y2: 168 },
    { t: "tile", k: "bpm", l: "BATTITO", x: 59, y: 104, w: 58, s: 22, c: "#f00" },
    { t: "line", x: 117, y: 112, x2: 117, y2: 168 },
    { t: "tile", k: "dist", l: "KM", x: 118, y: 104, w: 58, s: 22 }
  ]},
  analogico: { name: "Analogico", items: [
    { t: "dial", x: 88, y: 88, r: 85, c: "acc" },
    { t: "date", fmt: "DDD", x: 88, y: 50, s: 12 },
    { t: "rect", x: 120, y: 79, w: 26, h: 18 },
    { t: "date", fmt: "dd", x: 133, y: 89, s: 14 },
    { t: "stat", k: "steps", i: "steps", x: 60, y: 114, s: 14, c: "acc" },
    { t: "battery", x: 78, y: 138 },
    { t: "hands", x: 88, y: 88, r: 70, c: "acc" }
  ]},
  anelli: { name: "Anelli", bg: "#000", fg: "#fff", items: [
    { t: "stat", k: "batt", i: "bolt", x: 4, y: 4, s: 14, c: "#ff0" },
    { t: "date", fmt: "dd DDD", x: 172, y: 12, a: 1, s: 14 },
    { t: "time", fmt: "HH:MM", x: 88, y: 56, s: 56 },
    { t: "rings", x: 44, y: 130, r: 34, w: 8,
      k: ["steps", "kcal", "dist"], c: ["#0ff", "#f0f", "#0f0"] },
    { t: "stat", k: "steps", i: "steps", x: 90, y: 96, s: 16, c: "#0ff" },
    { t: "stat", k: "kcal", i: "flame", u: "kcal", x: 90, y: 122, s: 16, c: "#f0f" },
    { t: "stat", k: "bpm", i: "heart", u: "bpm", x: 90, y: 148, s: 16, c: "#f00" }
  ]},
  cerchi: { name: "Cerchi", bg: "#000", fg: "#fff", items: [
    { t: "date", fmt: "dd/mo DDD", x: 6, y: 16, a: -1, s: 16 },
    { t: "battery", x: 146, y: 10 },
    { t: "time", fmt: "HH:MM", x: 88, y: 76, s: 60 },
    { t: "circle", k: "steps", i: "steps", x: 36, y: 140, r: 23, c: "#0f0", tc: "#000" },
    { t: "circle", k: "goal", l: "META", x: 88, y: 140, r: 23, c: "#f0f", tc: "#fff" },
    { t: "circle", k: "bpm", i: "heart", x: 140, y: 140, r: 23, c: "#f00", tc: "#fff" }
  ]},
  blu: { name: "Blu", bg: "#000", fg: "#fff", items: [
    { t: "stat", k: "kcal", i: "flame", x: 6, y: 12, s: 20, c: "#ff0" },
    { t: "stat", k: "steps", i: "steps", x: 6, y: 44, s: 20, c: "#0f0" },
    { t: "stat", k: "bpm", i: "heart", x: 6, y: 76, s: 20, c: "#f0f" },
    { t: "stat", k: "dist", i: "pin", u: "KM", x: 6, y: 108, s: 20, c: "#0ff" },
    { t: "time", fmt: "HH", x: 172, y: 42, a: 1, s: 68 },
    { t: "time", fmt: "MM", x: 172, y: 110, a: 1, s: 68 },
    { t: "battery", x: 6, y: 152 },
    { t: "bt", x: 38, y: 148 },
    { t: "date", fmt: "DDD dd/mo", x: 172, y: 160, a: 1, s: 18 }
  ]}
};

function installDefaults() {
  for (var k in DEFAULT_FACES)
    require("Storage").writeJSON("mwface." + k + ".json", DEFAULT_FACES[k]);
}
function faceFiles() { return require("Storage").list(/^mwface\..*\.json$/); }
function faceName(f) { var o = require("Storage").readJSON(f, 1); return (o && o.name) || f; }

var FACES_VER = 2;   // aumentarlo quando cambiano i quadranti predefiniti

function loadFace() {
  if ((cfg.facesVer || 0) < FACES_VER) { installDefaults(); cfg.facesVer = FACES_VER; save(); }
  var files = faceFiles();
  if (!files.length) { installDefaults(); files = faceFiles(); }
  if (files.indexOf(cfg.faceFile) < 0) cfg.faceFile = files[0];
  face = require("Storage").readJSON(cfg.faceFile, 1) || { name: "?", items: [] };
}

// ---------------------------------------------------------------
//  UTILITÀ
// ---------------------------------------------------------------
function pad(n) { return ("0" + n).substr(-2); }
function save() { require("Storage").writeJSON(FILE, cfg); }
function accent() { return ACC[cfg.accent][1]; }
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

// ---------------------------------------------------------------
//  DATI MOSTRATI DAI QUADRANTI
// ---------------------------------------------------------------
function modOn(k) { var m = MODK[k]; return !m || cfg[m]; }

function val(k) {
  var s = stepsToday();
  switch (k) {
    case "steps": return fmtNum(s);
    case "kcal":  return String(Math.round(s * KCAL_PER_STEP));
    case "dist":  return (s * cfg.stride / 1000).toFixed(2);
    case "goal":  return Math.round(100 * s / cfg.goal) + "%";
    case "bpm":   return lastBpm ? String(lastBpm) : "--";
    case "batt":  return E.getBattery() + "%";
    case "timer": return timerEnd ? Math.max(1, Math.ceil((timerEnd - Date.now()) / 60000)) + "'" : "--";
    case "last":  return lastKm;
  }
  return "";
}

function pct(k) {
  var s = stepsToday(), p = 0;
  if (k == "steps" || k == "goal") p = s / cfg.goal;
  else if (k == "kcal") p = s * KCAL_PER_STEP / cfg.kcalGoal;
  else if (k == "dist") p = s * cfg.stride / 1000 / cfg.distGoal;
  return Math.max(0, Math.min(1, p));
}

function fmtTime(f, d) {
  var H = d.getHours();
  return f.replace("HH", pad(H)).replace("hh", pad(H % 12 || 12))
          .replace("MM", pad(d.getMinutes())).replace("A", H < 12 ? "AM" : "PM");
}
function fmtDate(f, d) {
  return f.replace("DDD", GIORNI[d.getDay()].toUpperCase())
          .replace("ddd", GIORNI[d.getDay()])
          .replace("dd", pad(d.getDate()))
          .replace("mmm", MESI[d.getMonth()])
          .replace("mo", pad(d.getMonth() + 1));
}

// ---------------------------------------------------------------
//  MOTORE DI DISEGNO
// ---------------------------------------------------------------
function col(c) {
  if (!c || c == "fg") return FG;
  if (c == "bg") return BG;
  if (c == "acc") return accent();
  return c;
}

// Icone 16x16 disegnate con primitive (x,y = angolo in alto a sinistra)
function icon(n, x, y, c) {
  g.setColor(c);
  switch (n) {
    case "heart":
      g.fillCircle(x + 5, y + 6, 4).fillCircle(x + 11, y + 6, 4)
       .fillPoly([x + 1, y + 8, x + 15, y + 8, x + 8, y + 15]); break;
    case "flame":
      g.fillPoly([x + 8, y, x + 14, y + 8, x + 13, y + 13, x + 8, y + 16,
                  x + 3, y + 13, x + 2, y + 8, x + 5, y + 4, x + 6, y + 9]); break;
    case "steps":
      g.fillEllipse(x + 1, y + 1, x + 6, y + 11).fillEllipse(x + 9, y + 4, x + 14, y + 14); break;
    case "pin":
      g.fillCircle(x + 8, y + 6, 6).fillPoly([x + 3, y + 9, x + 13, y + 9, x + 8, y + 16]);
      g.setColor(BG).fillCircle(x + 8, y + 6, 2); break;
    case "bolt":
      g.fillPoly([x + 10, y, x + 3, y + 9, x + 8, y + 9, x + 6, y + 16, x + 13, y + 6, x + 8, y + 6]); break;
    case "bt":
      g.drawLine(x + 4, y + 4, x + 12, y + 12).drawLine(x + 12, y + 12, x + 8, y + 16)
       .drawLine(x + 8, y + 16, x + 8, y).drawLine(x + 8, y, x + 12, y + 4)
       .drawLine(x + 12, y + 4, x + 4, y + 12); break;
    case "goal":
      g.drawCircle(x + 8, y + 8, 7).fillCircle(x + 8, y + 8, 3); break;
    case "gear":
      drawGear(x + 8, y + 8, 8, c); break;
    case "timer":       // clessidra
      g.fillPoly([x + 3, y + 1, x + 13, y + 1, x + 8, y + 8]).fillPoly([x + 8, y + 8, x + 13, y + 15, x + 3, y + 15]);
      g.drawLine(x + 2, y, x + 14, y).drawLine(x + 2, y + 15, x + 14, y + 15); break;
    case "stopwatch":   // cronometro
      g.drawCircle(x + 8, y + 9, 6).drawCircle(x + 8, y + 9, 7).fillRect(x + 6, y, x + 10, y + 1)
       .drawLine(x + 8, y + 9, x + 8, y + 4).drawLine(x + 8, y + 9, x + 11, y + 9); break;
    case "bell":        // campanella
      g.fillCircle(x + 8, y + 7, 5).fillRect(x + 3, y + 7, x + 13, y + 12)
       .fillRect(x + 1, y + 12, x + 15, y + 13).fillCircle(x + 8, y + 15, 2).fillRect(x + 7, y, x + 9, y + 2); break;
    case "list":        // storico
      g.fillRect(x + 1, y + 2, x + 15, y + 3).fillRect(x + 1, y + 7, x + 15, y + 8).fillRect(x + 1, y + 12, x + 15, y + 13); break;
    case "card":        // carta
      g.drawRect(x, y + 3, x + 15, y + 13).fillRect(x, y + 5, x + 15, y + 7); break;
  }
}

// Ingranaggio: corpo + 8 denti + foro centrale
function drawGear(cx, cy, r, c) {
  var r0 = r * 0.6, w = r * 0.2, k, a, dx, dy;
  g.setColor(c).fillCircle(cx, cy, Math.round(r * 0.72));
  for (k = 0; k < 8; k++) {
    a = k * Math.PI / 4; dx = Math.cos(a); dy = Math.sin(a);
    g.fillPoly([cx + dx * r0 - dy * w, cy + dy * r0 + dx * w,
                cx + dx * r - dy * w, cy + dy * r + dx * w,
                cx + dx * r + dy * w, cy + dy * r - dx * w,
                cx + dx * r0 + dy * w, cy + dy * r0 - dx * w]);
  }
  g.setColor(BG).fillCircle(cx, cy, Math.max(1, Math.round(r * 0.3)));
}

function arc(cx, cy, r, w, f, c) {
  g.setColor(c).drawCircle(cx, cy, r - w / 2);          // traccia sottile
  if (f <= 0) return;
  if (f > 0.999) f = 0.999;
  var n = Math.max(2, Math.ceil(20 * f)), pts = [], i, a, ri = r - w;
  for (i = 0; i <= n; i++) { a = -Math.PI / 2 + 2 * Math.PI * f * i / n; pts.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  for (i = n; i >= 0; i--) { a = -Math.PI / 2 + 2 * Math.PI * f * i / n; pts.push(cx + ri * Math.cos(a), cy + ri * Math.sin(a)); }
  g.fillPoly(pts);
}

function hand(cx, cy, a, len, w, c) {
  var s = Math.sin(a), co = Math.cos(a);
  g.setColor(c).fillPoly([cx + co * w, cy + s * w, cx + s * len, cy - co * len,
                          cx - co * w, cy - s * w, cx - s * 10, cy + co * 10]);
}

function drawItem(it, d) {
  if (typeof it.k == "string" && !modOn(it.k)) return;
  var c = col(it.c), v, tx, i;
  switch (it.t) {
    case "time":
      g.setColor(c).setFont("Vector", it.s || 40).setFontAlign(it.a || 0, 0)
       .drawString(fmtTime(it.fmt || "HH:MM", d), it.x, it.y); break;

    case "date":
      g.setColor(c).setFont("Vector", it.s || 16).setFontAlign(it.a || 0, 0)
       .drawString(fmtDate(it.fmt || "dd/mo", d), it.x, it.y); break;

    case "text":
      g.setColor(c).setFont("Vector", it.s || 14).setFontAlign(it.a || 0, 0)
       .drawString(it.k ? val(it.k) : it.v, it.x, it.y); break;

    case "stat":
      tx = it.x + (it.i ? 20 : 0); v = val(it.k);
      if (it.i) icon(it.i, it.x, it.y, c);
      g.setColor(col(it.tc)).setFont("Vector", it.s || 18).setFontAlign(-1, 0).drawString(v, tx, it.y + 8);
      if (it.u) { tx += g.stringWidth(v) + 3; g.setFont("6x8", 1).drawString(it.u, tx, it.y + 11); }
      break;

    case "tile":
      tx = it.x + it.w / 2;
      g.setColor(c).setFont("6x8", 1).setFontAlign(0, 0).drawString(it.l, tx, it.y + 16);
      g.setFont("Vector", it.s || 22).drawString(val(it.k), tx, it.y + 40);
      if (it.bar) {
        var bx = it.x + 8, bw = it.w - 16;
        g.setColor(FG).drawRect(bx, it.y + 56, bx + bw, it.y + 61);
        g.setColor(c).fillRect(bx + 1, it.y + 57, bx + 1 + Math.round((bw - 2) * pct(it.k)), it.y + 60);
      }
      break;

    case "rings":
      if (!cfg.passi) return;
      it.k.forEach(function (k, j) { arc(it.x, it.y, it.r - j * (it.w + 3), it.w, pct(k), col(it.c[j])); });
      break;

    case "circle":
      g.setColor(c).fillCircle(it.x, it.y, it.r);
      var tc = col(it.tc || "#fff");
      if (it.i && !it.k) icon(it.i, it.x - 8, it.y - 8, tc);
      else if (it.i) {
        icon(it.i, it.x - 8, it.y - 15, tc);
        g.setColor(tc).setFont("6x8", 1).setFontAlign(0, 0).drawString(val(it.k), it.x, it.y + 9);
      } else {
        if (it.l) g.setColor(tc).setFont("6x8", 1).setFontAlign(0, 0).drawString(it.l, it.x, it.y - 7);
        g.setColor(tc).setFont("Vector", 14).setFontAlign(0, 0).drawString(val(it.k), it.x, it.y + (it.l ? 7 : 0));
      }
      break;

    case "battery":
      var b = E.getBattery(), w = it.w || 18, h = 10, chg = Bangle.isCharging();
      g.setColor(c).drawRect(it.x, it.y, it.x + w, it.y + h).fillRect(it.x + w + 1, it.y + 3, it.x + w + 2, it.y + h - 3);
      g.setColor(chg ? "#0f0" : b < 20 ? "#f00" : c)
       .fillRect(it.x + 2, it.y + 2, it.x + 2 + Math.round((w - 4) * b / 100), it.y + h - 2);
      if (chg) {                                        // in carica: fulmine dentro la batteria
        var cx = it.x + w / 2, cy = it.y + h / 2;
        g.setColor(BG).fillRect(cx - 4, it.y + 1, cx + 4, it.y + h - 1);
        g.setColor("#ff0").fillPoly([cx + 2, cy - 5, cx - 3, cy + 1, cx, cy + 1, cx - 2, cy + 5, cx + 3, cy - 1, cx, cy - 1]);
      }
      if (it.p) g.setColor(c).setFont("6x8", 1).setFontAlign(1, 0)
                 .drawString((Bangle.isCharging() ? "+" : "") + b + "%", it.x - 3, it.y + h / 2 + 1);
      break;

    case "bt":
      // collegato: icona piena nel colore dell'elemento
      // attivo ma non collegato: icona rossa barrata
      // spento: niente
      var bs = btState();
      if (bs == 2) icon("bt", it.x, it.y, c);
      else if (bs == 1) {
        icon("bt", it.x, it.y, "#f00");
        g.setColor("#f00").drawLine(it.x, it.y + 15, it.x + 15, it.y).drawLine(it.x + 1, it.y + 15, it.x + 16, it.y);
      }
      break;

    case "line":
      g.setColor(c).drawLine(it.x, it.y, it.x2, it.y2); break;

    case "rect":
      g.setColor(c).drawRect(it.x, it.y, it.x + it.w, it.y + it.h); break;

    case "dial":
      for (i = 0; i < 12; i++) {
        var a = i * Math.PI / 6, s = Math.sin(a), co = Math.cos(a), r1 = i % 3 ? it.r - 9 : it.r - 19;
        g.setColor(i % 3 ? FG : c).drawLine(it.x + s * r1, it.y - co * r1, it.x + s * it.r, it.y - co * it.r);
        if (!(i % 3)) g.drawLine(it.x + s * r1 + 1, it.y - co * r1 + 1, it.x + s * it.r + 1, it.y - co * it.r + 1);
      }
      break;

    case "hands":
      var m = d.getMinutes(), hh = d.getHours() % 12 + m / 60, L = it.r || 70;
      hand(it.x, it.y, hh * Math.PI / 6, L * 0.63, 5, FG);
      hand(it.x, it.y, m * Math.PI / 30, L, 3, c);
      g.setColor(FG).fillCircle(it.x, it.y, 5);
      g.setColor(BG).fillCircle(it.x, it.y, 2);
      break;
  }
}

function drawClock() {
  if (mode != "clock" || !face) return;
  var d = new Date();
  g.reset();
  BG = "#000";                      // quadrante: sempre nero puro
  FG = face.fg || "#fff";
  g.setBgColor(BG).clear();
  face.items.forEach(function (it) { drawItem(it, d); });
  if (unreadCount()) g.setColor(accent()).fillCircle(88, 4, 3);   // notifiche da leggere
}

function queueClock() {
  if (clockTimer) clearTimeout(clockTimer);
  clockTimer = setTimeout(function () {
    clockTimer = undefined;
    drawClock();
    drawPage();
    queueClock();
  }, 60000 - (Date.now() % 60000));
}

function nextFace(dir) {
  var files = faceFiles(), i = files.indexOf(cfg.faceFile);
  cfg.faceFile = files[(i + dir + files.length) % files.length];
  save();
  loadFace();
}

function showClock() {
  closeApp();
  mode = "clock";
  L = null;
  page = 0;
  E.showMenu();
  Bangle.setUI({
    mode: "custom",
    btn: function () { drawClock(); },
    swipe: function (lr, ud) {
      if (lr < 0) goPage(1);              // sinistra: pagine (battito, passi, meteo, impostazioni)
      else if (ud < 0) showNotifs();      // su: notifiche
      else if (ud > 0) showQuick();       // giù: funzioni rapide
    }
  });
  drawClock();
}

// ---------------------------------------------------------------
//  MODULO CARDIO
// ---------------------------------------------------------------
function sampleHR() {
  Bangle.setHRMPower(1, APP);
  if (hrmStop) clearTimeout(hrmStop);
  hrmStop = setTimeout(stopHR, 30000);
}
function stopHR() {
  if (hrmStop) { clearTimeout(hrmStop); hrmStop = undefined; }
  if (!sport && !hrLive) Bangle.setHRMPower(0, APP);
}
function applyCardio() {
  if (hrmTimer) clearInterval(hrmTimer);
  hrmTimer = undefined;
  if (cfg.cardio) { sampleHR(); hrmTimer = setInterval(sampleHR, 10 * 60000); }
  else stopHR();
}
Bangle.on("HRM", function (h) {
  if (h.confidence < 70) return;
  lastBpm = h.bpm;
  if (sport) {
    if (!sport.paused) { sport.hrSum += h.bpm; sport.hrN++; }
  } else {
    var now = Date.now();
    if (!hrLog.length || now - hrLog[hrLog.length - 1].t > 60000) {
      hrLog.push({ t: now, b: h.bpm });
      if (hrLog.length > 24) hrLog.shift();
    } else hrLog[hrLog.length - 1].b = h.bpm;
    if (!hrLive) stopHR();
    drawClock();
    drawPage();
  }
});

// ---------------------------------------------------------------
//  MODULO TIMER
// ---------------------------------------------------------------
var timerDur = 0, timerPaused = 0;   // durata totale, ms rimanenti se in pausa
function startTimer(min) { startTimerMs(min * 60000); timerDur = min * 60000; }
function startTimerMs(ms) {
  stopTimer();
  timerEnd = Date.now() + ms;
  timerTO = setTimeout(timerDone, ms);
}
function stopTimer() {
  if (timerTO) clearTimeout(timerTO);
  timerTO = undefined;
  timerEnd = 0;
  timerPaused = 0;
}
function pauseTimer() {
  var left = timerEnd - Date.now(), d = timerDur;
  stopTimer();
  timerPaused = Math.max(1000, left);
  timerDur = d;
}
function resumeTimer() {
  var d = timerDur;
  startTimerMs(timerPaused);
  timerDur = d;
}
function timerDone() {
  timerTO = undefined;
  timerEnd = 0;
  Bangle.buzz(500);
  setTimeout(function () { Bangle.buzz(500); }, 800);
  setTimeout(function () { Bangle.buzz(500); }, 1600);
  if (mode == "clock") E.showAlert("Tempo scaduto!", "Timer").then(showClock);
  else if (appDraw) appDraw();
}

// ---------------------------------------------------------------
//  MODULO ALLENAMENTO
// ---------------------------------------------------------------
function distM(a, b) {
  var R = 6371000, r = Math.PI / 180;
  var dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(x));
}
function elapsed() { return sport.acc + (sport.paused ? 0 : Date.now() - sport.t0); }

Bangle.on("GPS", function (f) {
  if (!sport) return;
  sport.fix = f.fix;
  if (!f.fix || sport.paused) return;
  var p = { lat: f.lat, lon: f.lon };
  if (sport.last) {
    var d = distM(sport.last, p);
    if (d > 2 && d < 100) sport.dist += d;
  }
  sport.last = p;
});

function startSport(type) {
  sport = { type: type, start: Date.now(), t0: Date.now(), acc: 0, paused: false,
            dist: 0, last: null, fix: false, hrSum: 0, hrN: 0 };
  Bangle.setGPSPower(1, APP);
  Bangle.setHRMPower(1, APP);
  sportTimer = setInterval(drawSport, 1000);
  backToSport();
  Bangle.buzz(200);
}

function backToSport() {
  closeApp();
  mode = "sport";
  L = null;
  E.showMenu();
  Bangle.setUI({ mode: "custom", btn: showSportMenu });
  drawSport();
}

function drawSport() {
  if (mode != "sport") return;
  var ms = elapsed(), W = 176;
  g.reset().clear();
  g.setColor(accent()).setFont("Vector", 18).setFontAlign(0, 0).drawString(ACT[sport.type].toUpperCase(), W / 2, 12);
  g.setColor(g.theme.fg).setFont("Vector", 40).drawString(fmtDur(Math.floor(ms / 1000)), W / 2, 44);
  g.setFont("Vector", 24).drawString(fmtKm(sport.dist), W / 2, 82);
  g.setFont("Vector", 20).drawString(paceStr(sport.type, ms, sport.dist), W / 2, 108);
  g.setColor("#f00").drawString((lastBpm || "--") + " bpm", W / 2, 132);
  g.setFont("6x8", 1);
  if (sport.paused) g.setColor(accent()).drawString("IN PAUSA", W / 2, 156);
  else g.setColor(g.theme.fg).drawString(sport.fix ? "GPS ok" : "Cerco GPS...", W / 2, 156);
  g.setColor(g.theme.fg).drawString("Tasto: menu", W / 2, 168);
}

function showSportMenu() {
  mode = "sportmenu";
  var m = { "": { title: "Allenamento", back: backToSport, btn: backToSport } };
  m[sport.paused ? "Riprendi" : "Pausa"] = function () {
    if (sport.paused) { sport.t0 = Date.now(); sport.paused = false; }
    else { sport.acc += Date.now() - sport.t0; sport.paused = true; sport.last = null; }
    backToSport();
  };
  m["Termina e salva"] = function () { endSport(true); };
  m["Annulla"] = function () { endSport(false); };
  showList(m);
}

function endSport(keep) {
  clearInterval(sportTimer);
  sportTimer = undefined;
  if (!sport.paused) sport.acc += Date.now() - sport.t0;
  var e = {
    d: sport.start, t: sport.type,
    s: Math.floor(sport.acc / 1000), m: Math.round(sport.dist),
    bpm: sport.hrN ? Math.round(sport.hrSum / sport.hrN) : 0
  };
  sport = null;
  mode = "menu";
  Bangle.setGPSPower(0, APP);
  stopHR();
  applyCardio();
  if (!keep) { showClock(); return; }

  var log = readLog();
  log.push(e);
  while (log.length > 20) log.shift();
  require("Storage").writeJSON(LOGFILE, log);
  updateLastKm();
  E.showAlert(detail(e), "Salvato").then(showClock);
}

function detail(e) {
  return (ACT[e.t] || "Sport") + "\n" +
    "Durata " + fmtDur(e.s) + "\n" +
    fmtKm(e.m) + "\n" +
    paceStr(e.t, e.s * 1000, e.m) + "\n" +
    "Battito medio " + (e.bpm || "--");
}

// ---------------------------------------------------------------
//  LISTE (menu disegnati da noi, al posto di quelli di sistema)
//  Stesso formato di E.showMenu: { "": {title, icon, back, btn}, "Voce": funzione | {value, ...} }
//  - trascina su/giù per scorrere, tocca una voce per attivarla
//  - swipe a destra: indietro, tasto: quadrante
// ---------------------------------------------------------------
var L = null, LY0 = 32, LRH = 48;   // 3 voci visibili: righe alte, facili da toccare

function showList(m) {
  var t = m[""] || {};
  closeApp();
  L = { m: m, title: t.title || "", icon: t.icon, back: t.back || showClock, off: 0, maxOff: 0,
        closeUD: t.closeUD, dr: 0, atTop: 1, atBot: 1,
        keys: Object.keys(m).filter(function (k) { return k !== ""; }) };
  E.showMenu();
  Bangle.setUI({
    mode: "custom",
    btn: t.btn || showClock,
    drag: function (e) {
      if (!L) return;
      if (!L.dr) { L.dr = 1; L.atTop = L.off <= 0; L.atBot = L.off >= L.maxOff; }
      if (e.dy) { L.off -= e.dy; drawList(); }
      if (!e.b) L.dr = 0;
    },
    swipe: function (lr, ud) {
      if (!L) return;
      if (lr > 0) L.back();
      // chiusura con la gesture opposta a quella di apertura, solo se la lista è già al bordo
      else if (ud && ud == L.closeUD && (ud > 0 ? L.atTop : L.atBot)) showClock();
    },
    touch: function (n, e) { if (L && e && e.y >= LY0) tapList(e.y); }
  });
  drawList();
}

function drawList() {
  if (!L) return;
  FG = g.theme.fg; BG = g.theme.bg;
  var total = L.keys.length * LRH, view = 176 - LY0;
  L.maxOff = Math.max(0, total - view);
  L.off = Math.max(0, Math.min(L.maxOff, L.off));
  g.reset().clear();
  g.setClipRect(0, LY0, 175, 175);
  L.keys.forEach(function (k, i) {
    var y = LY0 + i * LRH - L.off;
    if (y + LRH < LY0 || y > 176) return;
    var it = L.m[k], v = "";
    if (typeof it == "object") v = it.format ? it.format(it.value) : String(it.value);
    var fs = 18;
    g.setFont("Vector", fs);
    var vw = v ? g.stringWidth(v) + 8 : 0;
    while (fs > 11 && g.setFont("Vector", fs).stringWidth(k) + vw > 158) fs--;
    g.setColor(FG).setFont("Vector", fs).setFontAlign(-1, 0).drawString(k, 8, y + LRH / 2);
    if (v) g.setColor(accent()).setFont("Vector", 18).setFontAlign(1, 0).drawString(v, 167, y + LRH / 2);
    g.setColor(FG).drawLine(8, y + LRH - 1, 167, y + LRH - 1);
  });
  g.setClipRect(0, 0, 175, 175);
  if (total > view) {                                   // barra di scorrimento
    var bh = Math.max(12, view * view / total), by = LY0 + (view - bh) * L.off / (total - view);
    g.setColor(accent()).fillRect(172, by, 174, by + bh);
  }
  pageTitle(L.icon, FG, L.title);
  g.setColor(accent()).drawLine(8, LY0 - 3, 167, LY0 - 3);
}

function tapList(y) {
  var k = L.keys[Math.floor((y - LY0 + L.off) / LRH)];
  if (k === undefined) return;
  var it = L.m[k];
  if (typeof it == "function") it();
  else if (typeof it.value == "boolean") {
    it.value = !it.value;
    if (it.onchange) it.onchange(it.value);
    drawList();
  } else showNumEdit(k, it);
}

// Modifica di un valore numerico: tocca a sinistra (-), a destra (+), al centro per confermare
function showNumEdit(k, it) {
  var v = it.value, prev = L;
  L = null;
  function draw() {
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    pageTitle(null, FG, k);
    g.setColor(accent()).drawLine(8, LY0 - 3, 167, LY0 - 3);
    g.setColor(FG).setFont("Vector", 30).setFontAlign(0, 0).drawString(it.format ? it.format(v) : String(v), 88, 90);
    g.setColor(accent()).setFont("Vector", 36).drawString("-", 18, 90).drawString("+", 158, 90);
    g.setColor(FG).setFont("6x8", 1).drawString("Tocca al centro per confermare", 88, 150);
  }
  function step(d) {
    v += d * (it.step || 1);
    if (v > it.max) v = it.wrap ? it.min : it.max;
    if (v < it.min) v = it.wrap ? it.max : it.min;
    draw();
  }
  function done() {
    it.value = v;
    if (it.onchange) it.onchange(v);
    var off = prev.off;
    showList(prev.m);
    L.off = off;
    drawList();
  }
  Bangle.setUI({
    mode: "custom",
    btn: showClock,
    swipe: function (lr) { if (lr > 0) done(); },
    touch: function (n, e) { if (!e) return; if (e.x < 60) step(-1); else if (e.x > 116) step(1); else done(); }
  });
  draw();
}

// ---------------------------------------------------------------
//  MENU
// ---------------------------------------------------------------
function yesNo(v) { return v ? "Sì" : "No"; }
function goApps() { buildPages(); goPage(pages.indexOf("apps")); }
function goSettings() { buildPages(); goPage(pages.indexOf("settings")); }

function showMainMenu() {
  mode = "menu";
  showList({
    "": { title: "Impostazioni", icon: "gear", back: goSettings },
    "Quadrante": showFaceMenu,
    "Moduli": showModMenu,
    "Non disturbare": { value: cfg.dnd, format: yesNo, onchange: function (v) { cfg.dnd = v; save(); } },
    "Vibra tasto": {
      value: cfg.btnBuzz, min: 0, max: 2, wrap: true,
      format: function (v) { return ["No", "Normale", "Forte"][v]; },
      onchange: function (v) { cfg.btnBuzz = v; save(); btnFeedback(); }
    },
    "Energia": function () { showEnergy(showMainMenu); }
  });
}

function showActMenu() {
  mode = "menu";
  var m = { "": { title: "Allenamento", icon: "steps", back: goApps } };
  ACT.forEach(function (a, i) { m[a] = function () { startSport(i); }; });
  showList(m);
}

function showFaceMenu() {
  var files = faceFiles(), names = files.map(faceName);
  showList({
    "": { title: "Quadrante", back: showMainMenu },
    "Stile": {
      value: Math.max(0, files.indexOf(cfg.faceFile)), min: 0, max: files.length - 1, wrap: true,
      format: function (v) { return names[v]; },
      onchange: function (v) { cfg.faceFile = files[v]; save(); loadFace(); }
    },
    "Colore": {
      value: cfg.accent, min: 0, max: ACC.length - 1, wrap: true,
      format: function (v) { return ACC[v][0]; },
      onchange: function (v) { cfg.accent = v; save(); }
    },
    "Tema": {
      value: cfg.dark,
      format: function (v) { return v ? "Scuro" : "Chiaro"; },
      onchange: function (v) { cfg.dark = v; save(); applyTheme(); setTimeout(showFaceMenu, 10); }
    },
    "Elimina attuale": function () {
      E.showPrompt("Eliminare " + face.name + "?").then(function (ok) {
        if (ok) { require("Storage").erase(cfg.faceFile); loadFace(); }
        showFaceMenu();
      });
    },
    "Ripristina base": function () {
      installDefaults();
      loadFace();
      E.showAlert("Quadranti predefiniti reinstallati").then(showFaceMenu);
    }
  });
}

function showModMenu() {
  var m = {
    "": { title: "Moduli", back: showMainMenu },
    "Passi": {
      value: cfg.passi, format: yesNo,
      onchange: function (v) { cfg.passi = v; save(); setTimeout(showModMenu, 10); }
    }
  };
  if (cfg.passi) m["Obiettivo passi"] = {
    value: cfg.goal, min: 1000, max: 30000, step: 500,
    onchange: function (v) { cfg.goal = v; save(); }
  };
  m["Cardio ogni 10'"] = {
    value: cfg.cardio, format: yesNo,
    onchange: function (v) { cfg.cardio = v; save(); applyCardio(); }
  };
  m["Timer"] = {
    value: cfg.timer, format: yesNo,
    onchange: function (v) { cfg.timer = v; if (!v) stopTimer(); save(); }
  };
  m["Meteo"] = {
    value: cfg.meteo, format: yesNo,
    onchange: function (v) { cfg.meteo = v; save(); }
  };
  m["Pagamenti (demo)"] = {
    value: cfg.wallet, format: yesNo,
    onchange: function (v) { cfg.wallet = v; save(); }
  };
  m["Allenamento GPS"] = {
    value: cfg.sport, format: yesNo,
    onchange: function (v) { cfg.sport = v; save(); }
  };
  showList(m);
}

function showHistory() {
  var log = readLog();
  var m = { "": { title: "Storico", back: goApps } };
  if (!log.length) m["Nessun allenamento"] = function () {};
  for (var i = log.length - 1; i >= 0; i--) {
    (function (e, i) {
      var d = new Date(e.d);
      var label = pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + " " +
                  (ACT[e.t] || "Sport") + " " + fmtKm(e.m);
      if (m[label]) label += " #" + i;
      m[label] = function () { E.showAlert(detail(e), "Dettaglio").then(showHistory); };
    })(log[i], i);
  }
  showList(m);
}

function showEnergy(then) {
  var on = [];
  if (cfg.cardio) on.push("cardio 30s ogni 10'");
  if (timerEnd) on.push("timer attivo");
  if (sw.run) on.push("cronometro attivo");
  E.showAlert(
    "Batteria " + E.getBattery() + "%" + (Bangle.isCharging() ? " (in carica)" : "") + "\n\n" +
    "Sensori in uso:\n" + (on.length ? on.join("\n") : "nessuno") + "\n\n" +
    "GPS acceso solo durante gli allenamenti",
    "Energia"
  ).then(then || showClock);
}

// ---------------------------------------------------------------
//  PAGINE (swipe a sinistra dal quadrante, una funzione per pagina)
//  quadrante -> battito -> passi -> meteo -> impostazioni
//  Swipe a destra torna indietro, il tasto torna al quadrante.
//  Le pagine dei moduli spenti non compaiono.
// ---------------------------------------------------------------
var page = 0, pages = ["face"];
var hrLog = [], hrLive = 0;

function buildPages() {
  pages = ["face"];
  if (cfg.cardio) pages.push("hr");
  if (cfg.passi) pages.push("steps");
  if (cfg.meteo) pages.push("weather");
  if (cfg.wallet) pages.push("wallet");
  pages.push("apps");
  pages.push("settings");
}

function goPage(i) {
  closeApp();
  L = null;
  buildPages();
  page = Math.max(0, Math.min(pages.length - 1, i));
  var p = pages[page];
  if (p == "face") return showClock();
  mode = "page";
  E.showMenu();
  Bangle.setUI({
    mode: "custom",
    btn: showClock,
    swipe: function (lr) { if (lr < 0) goPage(page + 1); else if (lr > 0) goPage(page - 1); },
    touch: function (n, e) {
      if (!e) return;
      var p = pages[page];
      if (p == "hr") startLiveHR();
      else if (p == "settings") showMainMenu();
      else if (p == "wallet") walletTap();
      else if (p == "apps") tapApps(e.x, e.y);
    }
  });
  drawPage();
}

function drawPage() {
  if (mode != "page") return;
  FG = g.theme.fg; BG = g.theme.bg;
  g.reset().clear();
  var p = pages[page];
  if (p == "hr") drawHR();
  else if (p == "steps") drawSteps();
  else if (p == "weather") drawWeather();
  else if (p == "settings") drawSettings();
  else if (p == "wallet") drawWallet();
  else if (p == "apps") drawApps();
  // pallini di navigazione in basso
  var n = pages.length, x0 = 88 - (n - 1) * 5;
  for (var i = 0; i < n; i++) {
    if (i == page) g.setColor(accent()).fillCircle(x0 + i * 10, 171, 3);
    else g.setColor(FG).drawCircle(x0 + i * 10, 171, 2);
  }
}

// Titolo centrato in alto: icona + testo, come blocco unico
function pageTitle(ic, c, txt) {
  g.setFont("Vector", 18);
  var iw = ic ? 22 : 0;
  var x0 = Math.round(88 - (iw + g.stringWidth(txt)) / 2);
  if (ic) icon(ic, x0, 6, c);
  g.setColor(FG).setFont("Vector", 18).setFontAlign(-1, 0).drawString(txt, x0 + iw, 14);
}

// --- Battito ---------------------------------------------------
function startLiveHR() {
  if (hrLive) return;
  hrLive = 1;
  Bangle.setHRMPower(1, APP);
  drawPage();
  setTimeout(function () { hrLive = 0; stopHR(); drawPage(); }, 30000);
}

function drawHR() {
  pageTitle("heart", "#f00", "Battito");
  g.setColor(FG).setFont("Vector", 56).setFontAlign(0, 0).drawString(lastBpm ? String(lastBpm) : "--", 88, 56);
  g.setFont("6x8", 1).drawString("bpm", 88, 86);
  var st = hrLive ? "Misura in corso..." : "Tocca per misurare ora";
  g.setColor(hrLive ? "#f00" : FG).drawString(st, 88, 100);
  if (hrLog.length) {
    var mn = 999, mx = 0;
    hrLog.forEach(function (e) { mn = Math.min(mn, e.b); mx = Math.max(mx, e.b); });
    g.setColor(FG).drawString("min " + mn + "   max " + mx, 88, 113);
    var lo = Math.max(30, mn - 10), hi = mx + 10, bw = Math.floor(160 / 24);
    hrLog.forEach(function (e, i) {
      var h = Math.max(2, Math.round(38 * (e.b - lo) / (hi - lo)));
      g.setColor("#f00").fillRect(8 + i * bw, 160 - h, 8 + i * bw + bw - 2, 160);
    });
  }
}

// --- Passi -----------------------------------------------------
function drawSteps() {
  var s = stepsToday(), p = pct("steps");
  pageTitle("steps", accent(), "Passi");
  g.setColor(FG).setFont("Vector", 44).setFontAlign(0, 0).drawString(fmtNum(s), 88, 52);
  g.setFont("6x8", 1).drawString("obiettivo " + fmtNum(cfg.goal), 88, 78);
  g.drawRect(16, 88, 160, 98);
  g.setColor(accent()).fillRect(18, 90, 18 + Math.round(140 * p), 96);
  var cols = [["KM", val("dist")], ["KCAL", val("kcal")], ["META", val("goal")]];
  cols.forEach(function (c, i) {
    var cx = 30 + i * 58;
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(c[0], cx, 116);
    g.setFont("Vector", 20).drawString(c[1], cx, 138);
  });
}

// --- Impostazioni ----------------------------------------------
function drawSettings() {
  pageTitle("gear", FG, "Impostazioni");
  drawGear(88, 86, 40, accent());
  g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString("Tocca per aprire", 88, 148);
}

// --- Meteo -----------------------------------------------------
function drawWeather() {
  var w = require("Storage").readJSON(WFILE, 1);
  pageTitle("pin", "#0ff", w && w.loc ? String(w.loc).substr(0, 12) : "Meteo");
  if (!w) {
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0);
    g.drawString("Nessun dato meteo", 88, 70);
    g.drawString("Arriva dal telefono", 88, 90);
    g.drawString("(Gadgetbridge)", 88, 102);
    return;
  }
  var t = String(Math.round(w.temp - 273.15));
  g.setColor(FG).setFont("Vector", 56).setFontAlign(0, 0).drawString(t, 82, 58);
  var tw = g.stringWidth(t);
  g.drawCircle(82 + tw / 2 + 8, 38, 4);                 // simbolo dei gradi
  g.setFont("Vector", 18).drawString(String(w.txt || "").substr(0, 16), 88, 98);
  g.setFont("6x8", 1);
  if (w.hum !== undefined) g.drawString("Umidita' " + w.hum + "%", 88, 120);
  if (w.wind !== undefined) g.drawString("Vento " + Math.round(w.wind) + " km/h", 88, 132);
  var d = new Date(w.time);
  g.drawString("Aggiornato " + pad(d.getHours()) + ":" + pad(d.getMinutes()), 88, 152);
}

// ---------------------------------------------------------------
//  APP A SCHERMO INTERO (timer, cronometro)
//  Tasto: quadrante. Swipe a destra: torna alla pagina App.
// ---------------------------------------------------------------
var appTimer, appDraw, payIv;

function openApp(draw, touch, ms) {
  closeApp();
  L = null;
  mode = "app";
  appDraw = draw;
  E.showMenu();
  Bangle.setUI({
    mode: "custom",
    btn: showClock,
    swipe: function (lr) { if (lr > 0) goApps(); },
    touch: function (n, e) { if (e) { touch(e.x, e.y); if (appDraw) appDraw(); } }
  });
  if (ms) appTimer = setInterval(function () { if (mode == "app" && appDraw) appDraw(); }, ms);
  draw();
}
function closeApp() {
  if (payIv) clearInterval(payIv);
  payIv = undefined;
  if (appTimer) clearInterval(appTimer);
  appTimer = undefined;
  appDraw = undefined;
}

function appHead(ic, txt) {
  FG = g.theme.fg; BG = g.theme.bg;
  g.reset().clear();
  pageTitle(ic, accent(), txt);
  g.setColor(accent()).drawLine(8, LY0 - 3, 167, LY0 - 3);
}

// Uno o due pulsanti in basso (y 140-170): a sinistra contorno, a destra pieno
function btns(a, b) {
  g.setFont("Vector", 16).setFontAlign(0, 0);
  if (!b) {
    g.setColor(accent()).fillRect({ x: 8, y: 140, x2: 167, y2: 170, r: 8 });
    g.setColor(BG).drawString(a, 88, 156);
  } else {
    g.setColor(FG).drawRect({ x: 8, y: 140, x2: 84, y2: 170, r: 8 });
    g.drawString(a, 46, 156);
    g.setColor(accent()).fillRect({ x: 91, y: 140, x2: 167, y2: 170, r: 8 });
    g.setColor(BG).drawString(b, 129, 156);
  }
}

// --- Timer -----------------------------------------------------
function drawTimerApp() {
  appHead("timer", "Timer");
  var idle = !timerEnd && !timerPaused;
  var left = timerEnd ? timerEnd - Date.now() : (timerPaused || cfg.timerMin * 60000);
  var sec = Math.max(0, Math.ceil(left / 1000));
  arc(88, 86, 50, 5, idle ? 1 : left / (timerDur || 1), accent());
  g.setColor(FG).setFont("Vector", 30).setFontAlign(0, 0)
   .drawString(pad(Math.floor(sec / 60)) + ":" + pad(sec % 60), 88, 86);
  if (idle) {
    g.setColor(accent()).setFont("Vector", 32).drawString("-", 16, 86).drawString("+", 160, 86);
    btns("AVVIA");
  } else btns("AZZERA", timerEnd ? "PAUSA" : "RIPRENDI");
}
function touchTimerApp(x, y) {
  var idle = !timerEnd && !timerPaused;
  if (y < 136) {
    if (!idle) return;
    if (x < 50) cfg.timerMin = Math.max(1, cfg.timerMin - 1);
    else if (x > 126) cfg.timerMin = Math.min(120, cfg.timerMin + 1);
    save();
  } else if (idle) { startTimer(cfg.timerMin); Bangle.buzz(80); }
  else if (x < 88) stopTimer();
  else if (timerEnd) pauseTimer();
  else resumeTimer();
}
function openTimer() { openApp(drawTimerApp, touchTimerApp, 1000); }

// --- Cronometro --------------------------------------------------
var sw = { t0: 0, acc: 0, run: false, laps: [] };
function swTime() { return sw.acc + (sw.run ? Date.now() - sw.t0 : 0); }
function fmtSw(ms) {
  var t = Math.floor(ms / 100), d = t % 10, s = Math.floor(t / 10) % 60,
      m = Math.floor(t / 600) % 60, h = Math.floor(t / 36000);
  return (h ? h + ":" + pad(m) : pad(m)) + ":" + pad(s) + "." + d;
}
function drawSwApp() {
  appHead("stopwatch", "Cronometro");
  var t = swTime(), txt = fmtSw(t);
  g.setColor(FG).setFont("Vector", txt.length > 7 ? 28 : 36).setFontAlign(0, 0).drawString(txt, 88, 62);
  g.setFont("6x8", 1);
  for (var i = sw.laps.length - 1, row = 0; i >= 0 && row < 3; i--, row++) {
    var lap = sw.laps[i] - (i ? sw.laps[i - 1] : 0);
    g.setColor(row ? FG : accent()).setFontAlign(-1, 0).drawString("Giro " + (i + 1), 24, 96 + row * 13);
    g.setFontAlign(1, 0).drawString(fmtSw(lap), 152, 96 + row * 13);
  }
  if (sw.run) btns("GIRO", "STOP");
  else if (t > 0) btns("AZZERA", "AVVIA");
  else btns("AVVIA");
}
function touchSwApp(x, y) {
  if (y < 136) return;
  var t = swTime();
  if (sw.run) {
    if (x < 88) { sw.laps.push(t); Bangle.buzz(40); }
    else { sw.acc = t; sw.run = false; }
  } else if (t > 0 && x < 88) { sw = { t0: 0, acc: 0, run: false, laps: [] }; }
  else { sw.t0 = Date.now(); sw.run = true; }
}
function openSw() { openApp(drawSwApp, touchSwApp, 100); }

// --- Sveglie -----------------------------------------------------
var REP = [["una", "Una volta"], ["tutti", "Ogni giorno"], ["lv", "Lun-Ven"], ["we", "Weekend"]];
var alarmTO, alarmBuzz, alarmSnoozeAt = 0;

function repIdx(r) { for (var i = 0; i < REP.length; i++) if (REP[i][0] == r) return i; return 0; }
function dayOk(a, wd) {
  return a.r == "tutti" || a.r == "una" ||
         (a.r == "lv" && wd >= 1 && wd <= 5) || (a.r == "we" && (wd == 0 || wd == 6));
}

// Programma il prossimo squillo (sveglie attive + eventuale posticipo)
function scheduleAlarm() {
  if (alarmTO) clearTimeout(alarmTO);
  alarmTO = undefined;
  var now = Date.now(), best = 0, bi = -1;
  cfg.alarms.forEach(function (a, i) {
    if (!a.on) return;
    for (var dd = 0; dd < 8; dd++) {
      var d = new Date(now);
      d.setDate(d.getDate() + dd);
      d.setHours(a.h, a.m, 0, 0);
      var t = d.getTime();
      if (t > now + 1000 && dayOk(a, d.getDay())) { if (!best || t < best) { best = t; bi = i; } break; }
    }
  });
  if (alarmSnoozeAt > now && (!best || alarmSnoozeAt < best)) { best = alarmSnoozeAt; bi = -2; }
  if (best) alarmTO = setTimeout(function () { alarmTO = undefined; fireAlarm(bi); }, best - now);
}

function fireAlarm(i) {
  alarmSnoozeAt = 0;
  var a = i >= 0 ? cfg.alarms[i] : null;
  if (a && a.r == "una") { a.on = false; save(); }
  closeApp();
  L = null;
  mode = "alarm";
  E.showMenu();
  Bangle.setLCDPower(1);
  var d = new Date();
  appHead("bell", "Sveglia");
  g.setColor(FG).setFont("Vector", 56).setFontAlign(0, 0).drawString(pad(d.getHours()) + ":" + pad(d.getMinutes()), 88, 78);
  g.setFont("6x8", 1).drawString("Tocca: posticipa 10 minuti", 88, 130);
  g.drawString("Tasto: spegni", 88, 146);

  function stopAlarm(snooze) {
    if (alarmBuzz) clearInterval(alarmBuzz);
    alarmBuzz = undefined;
    if (snooze) alarmSnoozeAt = Date.now() + 10 * 60000;
    scheduleAlarm();
    if (sport) backToSport(); else showClock();
  }
  var n = 0;
  Bangle.buzz(400);
  alarmBuzz = setInterval(function () { Bangle.buzz(400); if (++n > 30) stopAlarm(true); }, 2000);
  Bangle.setUI({ mode: "custom", btn: function () { stopAlarm(false); }, touch: function () { stopAlarm(true); } });
}

function alarmLabel(a) {
  return pad(a.h) + ":" + pad(a.m) + " " + REP[repIdx(a.r)][1] + (a.on ? "" : " (off)");
}

function showAlarms() {
  mode = "menu";
  var m = { "": { title: "Sveglie", icon: "bell", back: goApps } };
  cfg.alarms.forEach(function (a, i) {
    var k = alarmLabel(a);
    if (m[k]) k += " #" + i;
    m[k] = function () { editAlarm(i); };
  });
  m["+ Nuova sveglia"] = function () {
    cfg.alarms.push({ h: 7, m: 0, on: true, r: "lv" });
    save(); scheduleAlarm();
    editAlarm(cfg.alarms.length - 1);
  };
  showList(m);
}

function editAlarm(i) {
  var a = cfg.alarms[i];
  function upd() { save(); scheduleAlarm(); }
  function again() { setTimeout(function () { editAlarm(i); }, 10); }
  showList({
    "": { title: "Sveglia " + pad(a.h) + ":" + pad(a.m), back: showAlarms },
    "Attiva": { value: a.on, format: yesNo, onchange: function (v) { a.on = v; upd(); } },
    "Ora": { value: a.h, min: 0, max: 23, wrap: true, format: pad,
             onchange: function (v) { a.h = v; upd(); again(); } },
    "Minuti": { value: a.m - a.m % 5, min: 0, max: 55, step: 5, wrap: true, format: pad,
                onchange: function (v) { a.m = v; upd(); again(); } },
    "Ripeti": { value: repIdx(a.r), min: 0, max: REP.length - 1, wrap: true,
                format: function (v) { return REP[v][1]; },
                onchange: function (v) { a.r = REP[v][0]; upd(); } },
    "Elimina": function () { cfg.alarms.splice(i, 1); upd(); showAlarms(); }
  });
}

// --- Pagina App (griglia di icone) -------------------------------
function appList() {
  var a = [];
  if (cfg.sport) a.push(["Sport", "steps", showActMenu]);
  a.push(["Timer", "timer", openTimer]);
  a.push(["Crono", "stopwatch", openSw]);
  a.push(["Sveglie", "bell", showAlarms]);
  if (cfg.sport) a.push(["Storico", "list", showHistory]);
  return a;
}
function drawApps() {
  pageTitle(null, FG, "App");
  appList().forEach(function (x, i) {
    var cx = 30 + (i % 3) * 58, cy = 56 + Math.floor(i / 3) * 58;
    g.setColor(accent()).drawCircle(cx, cy, 20).drawCircle(cx, cy, 19);
    icon(x[1], cx - 8, cy - 8, FG);
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(x[0], cx, cy + 28);
  });
}
function tapApps(x, y) {
  var a = appList(), col = Math.min(2, Math.floor(x / 58.7)), row = Math.floor((y - 28) / 58);
  var it = row >= 0 ? a[row * 3 + col] : undefined;
  if (it) it[2]();
}

// --- Portafoglio (DIMOSTRATIVO) ------------------------------------
// Il Bangle.js 2 non ha NFC: questa è solo l'interfaccia del futuro orologio,
// non effettua nessun pagamento reale.
function drawCard() {
  g.setColor(accent()).fillRect({ x: 14, y: 34, x2: 161, y2: 122, r: 10 });
  g.setColor("#ff0").fillRect({ x: 26, y: 56, x2: 46, y2: 72, r: 3 });         // chip
  g.setColor(BG).drawLine(26, 64, 46, 64).drawLine(36, 56, 36, 72);
  for (var r = 6; r <= 14; r += 4) g.setColor(BG).drawCircle(136, 64, r);       // simbolo contactless
  g.setColor(accent()).fillRect(120, 50, 134, 78);
  g.setColor(BG).setFont("Vector", 16).setFontAlign(-1, 0).drawString("**** 0000", 26, 96);
  g.setFont("6x8", 1).drawString("CARTA DEMO", 26, 112);
}
function drawWallet() {
  pageTitle("card", accent(), "Portafoglio");
  drawCard();
  var txt = cfg.payLocked ? "Bloccato: sblocca dal telefono" :
            Date.now() < pinOkUntil ? "Tocca per pagare (demo)" : "Tocca e inserisci il codice";
  g.setColor(cfg.payLocked ? "#f00" : FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(txt, 88, 140);
}

// --- Codice di sblocco dei pagamenti -------------------------------
// Dopo il codice giusto si può pagare per 24 ore senza reinserirlo,
// finché l'orologio non viene messo in carica (= tolto dal polso).
// 3 errori: portafoglio bloccato, si sblocca solo dal telefono.
var pinOkUntil = 0, pinTries = 0;
var PINKEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "X", "0", "<"];

function walletTap() {
  if (cfg.payLocked) return showWalletLocked();
  if (Date.now() < pinOkUntil) return startPay();
  showPinPad();
}

function backToWallet() { buildPages(); goPage(pages.indexOf("wallet")); }

function showPinPad() {
  closeApp(); L = null; mode = "pin"; E.showMenu();
  var entered = "", msg = "Inserisci il codice";

  function draw() {
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(msg, 88, 10);
    for (var i = 0; i < 4; i++) {
      var x = 61 + i * 18;
      if (i < entered.length) g.setColor(accent()).fillCircle(x, 28, 5);
      else g.setColor(FG).drawCircle(x, 28, 5);
    }
    PINKEYS.forEach(function (k, i) {
      var x0 = 4 + (i % 3) * 57, y0 = 44 + Math.floor(i / 3) * 33;
      g.setColor(FG).drawRect({ x: x0, y: y0, x2: x0 + 53, y2: y0 + 29, r: 6 });
      g.setColor(k == "X" ? "#f00" : FG).setFont("Vector", 18).setFontAlign(0, 0).drawString(k, x0 + 27, y0 + 15);
    });
  }

  function key(k) {
    if (k == "X") return backToWallet();
    if (k == "<") { entered = entered.substr(0, Math.max(0, entered.length - 1)); return draw(); }
    entered += k;
    draw();
    if (entered.length < 4) return;
    if (entered == cfg.payPin) {
      pinTries = 0;
      pinOkUntil = Date.now() + 24 * 3600000;
      Bangle.buzz(60);
      startPay();
    } else {
      pinTries++;
      Bangle.buzz(300);
      entered = "";
      if (pinTries >= 3) { pinTries = 0; cfg.payLocked = true; save(); return showWalletLocked(); }
      var left = 3 - pinTries;
      msg = "Errato: ancora " + left + (left == 1 ? " tentativo" : " tentativi");
      draw();
    }
  }

  Bangle.setUI({
    mode: "custom",
    btn: showClock,
    swipe: function (lr) { if (lr > 0) backToWallet(); },
    touch: function (n, e) {
      if (!e || e.y < 44) return;
      var c = Math.max(0, Math.min(2, Math.floor((e.x - 4) / 57)));
      var r = Math.max(0, Math.min(3, Math.floor((e.y - 44) / 33)));
      key(PINKEYS[r * 3 + c]);
    }
  });
  draw();
}

function showWalletLocked() {
  closeApp(); L = null; mode = "pin"; E.showMenu();
  FG = g.theme.fg; BG = g.theme.bg;
  g.reset().clear();
  pageTitle("card", "#f00", "Portafoglio");
  g.setColor("#f00").setFont("Vector", 20).setFontAlign(0, 0).drawString("Bloccato", 88, 60);
  g.setColor(FG).setFont("6x8", 1);
  g.drawString("Troppi codici errati.", 88, 92);
  g.drawString("Sbloccalo dall'app", 88, 106);
  g.drawString("sul telefono.", 88, 118);
  Bangle.setUI({ mode: "custom", btn: showClock, swipe: function (lr) { if (lr > 0) backToWallet(); } });
}
function startPay() {
  mode = "pay";
  var t0 = Date.now();
  if (payIv) clearInterval(payIv);
  Bangle.setUI({ mode: "custom", btn: showClock });
  payIv = setInterval(function () {
    var el = Date.now() - t0;
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    pageTitle("card", accent(), "Portafoglio");
    if (el < 3000) {
      var k = Math.floor(el / 250) % 4;
      for (var i = 0; i <= k; i++) g.setColor(accent()).drawCircle(88, 84, 14 + i * 14);
      g.setColor(FG).setFont("Vector", 16).setFontAlign(0, 0).drawString("Avvicina al POS", 88, 150);
    } else {
      clearInterval(payIv); payIv = undefined;
      g.setColor(FG).setFont("Vector", 20).setFontAlign(0, 0).drawString("Demo completata", 88, 66);
      g.setFont("6x8", 1).drawString("Nessun pagamento reale:", 88, 100);
      g.drawString("il Bangle.js 2 non ha NFC.", 88, 112);
      g.drawString("Tasto: quadrante", 88, 150);
    }
  }, 250);
}

// ---------------------------------------------------------------
//  FUNZIONI RAPIDE (swipe giù)
// ---------------------------------------------------------------
function showQuick() {
  mode = "menu";
  var m = {
    "": { title: "Rapide", back: showClock, closeUD: -1 },
    "Non disturbare": {
      value: cfg.dnd, format: yesNo,
      onchange: function (v) { cfg.dnd = v; save(); }
    },
    "Torcia": showTorch
  };
  if (!timerEnd) m["Timer 5 minuti"] = function () { startTimer(5); Bangle.buzz(100); showClock(); };
  m["Energia"] = function () { showEnergy(showClock); };
  showList(m);
}

function showTorch() {
  mode = "torch";
  E.showMenu();
  if (Bangle.setLCDBrightness) Bangle.setLCDBrightness(1);
  Bangle.setLCDPower(1);
  g.reset().setBgColor("#fff").clear();
  Bangle.setUI({ mode: "custom", btn: endTorch, touch: endTorch });
}
function endTorch() {
  var st = require("Storage").readJSON("setting.json", 1) || {};
  if (Bangle.setLCDBrightness) Bangle.setLCDBrightness(st.brightness === undefined ? 1 : st.brightness);
  showClock();
}

// ---------------------------------------------------------------
//  NOTIFICHE (swipe su)
//  Gadgetbridge (Android) invia al Bangle chiamate GB({...}).
//  Per provarle senza telefono, nella console dell'IDE:
//  GB({t:"notify", src:"WhatsApp", title:"Mario", body:"Ci vediamo alle 8?"})
//  GB({t:"weather", temp:290, hum:60, txt:"Nuvoloso", wind:12, loc:"Roma"})
//  GB({t:"paypin", pin:"1234"})   <- nuovo codice pagamenti + sblocco
// ---------------------------------------------------------------
function readMsgs() { return require("Storage").readJSON(MSGFILE, 1) || []; }

function unreadCount() {
  return readMsgs().filter(function (m) { return m.u; }).length;
}

function markRead(x) {
  var msgs = readMsgs(), changed = false;
  msgs.forEach(function (m) { if (m.d == x.d && m.u) { m.u = 0; changed = true; } });
  if (changed) require("Storage").writeJSON(MSGFILE, msgs);
}

// Schermata di una notifica: app in alto, mittente centrato, testo a capo automatico.
// Trascina su/giù per leggere i testi lunghi, swipe a destra per chiudere, tasto: quadrante.
function showMsg(x, then) {
  closeApp(); L = null; mode = "msg"; E.showMenu();
  markRead(x);
  var off = 0, LH = 19, TOP = 44;
  g.setFont("Vector", 16);
  var lines = g.wrapString(x.body || "", 158);
  var maxOff = Math.max(0, lines.length * LH - (176 - TOP - 4));
  var d = new Date(x.d);

  function draw() {
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    g.setColor(accent()).setFont("6x8", 1).setFontAlign(0, 0)
     .drawString(((x.src || "Notifica") + "  " + pad(d.getHours()) + ":" + pad(d.getMinutes())).substr(0, 28), 88, 8);
    g.setColor(FG).setFont("Vector", 18).drawString(String(x.title || "").substr(0, 18), 88, 25);
    g.setColor(accent()).drawLine(8, TOP - 6, 167, TOP - 6);
    g.setClipRect(0, TOP - 4, 175, 175);
    g.setColor(FG).setFont("Vector", 16).setFontAlign(-1, -1);
    lines.forEach(function (l, i) {
      var y = TOP + i * LH - off;
      if (y > TOP - LH && y < 176) g.drawString(l, 9, y);
    });
    g.setClipRect(0, 0, 175, 175);
    if (maxOff > 0) {                                   // barra di scorrimento
      var view = 176 - TOP, total = view + maxOff, bh = Math.max(12, view * view / total);
      g.setColor(accent()).fillRect(172, TOP + (view - bh) * off / maxOff, 174, TOP + (view - bh) * off / maxOff + bh);
    }
  }

  Bangle.setUI({
    mode: "custom",
    btn: showClock,
    drag: function (e) { if (e.dy && maxOff) { off = Math.max(0, Math.min(maxOff, off - e.dy)); draw(); } },
    swipe: function (lr) { if (lr > 0) then(); }
  });
  draw();
}

function GB(e) {
  // Dal telefono: imposta il codice dei pagamenti e sblocca il portafoglio
  // es. GB({t:"paypin", pin:"1234"})
  if (e && e.t == "paypin" && /^[0-9]{4}$/.test(String(e.pin))) {
    cfg.payPin = String(e.pin); cfg.payLocked = false; pinOkUntil = 0; pinTries = 0;
    save();
    drawPage();
    return;
  }
  if (e && e.t == "weather") {
    require("Storage").writeJSON(WFILE, { temp: e.temp, hum: e.hum, txt: e.txt,
      wind: e.wind, loc: e.loc, time: Date.now() });
    drawPage();
    return;
  }
  // Notifica letta o cancellata sul telefono: la togliamo anche dall'orologio
  if (e && e.t == "notify-") {
    var all = readMsgs(), left = all.filter(function (m) { return m.id != e.id; });
    if (left.length != all.length) { require("Storage").writeJSON(MSGFILE, left); drawClock(); }
    return;
  }
  if (!e || e.t != "notify") return;
  var msgs = readMsgs();
  // Stessa notifica aggiornata (es. chat con nuovi messaggi): sostituisce la vecchia
  msgs = msgs.filter(function (m) { return e.id === undefined || m.id != e.id; });
  var x = { id: e.id, u: 1, d: Date.now(), src: e.src || "", title: e.title || e.sender || "", body: e.body || "" };
  msgs.push(x);
  while (msgs.length > 10) msgs.shift();
  require("Storage").writeJSON(MSGFILE, msgs);
  if (cfg.dnd) { drawClock(); return; }            // non disturbare: salva in silenzio
  Bangle.buzz(200);
  if (mode == "clock") showMsg(x, showClock);
}

function showNotifs() {
  mode = "menu";
  var msgs = readMsgs();
  var m = { "": { title: "Notifiche", back: showClock, closeUD: 1 } };
  if (!msgs.length) m["Nessuna notifica"] = function () {};
  for (var i = msgs.length - 1; i >= 0; i--) {
    (function (x, i) {
      var d = new Date(x.d);
      var label = (x.u ? "* " : "") + pad(d.getHours()) + ":" + pad(d.getMinutes()) + " " + (x.src || x.title).substr(0, 12);
      if (m[label]) label += " #" + i;
      m[label] = function () { showMsg(x, showNotifs); };
    })(msgs[i], i);
  }
  if (msgs.length) m["Cancella tutte"] = function () { require("Storage").erase(MSGFILE); showNotifs(); };
  showList(m);
}

// ---------------------------------------------------------------
//  AVVIO
// ---------------------------------------------------------------
if (typeof NRF !== "undefined") {
  NRF.on("connect", function () { drawClock(); });
  NRF.on("disconnect", function () { drawClock(); });
}
// Vibrazione breve a ogni pressione del tasto fisico.
// Bangle.buzz(durata in ms, intensità da 0 a 1)
// Valori scelti provandoli sul polso: 50 ms a intensità 0.7
var BUZZ = [0, 0.7, 1];
function btnFeedback() { if (cfg.btnBuzz) Bangle.buzz(50, BUZZ[cfg.btnBuzz]); }
setWatch(btnFeedback, BTN, { repeat: true, edge: "rising", debounce: 30 });

// Quando lo schermo va in standby (blocco), si torna al quadrante.
// Restano dove sono solo allenamento in corso e sveglia che suona.
Bangle.on("lock", function (locked) {
  if (!locked) return;
  if (mode == "torch") return endTorch();
  if (mode == "msg" || mode == "menu" || mode == "page" || mode == "app" || mode == "pin" || mode == "pay" || mode == "sportmenu" && !sport) showClock();
  else if (mode == "sportmenu") backToSport();
});

Bangle.on("charging", function (on) {
  if (on) pinOkUntil = 0;           // in carica = tolto dal polso: serve di nuovo il codice
  drawClock();
});

applyTheme();
loadFace();
updateLastKm();
applyCardio();
scheduleAlarm();
showClock();
queueClock();
