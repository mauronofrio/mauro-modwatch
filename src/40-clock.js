// ---------------------------------------------------------------
//  QUADRANTE
// ---------------------------------------------------------------
function drawClock() {
  if (mode != "clock" || !face) return;
  drawFace(face, new Date());
  if (unreadCount()) g.setColor(accent()).fillCircle(88, 4, 3);   // notifiche da leggere
}

var dayTag;
function queueClock() {
  if (clockTimer) clearTimeout(clockTimer);
  clockTimer = setTimeout(function () {
    clockTimer = undefined;
    // Il prossimo minuto prima di tutto: un errore qui sotto non deve fermare l'ora
    queueClock();
    // Giorno nuovo o cambio dell'ora legale: lo scheduler va ricalcolato
    var n = new Date(), tag = n.getDate() + "/" + n.getTimezoneOffset();
    if (dayTag && tag != dayTag) syncSched();
    dayTag = tag;
    drawClock();
    drawPage();
    checkGoal();
    applyLight();
  }, 60000 - (Date.now() % 60000));
}

function showClock() {
  LO = {};
  page = 0;
  appFrom = undefined;
  screen("clock", {
    stay: 1,
    btn: drawClock,
    swipe: function (lr, ud) {
      if (lr < 0) goPage(1);              // sinistra: pagine
      else if (ud < 0) showNotifs();      // su: notifiche
      else if (ud > 0) showQuick();       // giù: funzioni rapide
    }
  });
  drawClock();
}

// Chiamata dal telefono dopo aver scritto un quadrante: lo sceglie e lo mostra
function mwFaceChanged(file) {
  if (file) cfg.faceFile = file;
  loadFace();
  save();
  haptic("ok");
  if (!sport && !UI.busy) showClock();
}
function mwReload() { load(APPFILE); }
