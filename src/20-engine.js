// ---------------------------------------------------------------
//  MOTORE DI DISEGNO
//  Questo file è usato anche dall'editor sul telefono (web/), che
//  fornisce un proprio "g": l'anteprima usa quindi lo stesso codice.
// ---------------------------------------------------------------
// Carattere di tutto l'orologio: quello scelto dal telefono (mwfont.json, mwfont.<h> e mwfont.<h>w nella
// memoria dei file: non occupa RAM), altrimenti Vector. Di un font si usa la grandezza più grande che non supera h.
// L'editor sul telefono non ha require né Graphics: lì resta Vector.
var FONT = typeof require == "function" && require("Storage").readJSON("mwfont.json", 1), FONTC = {};
// Un font incompleto (scrittura interrotta) non deve rompere le schermate: si torna a Vector
if (FONT && !(Array.isArray(FONT.sizes) && FONT.sizes.length && FONT.sizes.every(function (s) {
  return require("Storage").read("mwfont." + s) !== undefined && require("Storage").read("mwfont." + s + "w") !== undefined;
}))) FONT = null;
if (typeof Graphics != "undefined") Graphics.prototype.setFontMW = function (h) {
  if (!FONT) return this.setFont("Vector", h);
  var a = FONT.sizes, s = a[0], i, c;
  for (i = 0; i < a.length; i++) if (a[i] <= h) s = a[i];
  c = FONTC[s] || (FONTC[s] = [require("Storage").read("mwfont." + s), require("Storage").read("mwfont." + s + "w")]);
  return this.setFontCustom(c[0], 32, c[1], s);
};
function fmtTime(f, d) {
  var H = d.getHours();
  return f.replace("HH", pad(cfg.h12 ? H % 12 || 12 : H)).replace("hh", pad(H % 12 || 12))
          .replace("MM", pad(d.getMinutes())).replace("A", H < 12 ? "AM" : "PM");
}
function fmtDate(f, d) {
  return f.replace("DDD", GIORNI[d.getDay()].toUpperCase())
          .replace("ddd", GIORNI[d.getDay()])
          .replace("dd", pad(d.getDate()))
          .replace("mmm", MESI[d.getMonth()])
          .replace("mo", pad(d.getMonth() + 1));
}

function col(c) {
  if (!c || c == "fg") return FG;
  if (c == "bg") return BG;
  if (c == "acc") return accent();
  return c;
}

