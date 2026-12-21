// --- Sveglie (la programmazione è in 52-sched.js) ----------------
var REP = [["una", "Una volta"], ["tutti", "Ogni giorno"], ["lv", "Lun-Ven"], ["we", "Weekend"]];

function repIdx(r) { for (var i = 0; i < REP.length; i++) if (REP[i][0] == r) return i; return 0; }
function alarmLabel(a) {
  return clk(new Date(2000, 0, 1, a.h, a.m)) + " " + T(REP[repIdx(a.r)][1]);
}

function showAlarms() {
  var m = { "": { title: "Sveglie", icon: "bell", back: goApps } };
  if (alarmSnoozeAt) m[T("Posticipata") + " " + clk(new Date(alarmSnoozeAt))] = {
    raw: 1, act: function () { ask("Annulla?", function () { clearSnooze(); showAlarms(); }, showAlarms); }
  };
  cfg.alarms.forEach(function (a, i) {
    var k = alarmLabel(a);
    if (m[k]) k += " #" + i;
    m[k] = { raw: 1, radio: a.on, act: function () { editAlarm(i); } };
  });
  if (!hasSched()) m["Manca lo Scheduler"] = function () {};
  m["+ Nuova sveglia"] = function () {
    cfg.alarms.push({ h: 7, m: 0, on: true, r: "lv" });
    save(); syncSched(); haptic("ok");
    editAlarm(cfg.alarms.length - 1);
  };
  showList(m);
}

function editAlarm(i) {
  var a = cfg.alarms[i];
  function upd() { a.last = 0; save(); clearSnooze(i); syncSched(); }
  function again() { setTimeout(function () { editAlarm(i); }, 10); }
  showList({
    "": { title: T("Sveglia") + " " + clk(new Date(2000, 0, 1, a.h, a.m)), back: showAlarms },
    "Attiva": { value: a.on, format: yesNo, onchange: function (v) { a.on = v; upd(); } },
    "Ora": { value: a.h, min: 0, max: 23, wrap: true, format: pad,
             onchange: function (v) { a.h = v; upd(); again(); } },
    "Minuti": { value: a.m, min: 0, max: 59, step: 1, wrap: true, format: pad,
                onchange: function (v) { a.m = v; upd(); again(); } },
    "Ripeti": { value: repIdx(a.r), choices: REP.map(function (r) { return r[1]; }),
                onchange: function (v) { a.r = REP[v][0]; upd(); } },
    "Elimina": function () {
      ask("Elimina?", function () {
        clearSnooze(i);
        if (snoozeI > i) snoozeI--;
        cfg.alarms.splice(i, 1);
        save(); saveState(); syncSched();
        showAlarms();
      }, function () { editAlarm(i); });
    }
  });
}
