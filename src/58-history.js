// ---------------------------------------------------------------
//  STORICO di passi, battito e sonno
//  I dati li registra il sistema (app "Health"), un blocco ogni 10 minuti.
//  I giorni conclusi si riassumono una volta sola in modwatch.days.json.
// ---------------------------------------------------------------
var DAYFILE = "modwatch.days.json";
function hasHealth() { return require("Storage").read("health") !== undefined; }
function dayAgo(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }

// Legge un giorno direttamente dal file del sistema (formato HEALTH2: 10 byte ogni 10 minuti).
// La libreria "health" crea un oggetto per blocco: comoda, ma richiederebbe secondi.
// cb(blocco 0-143, testo, posizione)
var EMPTY_HOUR = "\xFF\xFF\xFF\xFF\xFF\xFF\xFF\xFF\xFF\xFF";
EMPTY_HOUR += EMPTY_HOUR + EMPTY_HOUR; EMPTY_HOUR += EMPTY_HOUR;
function eachBlock(d, from, to, cb) {
  var f = require("Storage").read("health-" + d.getFullYear() + "-" + (d.getMonth() + 1) + ".raw"), h, k;
  if (!f || f.substr(0, 7) != "HEALTH2") return;
  f = f.substr(8 + 1450 * (d.getDate() - 1), 1440);
  for (h = from; h < to; h++) {
    if (f.substr(h * 60, 60) == EMPTY_HOUR) continue;
    for (k = h * 6; k < h * 6 + 6; k++) if (f.substr(k * 10, 2) != "\xFF\xFF") cb(k, f, k * 10);
  }
}

// Totali e valori ora per ora di un giorno
function dayStats(d) {
  var o = { s: 0, n: 0, b: 0, mn: 0, mx: 0, hs: new Uint16Array(24), hb: new Uint16Array(24) }, cnt = new Uint8Array(24), i;
  eachBlock(d, 0, 24, function (k, f, p) {
    var h = Math.floor(k / 6), st = f.charCodeAt(p) * 256 + f.charCodeAt(p + 1), a = f.charCodeAt(p + 2), z = f.charCodeAt(p + 3);
    o.s += st; o.hs[h] += st;
    if (z < 31) return;
    if (a < 31) a = z;
    o.b += (a + z) / 2; o.n++; o.hb[h] += (a + z) / 2; cnt[h]++;
    if (!o.mn || a < o.mn) o.mn = a;
    if (z > o.mx) o.mx = z;
  });
  o.b = o.n ? Math.round(o.b / o.n) : 0;
  for (i = 0; i < 24; i++) if (cnt[i]) o.hb[i] = Math.round(o.hb[i] / cnt[i]);
  return o;
}

// Notte che finisce il giorno d: dalle 18 della sera prima a mezzogiorno, in blocchi di 10 minuti.
// Fasi stimate dal firmware in base al movimento. s: 0 sveglio, 1 leggero, 2 profondo
function night(d) {
  var s = new Uint8Array(108), i, best = null, a = -1, last = -1;
  function put(off) {                    // attività: 4 sonno leggero, 5 profondo
    return function (k, f, p) { var act = f.charCodeAt(p + 7) >> 5; s[k + off] = act == 5 ? 2 : act == 4 ? 1 : 0; };
  }
  // Non "24 ore fa": col cambio dell'ora si finirebbe nel giorno sbagliato
  eachBlock(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12), 18, 24, put(-108));
  eachBlock(d, 0, 12, put(36));
  // Il sonno principale è il tratto più lungo; un risveglio fino a un'ora non lo interrompe
  for (i = 0; i <= 108; i++) {
    if (i < 108 && s[i]) { if (a < 0) a = i; last = i; }
    else if (a >= 0 && (i == 108 || i - last > 6)) {
      if (!best || last - a > best.z - best.a) best = { a: a, z: last };
      a = -1;
    }
  }
  if (!best || best.z - best.a < 11) return null;        // meno di due ore: non è una notte
  best.light = best.deep = best.awake = 0;
  best.s = [].slice.call(s, best.a, best.z + 1);
  best.s.forEach(function (x) { if (x == 2) best.deep += 10; else if (x) best.light += 10; else best.awake += 10; });
  return best;
}
function nightClock(k) { return clk(new Date(2000, 0, 1, (18 + Math.floor(k / 6)) % 24, (k % 6) * 10)); }
function fmtHM(m) { return Math.floor(m / 60) + "h " + pad(m % 60); }

