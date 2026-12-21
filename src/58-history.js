// ---------------------------------------------------------------
//  STORICO di passi, battito e sonno
//  I dati li registra il sistema (app "Health"), un blocco ogni 10 minuti.
//  I giorni conclusi si riassumono una volta sola in modwatch.days.json.
// ---------------------------------------------------------------
var DAYFILE = "modwatch.days.json";
function hasHealth() { return require("Storage").read("health") !== undefined; }
function dayAgo(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
function dayKey(d) { return "d" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }

// Totali e valori ora per ora di un giorno
function dayStats(d) {
  var o = { s: 0, n: 0, b: 0, mn: 0, mx: 0, hs: [], hb: [] }, i, cnt = [];
  for (i = 0; i < 24; i++) { o.hs.push(0); o.hb.push(0); cnt.push(0); }
  if (hasHealth()) require("health").readDay(d, function (r) {
    o.s += r.steps; o.hs[r.hr] += r.steps;
    if (r.bpm > 30) {
      o.b += r.bpm; o.n++; o.hb[r.hr] += r.bpm; cnt[r.hr]++;
      if (!o.mn || r.bpmMin && r.bpmMin < o.mn) o.mn = r.bpmMin || r.bpm;
      if (r.bpmMax > o.mx) o.mx = r.bpmMax;
    }
  });
  o.b = o.n ? Math.round(o.b / o.n) : 0;
  for (i = 0; i < 24; i++) if (cnt[i]) o.hb[i] = Math.round(o.hb[i] / cnt[i]);
  return o;
}

// Notte che finisce il giorno d: dalle 18 della sera prima a mezzogiorno, in blocchi di 10 minuti.
// Fasi stimate dal firmware in base al movimento. s: 0 sveglio, 1 leggero, 2 profondo
function night(d) {
  var s = [], i, best = null, a = -1, last = -1;
  for (i = 0; i < 108; i++) s.push(0);
  if (!hasHealth()) return null;
  var prev = new Date(d.getTime() - 86400000);
  function put(off) {
    return function (r) {
      var k = (r.hr + off) * 6 + r.min / 10;
      if (k >= 0 && k < 108) s[k] = r.activity == "DEEP_SLEEP" ? 2 : r.activity == "LIGHT_SLEEP" ? 1 : 0;
    };
  }
  require("health").readDay(prev, put(-18));
  require("health").readDay(d, put(6));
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
  best.s = s.slice(best.a, best.z + 1);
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
