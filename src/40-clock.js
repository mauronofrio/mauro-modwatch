// ---------------------------------------------------------------
//  QUADRANTE
// ---------------------------------------------------------------
function drawClock() {
  if (mode != "clock" || !face) return;
  drawFace(face, new Date());
  if (unreadCount()) g.setColor(accent()).fillCircle(88, 4, 3);   // notifiche da leggere
}

function queueClock() {
  if (clockTimer) clearTimeout(clockTimer);
  clockTimer = setTimeout(function () {
    clockTimer = undefined;
    drawClock();
    drawPage();
    checkGoal();
    queueClock();
  }, 60000 - (Date.now() % 60000));
}

function showClock() {
  closeApp();
  mode = "clock";
  L = null; LO = {};
  page = 0;
  E.showMenu();
  Bangle.setUI({
    mode: "custom",
    btn: function () { drawClock(); },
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
  if (!sport && mode != "ring") showClock();
}
function mwReload() { load(APPFILE); }
