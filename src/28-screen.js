// ---------------------------------------------------------------
//  SCHERMATE: l'unico modo per cambiarle è screen()
//  Così ciò che una schermata lascia acceso (timer, torcia, suoneria)
//  viene sempre spento, comunque se ne esca.
// ---------------------------------------------------------------
var UI = {}, awakeIv, appTimer, appDraw;

// Chiude la schermata attuale
function leave() {
  var c = UI.close;
  UI = {}; L = null;
  if (awakeIv) clearInterval(awakeIv);
  if (appTimer) clearInterval(appTimer);
  awakeIv = appTimer = appDraw = undefined;
  if (c) c();
}
// m: nome (var mode). o: { btn, touch, swipe, drag } come Bangle.setUI, e in più:
//   close  funzione chiamata uscendo
//   stay   resta anche quando lo schermo si blocca
//   busy   nessun'altra schermata può interromperla (sveglia, chiamata)
//   awake  secondi per cui tenere sbloccato e illuminato: bloccato, l'orologio ignora i tocchi
function screen(m, o) {
  leave();
  mode = m; UI = o;
  FG = g.theme.fg; BG = g.theme.bg;
  o.mode = "custom";
  if (!o.btn) o.btn = showClock;
  if (o.awake) keepAwake(o.awake);
  Bangle.setUI(o);
}
function keepAwake(sec) {
  function on() { Bangle.setLocked(false); Bangle.setLCDPower(1); }
  if (awakeIv) clearInterval(awakeIv);
  on();
  awakeIv = setInterval(function () {
    if ((sec -= 4) > 0) return on();
    clearInterval(awakeIv);
    awakeIv = undefined;
  }, 4000);
}
// A casa, ma prima ciò che aspettava la fine di una schermata non interrompibile (sveglia, timer, chiamata)
function goHome() { if (ringQ.length || callNow) nextRing(); else if (sport) backToSport(); else showClock(); }

// App a schermo intero. Tasto: quadrante. Swipe a destra: back (di serie la pagina App).
// ms: ogni quanto aggiornare (0 mai). o: altre voci per screen()
function openApp(draw, touch, ms, back, o) {
  screen("app", Object.assign({
    swipe: function (lr) { if (lr > 0) (back || goApps)(); else if (lr < 0 && appFrom !== undefined && !back) goPage(appFrom + 1); },
    touch: function (n, e) { if (e) { touch(e.x, e.y); if (appDraw) appDraw(); } }
  }, o));
  appDraw = draw;
  if (ms) appTimer = setInterval(function () { appDraw(1); }, ms);
  draw();
}

// Titolo centrato in alto: icona + testo, come blocco unico
function pageTitle(ic, c, txt) {
  txt = T(txt);
  var iw = ic ? 22 : 0, fs = 18;
  g.setFontMW(fs);
  while (fs > 9 && iw + g.stringWidth(txt) > 170) g.setFontMW(--fs);
  var x0 = Math.round(88 - (iw + g.stringWidth(txt)) / 2);
  if (ic) icon(ic, x0, 6, c);
  g.setColor(FG).setFontMW(fs).setFontAlign(-1, 0).drawString(txt, x0 + iw, 14);
}
function appHead(ic, txt) {
  FG = g.theme.fg; BG = g.theme.bg;
  g.reset().clear();
  pageTitle(ic, accent(), txt);
  g.setColor(accent()).drawLine(8, LY0 - 3, 167, LY0 - 3);
}
// Uno o due pulsanti in basso (y 140-170): a sinistra contorno, a destra pieno
function btns(a, b) {
  a = T(a); b = b && T(b);
  g.setFontAlign(0, 0);
  if (!b) {
    g.setColor(accent()).fillRect({ x: 8, y: 140, x2: 167, y2: 170, r: 8 });
    g.setColor(BG); say(a, 88, 156, 16, 150);
  } else {
    g.setColor(FG).drawRect({ x: 8, y: 140, x2: 84, y2: 170, r: 8 });
    say(a, 46, 156, 16, 72);
    g.setColor(accent()).fillRect({ x: 91, y: 140, x2: 167, y2: 170, r: 8 });
    g.setColor(BG); say(b, 129, 156, 16, 72);
  }
}

// Zone "-" e "+": un tocco vale un passo, tenendo premuto si ripete e accelera.
// zone(x, y) dice -1, 0 o 1. Da usare: drag e close in screen(), tap nel touch
function holder(zone, step) {
  var t, n = 0, dir = 0, down = 0, mv = 0;
  function stop() { if (t) clearTimeout(t); t = undefined; }
  function again() { n++; t = setTimeout(again, 130); step(dir * (n > 24 ? 10 : n > 8 ? 5 : 1)); }
  return {
    close: stop,
    drag: function (e) {
      if (!e.b) { stop(); down = 0; return; }
      if (!down) { down = 1; n = mv = 0; dir = zone(e.x, e.y); stop(); if (dir) t = setTimeout(again, 400); }
      else if ((mv += Math.abs(e.dx) + Math.abs(e.dy)) > 25 && !n) stop();       // è uno swipe
    },
    tap: function (x, y) {                              // vero se il tocco era per - o +
      var d = zone(x, y), held = n;
      n = 0; stop();
      if (d && !held) step(d);
      return d || held;
    }
  };
}
