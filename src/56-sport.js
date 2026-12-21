// ---------------------------------------------------------------
//  MODULO ALLENAMENTO
// ---------------------------------------------------------------
function distM(a, b) {
  var R = 6371000, r = Math.PI / 180;
  var dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(x));
}
function elapsed() { return sport.acc + (sport.paused ? 0 : Date.now() - sport.t0); }

Bangle.on("GPS", function (f) {
  if (!sport) return;
  if (f.fix && !sport.fix) haptic("ok");       // satelliti trovati
  sport.fix = f.fix;
  if (!f.fix || sport.paused) return;
  var p = { lat: f.lat, lon: f.lon };
  if (sport.last) {
    var d = distM(sport.last, p);
    if (d > 2 && d < 100) sport.dist += d;
  }
  sport.last = p;
});

function startSport(type) {
  sport = { type: type, start: Date.now(), t0: Date.now(), acc: 0, paused: false,
            dist: 0, last: null, fix: false, hrSum: 0, hrN: 0 };
  runSport();
  haptic("start");
}
function runSport() {
  Bangle.setGPSPower(1, APP);
  Bangle.setHRMPower(1, APP);
  sportTimer = setInterval(function () { drawSport(); }, 1000);
  backToSport();
}
// Allenamento interrotto da un riavvio: riparte in pausa, senza perdere i dati
function resumeSport(s) { sport = s; sport.fix = false; runSport(); }

function backToSport() {
  closeApp();
  mode = "sport";
  L = null;
  E.showMenu();
  Bangle.setUI({ mode: "custom", btn: showSportMenu });
  drawSport(1);
}

// Ogni secondo si ridisegnano solo le righe cambiate. all: tutto da capo
var spRows = [];
function drawSport(all) {
  if (mode != "sport") return;
  var ms = elapsed(), F = g.theme.fg;
  if (all) { spRows = []; g.reset().clear(); }
  [ [12, 18, accent(), T(ACT[sport.type]).toUpperCase()],
    [44, 40, F, fmtDur(Math.floor(ms / 1000))],
    [82, 24, F, fmtKm(sport.dist)],
    [108, 20, F, paceStr(sport.type, ms, sport.dist)],
    [132, 20, "#f00", (lastBpm || "--") + " bpm"],
    [156, 8, sport.paused ? accent() : F, sport.paused ? T("IN PAUSA") : sport.fix ? "GPS ok" : T("Cerco GPS...")],
    [168, 8, F, T("Tasto: menu")]
  ].forEach(function (r, i) {
    if (spRows[i] == r[3]) return;
    spRows[i] = r[3];
    var h = r[1] / 2;
    g.reset().clearRect(0, r[0] - h, 175, r[0] + h - 1).setColor(r[2]);
    if (r[1] == 8) g.setFont("6x8", 1); else g.setFont("Vector", r[1]);
    g.setFontAlign(0, 0).drawString(r[3], 88, r[0]);
  });
}

function showSportMenu() {
  mode = "sportmenu";
  var m = { "": { title: "Allenamento", back: backToSport, btn: backToSport } };
  m[sport.paused ? "Riprendi" : "Pausa"] = function () {
    if (sport.paused) { sport.t0 = Date.now(); sport.paused = false; haptic("resume"); }
    else { sport.acc += Date.now() - sport.t0; sport.paused = true; sport.last = null; haptic("pause"); }
    saveState();
    backToSport();
  };
  m["Termina e salva"] = function () { endSport(true); };
  m["Annulla"] = function () { endSport(false); };
  showList(m);
}

function endSport(keep) {
  clearInterval(sportTimer);
  sportTimer = undefined;
  if (!sport.paused) sport.acc += Date.now() - sport.t0;
  var e = {
    d: sport.start, t: sport.type,
    s: Math.floor(sport.acc / 1000), m: Math.round(sport.dist),
    bpm: sport.hrN ? Math.round(sport.hrSum / sport.hrN) : 0
  };
  sport = null;
  saveState();
  haptic(keep ? "ok" : "stop");
  mode = "menu";
  Bangle.setGPSPower(0, APP);
  stopHR();
  applyCardio();
  if (!keep) { showClock(); return; }

  var log = readLog();
  log.push(e);
  while (log.length > 20) log.shift();
  require("Storage").writeJSON(LOGFILE, log);
  updateLastKm();
  E.showAlert(detail(e), T("Salvato")).then(showClock);
}

function detail(e) {
  return T(ACT[e.t] || "Sport") + "\n" +
    T("Durata") + " " + fmtDur(e.s) + "\n" +
    fmtKm(e.m) + "\n" +
    paceStr(e.t, e.s * 1000, e.m) + "\n" +
    T("Battito medio") + " " + (e.bpm || "--");
}

