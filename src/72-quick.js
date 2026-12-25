
// ---------------------------------------------------------------
//  FUNZIONI RAPIDE (swipe giù)
// ---------------------------------------------------------------
function showQuick() {
  var m = {
    "": { title: "Rapide", back: showClock, closeUD: -1 },
    "Non disturbare": opt("dnd"),
    "Torcia": showTorch,
    "Luminosità": lightOpt(),
    "Risparmio energetico": opt("eco", undefined, applyEco)
  };
  if (!timerEnd) m["Timer 5 minuti"] = function () { startTimer(5); showClock(); };
  else m["Ferma timer"] = function () { stopTimer(); showClock(); };
  m["Trova telefono"] = openFind;
  m["Energia"] = function () { showEnergy(showClock); };
  showList(m);
}

// Al massimo 5 minuti, poi si spegne da sola
function showTorch() {
  screen("torch", { awake: 300, touch: showClock, close: function () { mode = ""; applyLight(); } });
  applyLight();
  g.reset().setBgColor("#fff").clear();
}
