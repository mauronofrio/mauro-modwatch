
// ---------------------------------------------------------------
//  FUNZIONI RAPIDE (swipe giù)
// ---------------------------------------------------------------
function showQuick() {
  mode = "menu";
  var m = {
    "": { title: "Rapide", back: showClock, closeUD: -1 },
    "Non disturbare": opt("dnd"),
    "Torcia": showTorch
  };
  if (!timerEnd) m["Timer 5 minuti"] = function () { startTimer(5); showClock(); };
  else m["Ferma timer"] = function () { stopTimer(); showClock(); };
  m["Trova telefono"] = openFind;
  m["Energia"] = function () { showEnergy(showClock); };
  showList(m);
}

function showTorch() {
  mode = "torch";
  E.showMenu();
  if (Bangle.setLCDBrightness) Bangle.setLCDBrightness(1);
  Bangle.setLCDPower(1);
  g.reset().setBgColor("#fff").clear();
  Bangle.setUI({ mode: "custom", btn: endTorch, touch: endTorch });
}
function endTorch() {
  var st = require("Storage").readJSON("setting.json", 1) || {};
  if (Bangle.setLCDBrightness) Bangle.setLCDBrightness(st.brightness === undefined ? 1 : st.brightness);
  showClock();
}
