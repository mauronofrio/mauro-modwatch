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
var hrDrawn;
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
    if (now - (hrDrawn || 0) > 10000 || hrLive) { hrDrawn = now; drawClock(); drawPage(); }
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
  if (hrLog.length) {
    var mn = 999, mx = 0;
    hrLog.forEach(function (e) { mn = Math.min(mn, e.b); mx = Math.max(mx, e.b); });
    g.setColor(FG);
    say("min " + mn + "   max " + mx, 88, 118, 14);
    var lo = Math.max(30, mn - 10), hi = mx + 10, bw = Math.floor(160 / 24);
    hrLog.forEach(function (e, i) {
      var h = Math.max(2, Math.round(22 * (e.b - lo) / (hi - lo)));
      g.setColor("#f00").fillRect(8 + i * bw, 150 - h, 8 + i * bw + bw - 2, 150);
    });
  }
  g.setColor(accent()).setFontAlign(0, 0);
  say(T("Tocca qui: storico"), 88, 159, 14);
}
PAGES.hr = { n: "Battito", ico: "heart", mod: "cardio", draw: drawHR, tap: function (x, y) { if (y > 110) openHist("hr", "hr"); else startLiveHR(); } };
