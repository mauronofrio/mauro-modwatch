// ---------------------------------------------------------------
//  SVEGLIE E TIMER: affidati allo scheduler di sistema ("sched")
//  Così suonano anche con un'altra app aperta o dopo un riavvio:
//  in quel caso ModWatch viene riaperto e squilla.
// ---------------------------------------------------------------
var ST = require("Storage").readJSON(STFILE, 1) || {};
var timerEnd = ST.te || 0, timerPaused = ST.tp || 0, timerDur = ST.td || 0;
var alarmSnoozeAt = ST.sz || 0, snoozeI = ST.si, snoozeN = ST.sn || 0;   // quando, quale sveglia, quante volte da sola
var hrLog = ST.hr || [];
var sw = ST.sw || { t0: 0, acc: 0, run: false, laps: [] };
var stLast = "";

function saveState() {
  var o = { te: timerEnd, tp: timerPaused, td: timerDur, sz: alarmSnoozeAt, si: snoozeI, sn: snoozeN, sw: sw, hr: hrLog };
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

// Già suonata oggi, oppure il suo orario è passato: per oggi basta
function doneToday(a) {
  var n = new Date();
  return a.last == dayKey(n) || n.getTime() - new Date(n.getFullYear(), n.getMonth(), n.getDate(), a.h, a.m).getTime() > 60000;
}
function syncSched() {
  if (!hasSched()) return;
  var sc = require("sched"), now = Date.now(), old = sc.getAlarms();
  var a = old.filter(function (x) { return x.appid != APP; });
  cfg.alarms.forEach(function (al, i) {
    if (al.on) a.push(schedEntry("a" + i, (al.h * 60 + al.m) * 60000, DOW[al.r], al.r != "una", doneToday(al) ? new Date().getDate() : 0));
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

// Annulla il posticipo di una sveglia (senza numero: qualunque)
function clearSnooze(i) {
  if (!alarmSnoozeAt || i !== undefined && i !== snoozeI) return;
  alarmSnoozeAt = 0; snoozeI = undefined; snoozeN = 0;
  saveState(); syncSched();
}

// Chiamata dallo scheduler. id: "a0", "a1"... sveglia, "z" posticipata, "t" timer
function mwFire(id) {
  var r = { k: "alarm", n: 0 };
  if (id == "t") {
    if (!timerEnd) return syncSched();
    var left = timerEnd - Date.now();
    if (left > 100) { setTimeout(function () { mwFire("t"); }, left); return; }
    timerEnd = 0; timerPaused = 0;
    r.k = "timer";
  } else if (id == "z") {
    if (!alarmSnoozeAt) return syncSched();
    r.i = snoozeI; r.n = snoozeN;
    alarmSnoozeAt = 0;
  } else {
    var a = cfg.alarms[id.substr(1)];
    if (!a || !a.on) return syncSched();
    if (a.r == "una") a.on = false; else a.last = dayKey(new Date());
    r.i = +id.substr(1);
    save();
  }
  saveState();
  syncSched();
  ringAdd(r);
}

// Schermata che suona. k: alarm, timer, find. i: quale sveglia, n: volte che si è già posticipata da sola
var ringQ = [], ringNow, ringStop;
function ringAdd(r) { ringQ.push(r); if (!UI.busy) nextRing(); }
function nextRing() {
  var r = ringNow = ringQ.shift(), n = 0, iv;
  if (!r) { if (callNow) showCall(); else goHome(); return; }
  var alarm = r.k == "alarm", find = r.k == "find";

  // how: 0 spenta, 1 posticipata con un tocco, 2 nessuno ha risposto
  function end(how) {
    if (alarm && (how == 1 || how == 2 && r.n < 3)) {
      alarmSnoozeAt = Date.now() + 600000; snoozeI = r.i; snoozeN = how == 1 ? 0 : r.n + 1;
      saveState(); syncSched(); haptic("pause");
    } else {
      haptic("stop");
      // Dopo tre posticipi senza risposta smette, e lascia un avviso
      if (alarm && how == 2) notifyMe("Sveglia persa", clk(new Date()));
    }
    nextRing();
  }
  iv = setInterval(function () { Bangle.buzz(400); if (++n > 30) end(alarm ? 2 : 0); }, find ? 1000 : 2000);
  screen("ring", {
    stay: 1, busy: 1, awake: 70,
    close: function () { clearInterval(iv); },
    btn: function () { end(0); },
    touch: function () { end(alarm ? 1 : 0); }
  });
  ringStop = function () { end(0); };
  appHead(alarm ? "bell" : find ? "phone" : "timer", alarm ? "Sveglia" : find ? "Orologio" : "Timer");
  g.setColor(FG).setFontAlign(0, 0);
  if (alarm) g.setFont("Vector", cfg.h12 ? 36 : 56).drawString(clk(new Date()), 88, 72);
  else say(find ? T("Sono qui!") : T("Tempo scaduto!"), 88, 76, 22);
  if (alarm) say(T("Tasto: spegni"), 88, 118, 18);
  btns(alarm ? "POSTICIPA 10'" : "FERMA");
  Bangle.buzz(400);
}
