// ---------------------------------------------------------------
//  DATI MOSTRATI DAI QUADRANTI
// ---------------------------------------------------------------
// Quale modulo "possiede" ogni dato: se il modulo è spento, il dato sparisce dal quadrante
var MODK = { steps: "passi", kcal: "passi", dist: "passi", goal: "passi",
             timer: "timer", last: "sport", temp: "meteo" };
var weather = require("Storage").readJSON(WFILE, 1);
function modOn(k) { var m = MODK[k]; return !m || cfg[m]; }

// Un dato, una funzione: più veloce di uno switch, che l'orologio rilegge ogni volta
var VALS = {
  steps: function () { return fmtNum(stepsToday()); },
  kcal: function () { return String(Math.round(stepsToday() * KCAL_PER_STEP)); },
  dist: function () { return (stepsToday() * cfg.stride / 1000).toFixed(2); },
  goal: function () { return Math.round(100 * stepsToday() / cfg.goal) + "%"; },
  bpm: function () { return lastBpm ? String(lastBpm) : "--"; },
  batt: function () { return E.getBattery() + "%"; },
  timer: function () { return timerEnd ? Math.max(1, Math.ceil((timerEnd - Date.now()) / 60000)) + "'" : "--"; },
  last: function () { return lastKm; },
  temp: function () { return weather && weather.temp !== undefined ? Math.round(weather.temp - 273.15) + "\xB0" : "--"; },
  notif: function () { return String(unreadCount()); },
  alarm: function () { var n = nextAlarm(); return n ? clk(new Date(n.t)) : "--"; }
};
// Icone di ciò che è attivo, per l'elemento "status" dei quadranti
function activeStates() {
  var a = [];
  if (isDnd()) a.push("moon");
  if (timerEnd || timerPaused) a.push("timer");
  if (alarmSnoozeAt || cfg.alarms.some(function (x) { return x.on; })) a.push("bell");
  return a;
}
function val(k) { return VALS[k] ? VALS[k]() : ""; }

function pct(k) {
  var s = stepsToday(), p = 0;
  if (k == "steps" || k == "goal") p = s / cfg.goal;
  else if (k == "kcal") p = s * KCAL_PER_STEP / cfg.kcalGoal;
  else if (k == "dist") p = s * cfg.stride / 1000 / cfg.distGoal;
  return Math.max(0, Math.min(1, p));
}

