// ---------------------------------------------------------------
//  LISTE (menu disegnati da noi, al posto di quelli di sistema)
//  Stesso formato di E.showMenu: { "": {title, icon, back, btn}, "Voce": funzione | {value, ...} }
//  In più: {sub: funzione} sottomenu, {value, choices: [...]} scelta, {radio, act} voce con pallino, {btn: 1, act} pulsante, {ico, act} app con icona grande.
//  Le voci si scrivono in italiano: la traduzione (T) avviene qui. raw: 1 = non tradurre
//  - trascina su/giù per scorrere, tocca una voce per attivarla
//  - swipe a destra: indietro (a sinistra: next, se c'è), tasto: quadrante
// ---------------------------------------------------------------
var LO = {};                          // posizione di scorrimento dei menu superiori
var L = null, LY0 = 32, LRH = 48;   // 3 voci visibili: righe alte, facili da toccare

function showList(m) {
  var t = m[""] || {};
  var l = { m: m, title: t.title || "", icon: t.icon, back: t.back || showClock, next: t.next || (t.back === goApps && appFrom !== undefined ? function () { goPage(appFrom + 1); } : undefined), off: LO[t.title] || Math.max(0, ((t.sel || 0) - 1) * LRH), maxOff: 0,
        closeUD: t.closeUD, dr: 0, atTop: 1, atBot: 1,
        keys: Object.keys(m).filter(function (k) { return k !== ""; }) };
  screen(t.mode || "menu", {
    btn: t.btn || showClock,
    drag: function (e) {
      if (!L) return;
      if (!L.dr) { L.dr = 1; L.atTop = L.off <= 0; L.atBot = L.off >= L.maxOff; }
      if (e.dy) { L.off -= e.dy; listDirty(); }
      if (!e.b) L.dr = 0;
    },
    swipe: function (lr, ud) {
      if (!L) return;
      if (lr > 0) listBack();
      else if (lr < 0) { if (L.next) { delete LO[L.title]; L.next(); } }
      // chiusura con la gesture opposta a quella di apertura, solo se la lista è già al bordo
      else if (ud && ud == L.closeUD && (ud > 0 ? L.atTop : L.atBot)) showClock();
    },
    touch: function (n, e) { if (L && e && e.y >= LY0) tapList(e.y); }
  });
  L = l;
  drawList();
}

// Durante il trascinamento gli eventi arrivano più in fretta del disegno: si disegna una volta sola
var listQ;
function listDirty() {
  if (!listQ) listQ = setTimeout(function () {
    listQ = undefined;
    if (!L) return;
    L.off = Math.max(0, Math.min(L.maxOff, L.off));
    var dy = L.drawn - L.off;
    if (!dy) return;
    L.drawn = L.off;
    scrollArea(LY0, dy, drawRows);
    scrollBar(LY0, L.off, L.maxOff);
  }, 0);
}
function listBack() { var b = L.back; delete LO[L.title]; b(); }

function drawList() {
  if (!L) return;
  FG = g.theme.fg; BG = g.theme.bg;
  L.maxOff = Math.max(0, L.keys.length * LRH - (176 - LY0));
  L.off = Math.max(0, Math.min(L.maxOff, L.off));
  L.drawn = L.off;
  L.c = [];                                             // testi e misure delle righe, calcolati una volta
  g.reset().clear();
  g.setClipRect(0, LY0, 170, 175);
  drawRows(LY0, 175);
  g.setClipRect(0, 0, 175, 175);
  scrollBar(LY0, L.off, L.maxOff);
  pageTitle(L.icon, FG, L.title);
  g.setColor(accent()).drawLine(8, LY0 - 3, 167, LY0 - 3);
}

// Prepara una riga: testo tradotto e accorciato, valore, grandezza del carattere
function rowInfo(i) {
  var k = L.keys[i], it = L.m[k], v = "", fs = it.ico ? 24 : 18, app = it.app !== undefined, x = app ? 42 : it.ico ? 56 : 8;
  if (it.txt) k = it.txt; else if (!it.raw) k = T(k);
  if (it.choices) v = T(it.choices[it.value]);
  else if (typeof it == "object" && it.value !== undefined) v = T(it.format ? it.format(it.value) : String(it.value));
  g.setFontMW(fs);
  var w = 166 - x - (v ? g.stringWidth(v) + 8 : it.sub || it.act && !it.ico ? 22 : 0);
  if (app) k = fit(k, w);
  else while (fs > 11 && g.stringWidth(k) > w) g.setFontMW(--fs);
  if (app) { g.setFontMW(13); v = fit(it.note, it.dot ? 112 : 124); }
  return { k: k, v: v, fs: fs, x: x, app: app, it: it };
}

