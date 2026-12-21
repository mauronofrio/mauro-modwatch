// ---------------------------------------------------------------
//  DATI MOSTRATI DAI QUADRANTI
// ---------------------------------------------------------------
// Quale modulo "possiede" ogni dato: se il modulo è spento, il dato sparisce dal quadrante
var MODK = { steps: "passi", kcal: "passi", dist: "passi", goal: "passi",
             timer: "timer", last: "sport", temp: "meteo" };
var weather = require("Storage").readJSON(WFILE, 1);
function modOn(k) { var m = MODK[k]; return !m || cfg[m]; }

function val(k) {
  var s = stepsToday();
  switch (k) {
    case "steps": return fmtNum(s);
    case "kcal":  return String(Math.round(s * KCAL_PER_STEP));
    case "dist":  return (s * cfg.stride / 1000).toFixed(2);
    case "goal":  return Math.round(100 * s / cfg.goal) + "%";
    case "bpm":   return lastBpm ? String(lastBpm) : "--";
    case "batt":  return E.getBattery() + "%";
    case "timer": return timerEnd ? Math.max(1, Math.ceil((timerEnd - Date.now()) / 60000)) + "'" : "--";
    case "last":  return lastKm;
    case "temp":  return weather ? Math.round(weather.temp - 273.15) + "\xB0" : "--";
    case "notif": return String(unreadCount());
    case "alarm": var n = nextAlarm(); return n ? clk(new Date(n.t)) : "--";
  }
  return "";
}

function pct(k) {
  var s = stepsToday(), p = 0;
  if (k == "steps" || k == "goal") p = s / cfg.goal;
  else if (k == "kcal") p = s * KCAL_PER_STEP / cfg.kcalGoal;
  else if (k == "dist") p = s * cfg.stride / 1000 / cfg.distGoal;
  return Math.max(0, Math.min(1, p));
}

