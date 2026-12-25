// ---------------------------------------------------------------
//  MODULO CARDIO
// ---------------------------------------------------------------
function sampleHR() {
  if (Bangle.isCharging()) return;             // in carica = non al polso: misura inutile
  Bangle.setHRMPower(1, APP);
  if (hrmStop) clearTimeout(hrmStop);
  hrmStop = setTimeout(stopHR, 30000);
}
function stopHR() {
  if (hrmStop) { clearTimeout(hrmStop); hrmStop = undefined; }
  if (!sport && !hrLive) Bangle.setHRMPower(0, APP);
}
// Dall'app: 0 = misura spenta, altrimenti ogni quanti minuti (gli stessi valori del menu Cardio)
function hrInfo() { return cfg.cardio ? cfg.hrEvery : 0; }
function hrSet(n) {
  if ([0, 5, 10, 20, 30, 60].indexOf(n) < 0) return 0;
  cfg.cardio = n > 0;
  if (n) cfg.hrEvery = n;
  save(); applyCardio();
  return 1;
}
function applyCardio() {
  if (hrmTimer) clearInterval(hrmTimer);
  hrmTimer = undefined;
  if (cfg.cardio) { sampleHR(); hrmTimer = setInterval(sampleHR, cfg.hrEvery * 60000); }
  else stopHR();
}
var hrDrawn;
Bangle.on("HRM", function (h) {
  if (h.confidence < 70) return;
  lastBpm = h.bpm;
  if (sport) {
    if (!sport.paused) { sport.hrSum += h.bpm; sport.hrN++; }
  } else {
    var now = Date.now();
    if (!hrLive) stopHR();
    if (now - (hrDrawn || 0) > 10000 || hrLive) { hrDrawn = now; updateClock(); drawPage(); }
  }
});

// --- Battito ---------------------------------------------------
var hrLive = 0;
function startLiveHR() {
  if (hrLive) return;
  hrLive = 1;
  keepAwake(32);                       // altrimenti lo schermo si blocca prima della fine
  Bangle.setHRMPower(1, APP);
  haptic("start");
  drawPage();
  setTimeout(function () { hrLive = 0; stopHR(); haptic("stop"); drawPage(); }, 30000);
}

function drawHR() {
  pageTitle("heart", "#f00", "Battito");
  g.setColor(FG).setFontMW(56).setFontAlign(0, 0).drawString(lastBpm ? String(lastBpm) : "--", 88, 56);
  say("bpm", 88, 86, 14);
  var st = hrLive ? T("Misura in corso...") : T("Tocca per misurare ora");
  g.setColor(hrLive ? "#f00" : FG);
  say(st, 88, 102, 14);
}
PAGES.hr = { n: "Battito", ico: "heart", mod: "cardio", draw: drawHR, tap: startLiveHR };