// Icone 16x16 disegnate con primitive (x,y = angolo in alto a sinistra)
// (tabella di funzioni invece di uno switch: sull'orologio è molto più veloce)
var ICONS = {
  heart: function (x, y, c) {
    g.fillCircle(x + 5, y + 6, 4).fillCircle(x + 11, y + 6, 4)
     .fillPoly([x + 1, y + 8, x + 15, y + 8, x + 8, y + 15]);
  },
  flame: function (x, y, c) {
    g.fillPoly([x + 8, y, x + 14, y + 8, x + 13, y + 13, x + 8, y + 16,
                x + 3, y + 13, x + 2, y + 8, x + 5, y + 4, x + 6, y + 9]);
  },
  steps: function (x, y, c) {
    g.fillEllipse(x + 1, y + 1, x + 6, y + 11).fillEllipse(x + 9, y + 4, x + 14, y + 14);
  },
  pin: function (x, y, c) {
    g.fillCircle(x + 8, y + 6, 6).fillPoly([x + 3, y + 9, x + 13, y + 9, x + 8, y + 16]);
    g.setColor(BG).fillCircle(x + 8, y + 6, 2);
  },
  bolt: function (x, y, c) {
    g.fillPoly([x + 10, y, x + 3, y + 9, x + 8, y + 9, x + 6, y + 16, x + 13, y + 6, x + 8, y + 6]);
  },
  cloud: function (x, y, c) {
    g.fillCircle(x + 5, y + 10, 4).fillCircle(x + 9, y + 7, 5).fillCircle(x + 12, y + 11, 3).fillRect(x + 5, y + 10, x + 12, y + 14);
  },
  moon: function (x, y, c) {
    g.fillCircle(x + 7, y + 8, 7).setColor(BG).fillCircle(x + 11, y + 6, 6);
  },
  note: function (x, y, c) {
    g.fillRect(x + 5, y + 1, x + 6, y + 12).fillRect(x + 13, y, x + 14, y + 11).fillRect(x + 5, y, x + 14, y + 3)
     .fillCircle(x + 4, y + 12, 3).fillCircle(x + 12, y + 11, 3);
  },
  phone: function (x, y, c) {
    g.fillRect(x + 4, y, x + 12, y + 16).setColor(BG).fillRect(x + 5, y + 2, x + 11, y + 12).setColor(c).fillRect(x + 8, y + 14, x + 8, y + 14);
  },
  bt: function (x, y, c) {
    g.drawLine(x + 4, y + 4, x + 12, y + 12).drawLine(x + 12, y + 12, x + 8, y + 16)
     .drawLine(x + 8, y + 16, x + 8, y).drawLine(x + 8, y, x + 12, y + 4)
     .drawLine(x + 12, y + 4, x + 4, y + 12);
  },
  goal: function (x, y, c) {
    g.drawCircle(x + 8, y + 8, 7).fillCircle(x + 8, y + 8, 3);
  },
  gear: function (x, y, c) {
    drawGear(x + 8, y + 8, 8, c);
  },
  timer: function (x, y, c) { // clessidra
    g.fillPoly([x + 3, y + 1, x + 13, y + 1, x + 8, y + 8]).fillPoly([x + 8, y + 8, x + 13, y + 15, x + 3, y + 15]);
    g.drawLine(x + 2, y, x + 14, y).drawLine(x + 2, y + 15, x + 14, y + 15);
  },
  stopwatch: function (x, y, c) { // cronometro
    g.drawCircle(x + 8, y + 9, 6).drawCircle(x + 8, y + 9, 7).fillRect(x + 6, y, x + 10, y + 1)
     .drawLine(x + 8, y + 9, x + 8, y + 4).drawLine(x + 8, y + 9, x + 11, y + 9);
  },
  bell: function (x, y, c) { // campanella
    g.fillCircle(x + 8, y + 7, 5).fillRect(x + 3, y + 7, x + 13, y + 12)
     .fillRect(x + 1, y + 12, x + 15, y + 13).fillCircle(x + 8, y + 15, 2).fillRect(x + 7, y, x + 9, y + 2);
  },
  list: function (x, y, c) { // storico
    g.fillRect(x + 1, y + 2, x + 15, y + 3).fillRect(x + 1, y + 7, x + 15, y + 8).fillRect(x + 1, y + 12, x + 15, y + 13);
  },
  card: function (x, y, c) { // carta
    g.drawRect(x, y + 3, x + 15, y + 13).fillRect(x, y + 5, x + 15, y + 7);
  }
};
function icon(n, x, y, c) { g.setColor(c); if (ICONS[n]) ICONS[n](x, y, c); }

