// --- Timer -----------------------------------------------------
// tick: 1 = scatto dell'orologio. Si aggiornano le cifre, e l'anello solo quando perde uno dei suoi 60 tratti
var ringAt;
function drawTimerApp(tick) {
  if (tick && !timerEnd) return;
  var idle = !timerEnd && !timerPaused;
  var left = timerEnd ? timerEnd - Date.now() : (timerPaused || cfg.timerMin * 60000);
  var sec = Math.max(0, Math.ceil(left / 1000)), txt = pad(Math.floor(sec / 60)) + ":" + pad(sec % 60);
  var ring = idle ? 60 : Math.max(0, Math.min(60, Math.ceil(60 * left / (timerDur || 1))));
  var all = !tick || ring != ringAt || txt.length > 5;
  if (!tick) appHead("timer", "Timer");
  else if (all) g.reset().clearRect(36, 34, 140, 138);
  else g.reset().clearRect(46, 72, 130, 97);
  if (all) arc(88, 86, 50, 5, ring / 60, accent());
  ringAt = ring;
  g.setColor(FG).setFont("Vector", 30).setFontAlign(0, 0).drawString(txt, 88, 86);
  if (tick) return;
  if (idle) {
    g.setColor(accent()).setFont("Vector", 32).drawString("-", 16, 86).drawString("+", 160, 86);
    btns("AVVIA");
  } else btns("AZZERA", timerEnd ? "PAUSA" : "RIPRENDI");
}
function openTimer() {
  function idle() { return !timerEnd && !timerPaused; }
  function min(d) {
    var wide = cfg.timerMin > 99;
    cfg.timerMin = Math.max(1, Math.min(120, cfg.timerMin + d));
    if (wide || cfg.timerMin > 99) return drawTimerApp();
    g.reset().clearRect(46, 72, 130, 97);               // solo le cifre: tenendo premuto va veloce
    g.setColor(FG).setFont("Vector", 30).setFontAlign(0, 0).drawString(pad(cfg.timerMin) + ":00", 88, 86);
  }
  var h = holder(function (x, y) { return y > 134 || y < LY0 || !idle() ? 0 : x < 60 ? -1 : x > 116 ? 1 : 0; }, min);
  openApp(drawTimerApp, function (x, y) {
    if (h.tap(x, y) || y < 136) return;
    if (idle()) { save(); startTimer(cfg.timerMin); }
    else if (x < 88) stopTimer();
    else if (timerEnd) pauseTimer();
    else resumeTimer();
  }, 1000, undefined, { drag: h.drag, close: h.close });
}