// Disegna le righe che toccano la striscia y0-y1
function drawRows(y0, y1) {
  var i = Math.max(0, Math.floor((y0 - LY0 + L.off) / LRH)), end = Math.min(L.keys.length - 1, Math.floor((y1 - LY0 + L.off) / LRH));
  for (; i <= end; i++) {
    var y = LY0 + i * LRH - L.off, r = L.c[i] || (L.c[i] = rowInfo(i)), it = r.it;
    if (it.btn) {                                       // pulsante rosso
      g.setColor("#f00").fillRect({ x: 14, y: y + 7, x2: 161, y2: y + 40, r: 8 })
       .setColor("#fff").setFontMW(r.fs).setFontAlign(0, 0).drawString(r.k, 88, y + 25);
      continue;
    }
    if (r.app) {                                        // notifica: icona, testo grande, riga piccola
      appIcon(it.app, 7, y + 10, r);
      g.setColor(FG).setFontMW(13).setFontAlign(-1, 0).drawString(r.v, r.x, y + 37);
    }
    if (it.ico) {                                       // app: icona in un cerchio pieno
      var bg = BG, a = accent();
      g.setColor(a).fillCircle(28, y + 23, 19);
      BG = a; icon(it.ico, 20, y + 15, bg); BG = bg;    // i vuoti dell'icona prendono il colore del cerchio
    }
    g.setColor(FG).setFontMW(r.fs).setFontAlign(-1, 0).drawString(r.k, r.x, r.app ? y + 17 : y + 24)
     .drawLine(8, y + 47, 167, y + 47);
    if (r.v && !r.app) g.setColor(accent()).setFontMW(18).setFontAlign(1, 0).drawString(r.v, 167, y + 24);
    else if (it.dot) g.setColor(accent()).fillCircle(161, y + 24, 5);      // da leggere
    else if (it.sub) g.setColor(accent()).drawPoly([158, y + 17, 165, y + 24, 158, y + 31]).drawPoly([159, y + 17, 166, y + 24, 159, y + 31]);
    else if (it.act && !it.ico) {
      g.setColor(it.radio ? accent() : FG).drawCircle(160, y + 24, 7);
      if (it.radio) g.fillCircle(160, y + 24, 4);
    }
  }
}

function tapList(y) {
  var k = L.keys[Math.floor((y - LY0 + L.off) / LRH)];
  if (k === undefined) return;
  var it = L.m[k];
  LO[L.title] = L.off;
  if (typeof it == "function") it();
  else if (it.sub) it.sub();
  else if (it.act) it.act();
  else if (it.choices) showChoice(k, it);
  else if (typeof it.value == "boolean") {
    it.value = !it.value;
    haptic("tick");
    if (it.onchange) it.onchange(it.value);
    drawList();
  } else showNumEdit(k, it);
}

// Scelta tra più valori: elenco con pallini, un tocco sceglie e torna indietro
function showChoice(k, it) {
  var prev = L, m = { "": { title: k, sel: it.value, back: function () { showList(prev.m); } } };
  it.choices.forEach(function (c, i) {
    m[c] = { radio: i == it.value, act: function () {
      it.value = i;
      haptic("tick");
      delete LO[k];
      if (it.onchange) it.onchange(i);
      showList(prev.m);
    } };
  });
  showList(m);
}

// Chiede conferma prima di cancellare qualcosa
function ask(title, act, back) {
  showList({
    "": { title: title, back: back },
    "Sì, cancella": { btn: 1, act: function () { haptic("stop"); act(); } },
    "No": back
  });
}

// Modifica di un valore numerico: - a sinistra, + a destra (tenendo premuto va veloce), OK in basso.
// it.live(v): prova il valore mentre lo si sceglie; senza v, uscendo, torna com'era
function showNumEdit(k, it) {
  var v = it.value, prev = L;
  function num() {
    g.reset().clearRect(42, 60, 134, 118);
    g.setColor(FG).setFontAlign(0, 0);
    say(it.format ? it.format(v) : String(v), 88, 90, 34, 90);
    if (it.live) it.live(v);
  }
  function step(d) {
    v += d * (it.step || 1);
    if (v > it.max) v = it.wrap ? it.min : it.max;
    if (v < it.min) v = it.wrap ? it.max : it.min;
    num();
  }
  function done() {
    it.value = v;
    haptic("tick");
    showList(prev.m);
    if (it.onchange) it.onchange(v);
  }
  var h = holder(function (x, y) { return y > 134 || y < LY0 ? 0 : x < 60 ? -1 : x > 116 ? 1 : 0; }, step);
  screen("menu", {
    drag: h.drag, close: function () { h.close(); if (it.live) it.live(); },
    swipe: function (lr) { if (lr > 0) done(); },
    touch: function (n, e) { if (e && !h.tap(e.x, e.y) && e.y > 134) done(); }
  });
  appHead(null, k);
  g.setColor(accent()).setFontMW(40).setFontAlign(0, 0).drawString("-", 20, 90).drawString("+", 156, 90);
  btns("OK");
  num();
}
