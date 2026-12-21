// ---------------------------------------------------------------
//  PROMEMORIA: obiettivo raggiunto e pausa di movimento
//  Arrivano come una normale notifica, quindi rispettano le stesse regole.
// ---------------------------------------------------------------
function notifyMe(title, body) { GB({ t: "notify", id: "mw-" + title, src: "ModWatch", title: T(title), body: body }); }

function checkGoal() {
  var n = new Date(), day = dayKey(n);
  if (!n.getHours() && !n.getMinutes()) return;         // a mezzanotte il contapassi non è ancora ripartito
  if (!cfg.passi || !cfg.goalNote || cfg.goalDay == day || stepsToday() < cfg.goal) return;
  cfg.goalDay = day;
  save();
  notifyMe("Obiettivo raggiunto!", fmtNum(stepsToday()) + " " + T("passi oggi"));
}
var still = 0;                          // blocchi di 10 minuti di fila senza muoversi
var battLow = 100;                      // ultimo avviso dato: 15 o 5
function checkBattery() {
  var b = E.getBattery(), lim = b <= 5 ? 5 : b <= 15 ? 15 : 100;
  if (Bangle.isCharging()) lim = 100;
  if (lim < battLow) notifyMe("Batteria scarica", b + "%");
  battLow = lim;
}
Bangle.on("health", function (h) {
  checkGoal();
  checkBattery();
  var hr = new Date().getHours();
  if (h.steps > 40 || h.activity == "NOT_WORN" || Bangle.isCharging() || sport || hr < 9 || hr > 20) still = 0;
  else still++;
  if (!cfg.move || still < 6) return;
  still = 0;
  if (!isDnd()) notifyMe("Muoviti un po'", T("Sei fermo da un'ora"));
});

// Non disturbare: acceso a mano oppure in una fascia oraria (anche a cavallo della mezzanotte)
function isDnd() {
  if (cfg.dnd) return true;
  if (!cfg.dndAuto || cfg.dndA == cfg.dndB) return false;
  var h = new Date().getHours();
  return cfg.dndA < cfg.dndB ? h >= cfg.dndA && h < cfg.dndB : h >= cfg.dndA || h < cfg.dndB;
}