// Ingranaggio: corpo + 4 barre incrociate (8 denti) + foro. Niente seni e coseni: sull'orologio sono lenti
function drawGear(cx, cy, r, c) {
  var w = Math.max(1, Math.round(r * 0.2)), a = (r + w) * 0.707, b = (r - w) * 0.707;
  g.setColor(c).fillCircle(cx, cy, Math.round(r * 0.72))
   .fillRect(cx - r, cy - w, cx + r, cy + w).fillRect(cx - w, cy - r, cx + w, cy + r)
   .fillPoly([cx + a, cy + b, cx + b, cy + a, cx - a, cy - b, cx - b, cy - a])
   .fillPoly([cx - a, cy + b, cx - b, cy + a, cx + a, cy - b, cx + b, cy - a])
   .setColor(BG).fillCircle(cx, cy, Math.max(1, Math.round(r * 0.3)));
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

// Cifre digitali a segmenti, squadrate (f: "lcd" negli elementi del quadrante): le disegna il quadrante,
// non il font scelto. h come la grandezza del carattere, y il centro, a l'allineamento (-1, 0, 1).
// Le lettere, se ci sono, usano il font normale.
var SEG = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg" };
// Un tratto delle cifre digitali con gli angoli k smussati: 1 in alto a sinistra, 2 in alto a destra, 4 in basso a destra, 8 in basso a sinistra
function lcdBar(x1, y1, x2, y2, k) {
  if (!k) return g.fillRect(x1, y1, x2, y2);
  var b = Math.max(1, Math.round((Math.min(x2 - x1, y2 - y1) + 1) / 3));
  x2++; y2++;                                                // fillPoly non accende il bordo destro e quello in basso
  g.fillPoly([].concat(k & 1 ? [x1, y1 + b, x1 + b, y1] : [x1, y1], k & 2 ? [x2 - b, y1, x2, y1 + b] : [x2, y1],
                       k & 4 ? [x2, y2 - b, x2 - b, y2] : [x2, y2], k & 8 ? [x1 + b, y2, x1, y2 - b] : [x1, y2]));
}
function lcdSizes(h) { var w = Math.round(h * 0.55); return { w: w, t: Math.max(2, Math.round(w * 0.27)), gap: Math.max(2, Math.round(h * 0.1)) }; }
function lcdWidth(s, h) {
  var z = lcdSizes(h), i, ch, tot = 0;
  g.setFontMW(h);
  for (i = 0; i < s.length; i++) { ch = s[i]; tot += (SEG[ch] ? z.w : ch == ":" ? z.t : ch == " " ? z.w / 2 : g.stringWidth(ch)) + (i ? z.gap : 0); }
  return tot;
}
function drawLCD(s, x, y, h, a, c) {
  var H = Math.round(h * 0.9), z = lcdSizes(h), w = z.w, t = z.t, gap = z.gap, i, ch, X, tot = lcdWidth(s, h), top = Math.round(y - H / 2), m = top + Math.round((H - t) / 2), sg;
  g.setColor(c).setFontMW(h).setFontAlign(-1, 0);
  function cw(ch) { return SEG[ch] ? w : ch == ":" ? t : ch == " " ? w / 2 : g.stringWidth(ch); }
  X = a < 0 ? x : a > 0 ? x - tot : Math.round(x - tot / 2);
  for (i = 0; i < s.length; i++) {
    ch = s[i]; sg = SEG[ch];
    if (ch == "1") {
      // come sul Bip: bandierina lunga in alto, asta verso il centro, piede largo quanto la cifra
      var sx = X + Math.round(w * 0.33);
      lcdBar(sx, top, sx + t - 1, top + H - 1, 2);
      lcdBar(X + Math.round(w * 0.05), top, sx - 1, top + t - 1, 9);
      lcdBar(X, top + H - t, X + w - 1, top + H - 1, 15);
    } else if (sg) {
      // come sul Bip nessun angolo esterno è a 90 gradi: le estremità libere finiscono a punta,
      // gli angoli dove due tratti si incontrano sono smussati fuori e netti dentro
      var A = sg.indexOf("a") >= 0, B = sg.indexOf("b") >= 0, C = sg.indexOf("c") >= 0, D = sg.indexOf("d") >= 0,
          E = sg.indexOf("e") >= 0, F = sg.indexOf("f") >= 0, G = sg.indexOf("g") >= 0, R = X + w - 1, Y = top + H - 1;
      if (A) lcdBar(X, top, R, top + t - 1, (F ? 1 : 9) | (B ? 2 : 6));
      if (D) lcdBar(X, Y - t + 1, R, Y, (E ? 8 : 9) | (C ? 4 : 6));
      if (G) lcdBar(X, m, R, m + t - 1, (F && E ? 0 : F ? 8 : E ? 1 : 9) | (B && C ? 0 : B ? 4 : C ? 2 : 6));
      if (F) lcdBar(X, top, X + t - 1, m + t - 1, (A ? 1 : 3) | (E ? 0 : G ? 8 : 12));
      if (E) lcdBar(X, m, X + t - 1, Y, (F ? 0 : G ? 1 : 3) | (D ? 8 : 12));
      if (B) lcdBar(R - t + 1, top, R, m + t - 1, (A ? 2 : 3) | (C ? 0 : G ? 4 : 12));
      if (C) lcdBar(R - t + 1, m, R, Y, (B ? 0 : G ? 2 : 3) | (D ? 4 : 12));
    } else if (ch == ":") {
      g.fillRect(X, top + Math.round(H * 0.28), X + t - 1, top + Math.round(H * 0.28) + t - 1)
       .fillRect(X, top + Math.round(H * 0.72) - t, X + t - 1, top + Math.round(H * 0.72) - 1);
    } else if (ch != " ") g.drawString(ch, X, y);
    X += cw(ch) + gap;
  }
}

// Un disegnatore per ogni tipo di elemento. c: colore già risolto
var ITEMS = {
  time: function (it, c, d) {
    if (it.f == "lcd") return drawLCD(fmtTime(it.fmt || "HH:MM", d), it.x, it.y, it.s || 40, it.a || 0, c);
    g.setColor(c).setFontMW(it.s || 40).setFontAlign(it.a || 0, 0)
     .drawString(fmtTime(it.fmt || "HH:MM", d), it.x, it.y);
  },
  date: function (it, c, d) {
    var s = fmtDate(it.fmt || "dd/mo", d);
    g.setColor(c).setFontMW(it.s || 16).setFontAlign(it.a || 0, 0).drawString(s, it.x, it.y);
    // b: grassetto, ripassato un punto più a sinistra (il bordo destro di un testo allineato a destra resta lì)
    if (it.b) g.drawString(s, it.x - 1, it.y);
  },
  text: function (it, c, d) {
    g.setColor(c).setFontMW(it.s || 14).setFontAlign(it.a || 0, 0)
     .drawString(it.k ? val(it.k) : it.v, it.x, it.y);
  },
  stat: function (it, c, d) {
    var v, tx;
    tx = it.x + (it.i ? 20 : 0); v = val(it.k);
    if (it.i) icon(it.i, it.x, it.y, c);
    g.setColor(col(it.tc)).setFontMW(it.s || 18).setFontAlign(-1, 0).drawString(v, tx, it.y + 8);
    if (it.u) { tx += g.stringWidth(v) + 3; g.setFont("6x8", 1).drawString(it.u, tx, it.y + 11); }
  },
  tile: function (it, c, d) {
    var tx;
    tx = it.x + it.w / 2;
    g.setColor(c).setFont("6x8", 1).setFontAlign(0, 0).drawString(it.l, tx, it.y + 16);
    g.setFontMW(it.s || 22).drawString(val(it.k), tx, it.y + 40);
    if (it.bar) {
      var bx = it.x + 8, bw = it.w - 16;
      g.setColor(FG).drawRect(bx, it.y + 56, bx + bw, it.y + 61);
      g.setColor(c).fillRect(bx + 1, it.y + 57, bx + 1 + Math.round((bw - 2) * pct(it.k)), it.y + 60);
    }
  },
  rings: function (it, c, d) {
    if (!modOn(it.k[0])) return;
    it.k.forEach(function (k, j) { arc(it.x, it.y, it.r - j * (it.w + 3), it.w, pct(k), col(it.c[j])); });
  },
  circle: function (it, c, d) {
    g.setColor(c).fillCircle(it.x, it.y, it.r);
    var tc = col(it.tc || "#fff");
    if (it.i && !it.k) icon(it.i, it.x - 8, it.y - 8, tc);
    else if (it.i) {
      icon(it.i, it.x - 8, it.y - 15, tc);
      g.setColor(tc).setFont("6x8", 1).setFontAlign(0, 0).drawString(val(it.k), it.x, it.y + 9);
    } else {
      if (it.l) g.setColor(tc).setFont("6x8", 1).setFontAlign(0, 0).drawString(it.l, it.x, it.y - 7);
      g.setColor(tc).setFontMW(14).setFontAlign(0, 0).drawString(val(it.k), it.x, it.y + (it.l ? 7 : 0));
    }
  },
  // Percentuale dentro la batteria (p: 0 per toglierla), con sotto una barretta del livello
  battery: function (it, c, d) {
    var b = E.getBattery(), num = it.p !== 0, w = Math.max(it.w || 26, num ? 24 : 10), h = num ? 14 : 10, chg = Bangle.isCharging(),
        x = Math.min(it.x, 173 - w), y = it.y, m = x + w / 2, top = num ? y + 10 : y + 2;
    g.setColor(c).drawRect(x, y, x + w, y + h).fillRect(x + w + 1, y + 4, x + w + 2, y + h - 4);
    g.setColor(chg ? "#0f0" : b < 20 ? "#f00" : c).fillRect(x + 2, top, x + 2 + Math.round((w - 4) * b / 100), y + h - 2);
    if (num) g.setColor(b < 20 && !chg ? "#f00" : FG).setFont("6x8", 1).setFontAlign(0, -1).drawString(b, m + (chg && b < 100 ? 4 : 1), y + 2);
    if (!chg || num && b > 99) return;                  // in carica: fulmine
    var cx = num ? x + 5 : m, cy = y + 5;
    if (!num) g.setColor(BG).fillRect(cx - 4, y + 1, cx + 4, y + h - 1);
    g.setColor("#ff0").fillPoly([cx + 2, cy - 4, cx - 3, cy + 1, cx, cy + 1, cx - 2, cy + 5, cx + 3, cy - 1, cx, cy - 1]);
  },
  bt: function (it, c, d) {
    // collegato: icona piena nel colore dell'elemento
    // attivo ma non collegato: icona rossa barrata
    // spento: niente
    var bs = btState();
    if (bs == 2) icon("bt", it.x, it.y, c);
    else if (bs == 1) {
      icon("bt", it.x, it.y, "#f00");
      g.setColor("#f00").drawLine(it.x, it.y + 15, it.x + 15, it.y).drawLine(it.x + 1, it.y + 15, it.x + 16, it.y);
    }
  },
  // Non disturbare, timer e sveglia: solo quelli attivi, uno accanto all'altro
  status: function (it, c, d) {
    activeStates().slice(0, it.n || 3).forEach(function (n, i) { icon(n, it.x + i * 18, it.y, c); });
  },
  line: function (it, c, d) {
    g.setColor(c).drawLine(it.x, it.y, it.x2, it.y2);
  },
  rect: function (it, c, d) {
    g.setColor(c).drawRect(it.x, it.y, it.x + it.w, it.y + it.h);
  },
  dial: function (it, c, d) {
    var i;
    for (i = 0; i < 12; i++) {
      var a = i * Math.PI / 6, s = Math.sin(a), co = Math.cos(a), r1 = i % 3 ? it.r - 9 : it.r - 19;
      g.setColor(i % 3 ? FG : c).drawLine(it.x + s * r1, it.y - co * r1, it.x + s * it.r, it.y - co * it.r);
      if (!(i % 3)) g.drawLine(it.x + s * r1 + 1, it.y - co * r1 + 1, it.x + s * it.r + 1, it.y - co * it.r + 1);
    }
  },
  hands: function (it, c, d) {
    var m = d.getMinutes(), hh = d.getHours() % 12 + m / 60, L = it.r || 70;
    hand(it.x, it.y, hh * Math.PI / 6, L * 0.63, 5, FG);
    hand(it.x, it.y, m * Math.PI / 30, L, 3, c);
    g.setColor(FG).fillCircle(it.x, it.y, 5);
    g.setColor(BG).fillCircle(it.x, it.y, 2);
  }
};
function drawItem(it, d) {
  if (typeof it.k == "string" && !modOn(it.k)) return;
  if (ITEMS[it.t]) ITEMS[it.t](it, col(it.c), d);
}

// Disegna un quadrante intero. Un elemento difettoso viene saltato, non blocca l'orologio.
function drawFace(f, d) {
  g.reset();
  BG = "#000";                      // quadrante: sempre nero puro
  FG = f.fg || "#fff";
  g.setBgColor(BG).clear();
  f.items.forEach(function (it) { try { drawItem(it, d); } catch (e) { print("Quadrante:", e); } });
}