// Il telefono chiede i blocchi da "from" in poi, al massimo 7 giorni indietro: un messaggio per giorno
// con i byte grezzi (base64) dal primo blocco chiesto, poi la fine. Un giorno alla volta, per non riempire l'invio.
var hsT;
function healthSend(from) {
  if (hsT) clearTimeout(hsT);
  hsT = undefined;
  if (!cfg.sync || !hasHealth()) return gbSend({ t: "mwh", end: 1, off: 1 });
  var now = new Date(), d = new Date(Math.max(from || 0, now.getTime() - 7 * 86400000));
  function next() {
    hsT = undefined;
    if (d > now) return gbSend({ t: "mwh", end: 1 });
    var f = require("Storage").read("health-" + d.getFullYear() + "-" + (d.getMonth() + 1) + ".raw"),
      k = d.getHours() * 6 + Math.floor(d.getMinutes() / 10), b, n;
    if (f && f.substr(0, 7) == "HEALTH2") {
      b = f.substr(8 + 1450 * (d.getDate() - 1) + k * 10, (144 - k) * 10);
      for (n = b.length; n >= 10 && b.substr(n - 10, 2) == "\xFF\xFF"; n -= 10);   // senza i blocchi vuoti in fondo
      if (n) gbSend({ t: "mwh", y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), k: k, b: btoa(b.substr(0, n)) });
    }
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    hsT = setTimeout(next, 50);
  }
  next();
}

// I file del sistema più vecchi del mese scorso il telefono non li chiederebbe più; lo storico di ModWatch non c'è più
(function () {
  var S = require("Storage"), n = new Date(), cur = n.getFullYear() * 12 + n.getMonth();
  S.list(/^health-\d+-\d+\.raw$/).forEach(function (f) {
    var m = f.match(/(\d+)-(\d+)/);
    if (m[1] * 12 + (m[2] - 1) < cur - 1) S.erase(f);
  });
  S.erase("modwatch.days.json");
})();

// Istogramma tra y0 e y1. base: valore alla linea di fondo
function bars(v, c, y0, y1, base, line) {
  var mx = base + 1, w = 160 / v.length, i;
  for (i = 0; i < v.length; i++) mx = Math.max(mx, v[i]);
  if (line) mx = Math.max(mx, line);
  for (i = 0; i < v.length; i++) if (v[i] > base) {
    var h = Math.max(1, Math.round((y1 - y0) * (v[i] - base) / (mx - base)));
    g.setColor(c).fillRect(Math.round(8 + i * w + 1), y1 - h, Math.round(8 + (i + 1) * w) - 2, y1);
  }
  g.setColor(FG).drawLine(8, y1 + 1, 167, y1 + 1);
  if (line) { i = y1 - Math.round((y1 - y0) * (line - base) / (mx - base)); for (var x = 8; x < 168; x += 6) g.drawLine(x, i, x + 2, i); }
}

// Passi di oggi, ora per ora (lo storico è nell'app del telefono)
function openSteps() {
  var day;
  function draw() {
    appHead("steps", "Passi");
    g.setFont("6x8", 1).setFontAlign(0, 0).setColor(FG);
    if (!hasHealth()) return g.drawString(T("Manca l'app Health"), 88, 90);
    day = day || dayStats(new Date());
    g.clearRect(0, 60, 175, 120);
    bars(day.hs, accent(), 78, 144, 0);
    g.setFont("6x8", 1).setFontAlign(0, 0);
    [0, 6, 12, 18].forEach(function (h) { g.drawString(h, 12 + h * 6.67, 153); });
    g.setColor(FG).setFontMW(26).setFontAlign(0, 0).drawString(fmtNum(stepsToday()), 88, 45);
    say(T("Oggi"), 88, 67, 14);
  }
  openApp(draw, function () {}, 0, function () { goTo("steps"); });
}

// --- Pagina Sonno ------------------------------------------------
var nightMemo, nightAt = 0;             // la notte cambia piano: si ricalcola al massimo ogni 10 minuti
function drawSleep() {
  pageTitle("moon", accent(), "Sonno");
  g.setFont("6x8", 1).setFontAlign(0, 0).setColor(FG);
  if (!hasHealth()) return g.drawString(T("Manca l'app Health"), 88, 90);
  if (Date.now() - nightAt > 600000) { nightMemo = night(new Date()); nightAt = Date.now(); }
  var n = nightMemo;
  if (!n) {
    say(T("Nessun dato per stanotte"), 88, 72, 16);
    say(T("Indossalo mentre dormi"), 88, 94, 16);
  } else {
    g.setFontMW(32).drawString(fmtHM(n.light + n.deep), 88, 43);
    say(nightClock(n.a) + " - " + nightClock(n.z + 1), 88, 67, 14);
    var w = 160 / n.s.length;
    n.s.forEach(function (x, i) {
      g.setColor(x == 2 ? "#00f" : x ? "#0ff" : "#f00").fillRect(Math.round(8 + i * w), x == 2 ? 94 : x ? 86 : 78, Math.round(8 + (i + 1) * w) - 1, 106);
    });
    [["#00f", "Profondo", n.deep], ["#0ff", "Leggero", n.light], ["#f00", "Sveglio", n.awake]].forEach(function (r, i) {
      var y = 117 + i * 16;
      g.setColor(r[0]).fillRect(14, y - 4, 22, y + 4);
      g.setColor(FG).setFontAlign(-1, 0);
      say(T(r[1]), 30, y, 15, 76);
      g.setFontAlign(1, 0);
      say(fmtHM(r[2]), 162, y, 15);
    });
  }
}
PAGES.sleep = { n: "Sonno", ico: "moon", mod: "sleep", draw: drawSleep };
