// ---------------------------------------------------------------
//  STORICO di passi, battito e sonno
//  I dati li registra il sistema (app "Health"), un blocco ogni 10 minuti.
//  I giorni conclusi si riassumono una volta sola in modwatch.days.json.
// ---------------------------------------------------------------
var DAYFILE = "modwatch.days.json";
function hasHealth() { return require("Storage").read("health") !== undefined; }
function dayAgo(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
function dayKey(d) { return "d" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }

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
  eachBlock(new Date(d.getTime() - 86400000), 18, 24, put(-108));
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

// Riassunto di un giorno: [passi, battito medio, minimo, massimo, minuti di sonno]
function daySum(d, cache) {
  var k = dayKey(d), today = k == dayKey(new Date());
  if (!today && cache[k]) return cache[k];
  var o = dayStats(d), n = night(d);
  var r = [today ? stepsToday() : o.s, o.b, o.mn, o.mx, n ? n.light + n.deep : 0];
  if (!today) { cache[k] = r; cache.dirty = 1; }
  return r;
}
function lastWeek() {
  var cache = require("Storage").readJSON(DAYFILE, 1) || {}, out = [], i, keep = {};
  for (i = 6; i >= 0; i--) out.push({ d: dayAgo(i), v: daySum(dayAgo(i), cache) });
  if (cache.dirty) {
    for (i = 13; i > 0; i--) if (cache[dayKey(dayAgo(i))]) keep[dayKey(dayAgo(i))] = cache[dayKey(dayAgo(i))];
    require("Storage").writeJSON(DAYFILE, keep);
  }
  return out;
}

// Prepara in sottofondo i giorni conclusi, uno alla volta, così lo storico si apre subito
Bangle.on("health", function () {
  if (!hasHealth()) return;
  var cache = require("Storage").readJSON(DAYFILE, 1) || {};
  for (var i = 1; i < 7; i++) if (!cache[dayKey(dayAgo(i))]) {
    daySum(dayAgo(i), cache);
    delete cache.dirty;
    require("Storage").writeJSON(DAYFILE, cache);
    return;
  }
});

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

// kind: "steps", "hr", "sleep". Un tocco alterna oggi e ultimi 7 giorni
function openHist(kind, pageName) {
  var week = kind == "sleep", data, day;
  function draw() {
    appHead(kind == "hr" ? "heart" : kind == "sleep" ? "moon" : "steps", kind == "hr" ? "Battito" : kind == "sleep" ? "Sonno" : "Passi");
    g.setFont("6x8", 1).setFontAlign(0, 0).setColor(FG);
    if (!hasHealth()) return g.drawString(T("Manca l'app Health"), 88, 90);
    if (week && !data || !week && !day) { g.drawString(T("Calcolo..."), 88, 90); g.flip(); }
    var c = kind == "hr" ? "#f00" : accent(), txt = "--", sub;
    if (week) {
      data = data || lastWeek();
      var k = kind == "hr" ? 1 : kind == "sleep" ? 4 : 0, v = data.map(function (x) { return x.v[k]; }), n = 0, s = 0;
      v.forEach(function (x) { if (x) { n++; s += x; } });
      if (n) txt = kind == "steps" ? fmtNum(Math.round(s / n)) : kind == "sleep" ? fmtHM(Math.round(s / n)) : String(Math.round(s / n));
      sub = T("Media di 7 giorni");
      g.clearRect(0, 60, 175, 120);
      bars(v, c, 74, 144, kind == "hr" ? 40 : 0, kind == "steps" ? cfg.goal : 0);
      g.setFont("6x8", 1).setFontAlign(0, 0);
      data.forEach(function (x, i) { g.drawString(GIORNI[x.d.getDay()].substr(0, 2), 19 + i * 22.8, 153); });
    } else {
      day = day || dayStats(new Date());
      txt = kind == "steps" ? fmtNum(stepsToday()) : day.b ? String(day.b) : "--";
      sub = kind == "steps" ? T("Oggi") : T("Media di oggi") + (day.mn ? "  " + day.mn + "-" + day.mx : "");
      g.clearRect(0, 60, 175, 120);
      bars(kind == "steps" ? day.hs : day.hb, c, 74, 144, kind == "hr" ? 40 : 0);
      g.setFont("6x8", 1).setFontAlign(0, 0);
      [0, 6, 12, 18].forEach(function (h) { g.drawString(h, 12 + h * 6.67, 153); });
    }
    g.setColor(FG).setFont("Vector", 26).setFontAlign(0, 0).drawString(txt, 88, 47);
    g.setFont("6x8", 1).drawString(sub, 88, 65);
    if (kind != "sleep") g.setColor(accent()).drawString(T(week ? "Tocca: oggi" : "Tocca: 7 giorni"), 88, 168);
  }
  openApp(draw, function () { if (kind != "sleep") week = !week; }, 0, function () { buildPages(); goPage(Math.max(0, pages.indexOf(pageName))); });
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
    g.drawString(T("Nessun dato per stanotte"), 88, 76);
    g.drawString(T("Indossalo mentre dormi"), 88, 92);
  } else {
    g.setFont("Vector", 34).drawString(fmtHM(n.light + n.deep), 88, 50);
    g.setFont("6x8", 1).drawString(nightClock(n.a) + " - " + nightClock(n.z + 1), 88, 74);
    var w = 160 / n.s.length;
    n.s.forEach(function (x, i) {
      g.setColor(x == 2 ? "#00f" : x ? "#0ff" : "#f00").fillRect(Math.round(8 + i * w), x == 2 ? 104 : x ? 94 : 84, Math.round(8 + (i + 1) * w) - 1, 118);
    });
    [["#00f", "Profondo", n.deep], ["#0ff", "Leggero", n.light], ["#f00", "Sveglio", n.awake]].forEach(function (r, i) {
      var y = 127 + i * 11;
      g.setColor(r[0]).fillRect(20, y - 3, 26, y + 3);
      g.setColor(FG).setFontAlign(-1, 0).drawString(T(r[1]), 34, y).setFontAlign(1, 0).drawString(fmtHM(r[2]), 156, y);
    });
  }
  g.setColor(accent()).setFontAlign(0, 0).drawString(T("Tocca: 7 giorni"), 88, 161);
}
