// ---------------------------------------------------------------
//  AVVIO
// ---------------------------------------------------------------
if (typeof NRF !== "undefined") {
  NRF.on("connect", drawClock);
  NRF.on("disconnect", drawClock);
}
setWatch(btnFeedback, BTN, { repeat: true, edge: "rising", debounce: 30 });

// Quando lo schermo va in standby (blocco), si torna al quadrante.
// Restano dove sono solo allenamento in corso e sveglia che suona.
Bangle.on("lock", function (locked) {
  if (!locked || mode == "clock" || mode == "ring" || mode == "call" || mode == "sport") return;
  if (mode == "torch") return endTorch();
  if (sport) backToSport(); else showClock();
});

Bangle.on("charging", function (on) {
  if (on) pinOkUntil = 0;           // in carica = tolto dal polso: serve di nuovo il codice
  drawClock();
});

applyTheme();
loadFace();
updateLastKm();
applyCardio();
// Timer o posticipo scaduti a orologio spento da più di un minuto: ormai passati.
// Entro il minuto ci pensa lo scheduler, che richiama mwFire appena finito l'avvio.
var tooOld = Date.now() - 60000;
if (timerEnd < tooOld) timerEnd = 0;
if (alarmSnoozeAt < tooOld) alarmSnoozeAt = 0;
if (!(timerEnd && timerEnd <= Date.now()) && !(alarmSnoozeAt && alarmSnoozeAt <= Date.now())) syncSched();
if (ST.sp) resumeSport(ST.sp); else showClock();
queueClock();
