// ---------------------------------------------------------------
//  AVVIO
// ---------------------------------------------------------------
if (typeof NRF !== "undefined") {
  NRF.on("connect", updateClock);
  NRF.on("disconnect", updateClock);
}
setWatch(btnFeedback, BTN, { repeat: true, edge: "rising", debounce: 30 });

// Quando lo schermo si blocca si torna a casa, tranne dalle schermate che restano (stay)
Bangle.on("lock", function (locked) { if (locked && !UI.stay) goHome(); });

Bangle.on("charging", updateClock);

applyTheme();
loadFace();
updateLastKm();
applyCardio();
applyLight();
if (cfg.eco) applyTimeout();
if (connected()) bleSoon();
// Timer o posticipo scaduti a orologio spento da più di un minuto: ormai passati.
// Entro il minuto ci pensa lo scheduler, che richiama mwFire appena finito l'avvio.
var tooOld = Date.now() - 60000;
if (timerEnd < tooOld) timerEnd = 0;
if (alarmSnoozeAt < tooOld) alarmSnoozeAt = 0;
if (!(timerEnd && timerEnd <= Date.now()) && !(alarmSnoozeAt && alarmSnoozeAt <= Date.now())) syncSched();
if (ST.sp) resumeSport(ST.sp); else showClock();
ST = undefined;                          // letto: non serve più
queueClock();
