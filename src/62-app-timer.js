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
  if (ms) appTimer = setInterval(function () { if (mode == "app" && appDraw) appDraw(1); }, ms);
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
  a = T(a); b = b && T(b);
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
// tick: 1 = scatto dell'orologio, si aggiornano solo anello e cifre
function drawTimerApp(tick) {
  var idle = !timerEnd && !timerPaused;
  if (tick) {
    if (!timerEnd) return;
    g.reset().clearRect(36, 34, 140, 138);
  } else appHead("timer", "Timer");
  var left = timerEnd ? timerEnd - Date.now() : (timerPaused || cfg.timerMin * 60000);
  var sec = Math.max(0, Math.ceil(left / 1000));
  arc(88, 86, 50, 5, idle ? 1 : left / (timerDur || 1), accent());
  g.setColor(FG).setFont("Vector", 30).setFontAlign(0, 0)
   .drawString(pad(Math.floor(sec / 60)) + ":" + pad(sec % 60), 88, 86);
  if (tick) return;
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
  } else if (idle) { startTimer(cfg.timerMin); }
  else if (x < 88) stopTimer();
  else if (timerEnd) pauseTimer();
  else resumeTimer();
}
function openTimer() { openApp(drawTimerApp, touchTimerApp, 1000); }
