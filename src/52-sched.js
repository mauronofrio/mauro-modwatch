// ---------------------------------------------------------------
//  SVEGLIE E TIMER: affidati allo scheduler di sistema ("sched")
//  Così suonano anche con un'altra app aperta o dopo un riavvio:
//  in quel caso ModWatch viene riaperto e squilla.
// ---------------------------------------------------------------
var ST = require("Storage").readJSON(STFILE, 1) || {};
var timerEnd = ST.te || 0, timerPaused = ST.tp || 0, timerDur = ST.td || 0;
var alarmSnoozeAt = ST.sz || 0;
var sw = ST.sw || { t0: 0, acc: 0, run: false, laps: [] };
var stLast = "";

function saveState() {
  var o = { te: timerEnd, tp: timerPaused, td: timerDur, sz: alarmSnoozeAt, sw: sw, hr: hrLog };
  if (sport) o.sp = Object.assign({}, sport, { acc: elapsed(), paused: true, last: null });
  var s = JSON.stringify(o);
  if (s != stLast) { require("Storage").write(STFILE, s); stLast = s; }
}
E.on("kill", saveState);

var DOW = { una: 127, tutti: 127, lv: 62, we: 65 };   // bit 0 = domenica

function hasSched() { return require("Storage").read("sched") !== undefined; }

function schedEntry(id, t, dow, rp, last) {
  return { id: APP + "." + id, appid: APP, on: true, t: t, dow: dow, rp: rp, last: last || 0,
           js: "global.mwFire?mwFire('" + id + "'):load('" + APPFILE + "')" };
}
// Evento singolo a un istante preciso
function schedOnce(id, ms) {
  var d = new Date(ms), n = new Date();
  var t = ((d.getHours() * 60 + d.getMinutes()) * 60 + d.getSeconds()) * 1000 + Math.round(ms % 1000);
  // "last" = oggi significa "non prima di domani"
  return schedEntry(id, t, 127, false, d.getDate() == n.getDate() ? 0 : n.getDate());
}

function syncSched() {
  if (!hasSched()) return;
  var sc = require("sched"), now = Date.now(), old = sc.getAlarms();
  var a = old.filter(function (x) { return x.appid != APP; });
  cfg.alarms.forEach(function (al, i) {
    if (al.on) a.push(schedEntry("a" + i, (al.h * 60 + al.m) * 60000, DOW[al.r], al.r != "una", al.last));
  });
  if (alarmSnoozeAt > now) a.push(schedOnce("z", alarmSnoozeAt));
  if (timerEnd > now) a.push(schedOnce("t", timerEnd));
  if (JSON.stringify(a) != JSON.stringify(old)) sc.setAlarms(a);
  sc.reload();
}

// Prossima sveglia attiva: { t: istante, a: sveglia } oppure undefined
function nextAlarm() {
  var now = Date.now(), best;
  cfg.alarms.forEach(function (a) {
    if (!a.on) return;
    for (var dd = 0; dd < 8; dd++) {
      var d = new Date(now);
      d.setDate(d.getDate() + dd);
      d.setHours(a.h, a.m, 0, 0);
      var t = d.getTime();
      if (t > now && ((DOW[a.r] >> d.getDay()) & 1)) { if (!best || t < best.t) best = { t: t, a: a }; break; }
    }
  });
  return best;
}

// Chiamata dallo scheduler. id: "a0", "a1"... sveglia, "z" posticipata, "t" timer
var ringQ = [];
function mwFire(id) {
  if (id == "t") {
    if (!timerEnd) return syncSched();
    var left = timerEnd - Date.now();
    if (left > 100) { setTimeout(function () { mwFire("t"); }, left); return; }
    timerEnd = 0; timerPaused = 0;
  } else if (id == "z") {
    if (!alarmSnoozeAt) return syncSched();
    alarmSnoozeAt = 0;
  } else {
    var a = cfg.alarms[id.substr(1)];
    if (!a || !a.on) return syncSched();
    if (a.r == "una") a.on = false; else a.last = new Date().getDate();
    save();
  }
  saveState();
  syncSched();
  ringQ.push(id == "t" ? "timer" : "alarm");
  if (mode != "ring" && mode != "call") nextRing();
}

// Schermata che suona. Sveglia: tocco posticipa, tasto spegne. Timer: tocco o tasto spengono.
var ringKind, ringStop;
function nextRing() {
  var kind = ringQ.shift(), n = 0, iv;
  ringKind = kind;
  if (!kind) { if (callNow) showCall(); else goHome(); return; }
  closeApp(); L = null; mode = "ring"; E.showMenu();
  Bangle.setLocked(false);
  Bangle.setLCDPower(1);
  var alarm = kind == "alarm", find = kind == "find";
  appHead(alarm ? "bell" : find ? "phone" : "timer", alarm ? "Sveglia" : find ? "Orologio" : "Timer");
  g.setColor(FG).setFontAlign(0, 0);
  if (alarm) g.setFont("Vector", cfg.h12 ? 36 : 56).drawString(clk(new Date()), 88, 78);
  else g.setFont("Vector", 20).drawString(find ? T("Sono qui!") : T("Tempo scaduto!"), 88, 78);
  g.setFont("6x8", 1);
  if (alarm) g.drawString(T("Tocca: posticipa 10 minuti"), 88, 130);
  g.drawString(T("Tasto: spegni"), 88, 146);

  function end(snooze) {
    clearInterval(iv);
    if (snooze) { alarmSnoozeAt = Date.now() + 600000; saveState(); syncSched(); haptic("pause"); }
    else haptic("stop");
    mode = "clock";
    nextRing();
  }
  Bangle.buzz(400);
  iv = setInterval(function () { Bangle.buzz(400); if (++n > 30) end(alarm); }, find ? 1000 : 2000);
  ringStop = function () { end(false); };
  Bangle.setUI({ mode: "custom", btn: function () { end(false); }, touch: function () { end(alarm); } });
}
