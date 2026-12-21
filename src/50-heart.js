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
function applyCardio() {
  if (hrmTimer) clearInterval(hrmTimer);
  hrmTimer = undefined;
  if (cfg.cardio) { sampleHR(); hrmTimer = setInterval(sampleHR, cfg.hrEvery * 60000); }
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

