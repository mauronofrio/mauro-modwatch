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

// Tracciato GPS in formato Recorder: il telefono lo riconosce e lo scarica
function trackList() { return require("Storage").list(/^recorder\.log.*\.csv$/, { sf: true }).sort(); }
function trackName() {
  var d = new Date(), base = "recorder.log" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()), all = trackList(), i = 10;
  while (i < 35 && all.indexOf(base + i.toString(36) + ".csv") >= 0) i++;
  return base + i.toString(36) + ".csv";
}
function trackErase(f) { if (f) require("Storage").open(f, "r").erase(); }
var trackAt = 0;
function trackPoint(f) {                // un punto ogni 5 secondi
  if (Date.now() - trackAt < 5000) return;
  trackAt = Date.now();
  if (!sport.f) {
    sport.f = trackName();
    require("Storage").open(sport.f, "w").write("Time,Latitude,Longitude,Altitude,Heartrate\n");
  }
  require("Storage").open(sport.f, "a").write([Math.round(Date.now() / 1000), f.lat.toFixed(6), f.lon.toFixed(6),
    isNaN(f.alt) ? "" : Math.round(f.alt), lastBpm || ""].join(",") + "\n");
}

Bangle.on("GPS", function (f) {
  if (!sport) return;
  if (f.fix && !sport.fix) haptic("ok");       // satelliti trovati
  sport.fix = f.fix;
  if (!f.fix || sport.paused) return;
  // Il punto di partenza si sposta solo dopo 5 metri: così un passo lento si somma
  // invece di perdersi, e le oscillazioni del GPS contano meno. Oltre 100: segnale saltato.
  var p = { lat: f.lat, lon: f.lon }, d = sport.last ? distM(sport.last, p) : 100;
  if (d > 5) {
    if (d < 100) sport.dist += d;
    sport.last = p;
  }
  trackPoint(f);
});

function startSport(type) {
  sport = { type: type, start: Date.now(), t0: Date.now(), acc: 0, paused: false,
            dist: 0, last: null, fix: false, hrSum: 0, hrN: 0 };
  runSport();
  haptic("start");
}
// GPS e battito: si spengono dopo 5 minuti di pausa e tornano con Riprendi
function sportPower(on) {
  Bangle.setGPSPower(on, APP);
  Bangle.setHRMPower(on, APP);
  // Risparmio energetico: solo i satelliti GPS. Il ricevitore lo ricorda anche da spento, quindi poi si rimette GPS e BeiDou
  if (on && (eco("ecoGps") || cfg.gpsOnly)) setTimeout(function () {
    if (!sport || sport.off) return;
    var one = !!eco("ecoGps");
    Serial1.println(one ? "$PCAS04,1*18" : "$PCAS04,3*1A");
    if (one != cfg.gpsOnly) { cfg.gpsOnly = !!one; save(); }
  }, 2000);
  sport.off = !on;
  if (!on) sport.fix = false;
}
function runSport() {
  var n = 0;
  sportPower(1);
  if (sport.paused) sport.pausedAt = Date.now();
  sportTimer = setInterval(function () {
    if (++n % 120 == 0 && !sport.paused) saveState();       // se la batteria finisce si perdono al massimo 2 minuti
    if (sport.paused && !sport.off && Date.now() - sport.pausedAt > 300000) { sportPower(0); haptic("pause"); }
    drawSport();
  }, 1000);
  saveState();
  backToSport();
}
// Allenamento interrotto da un riavvio: riparte in pausa, senza perdere i dati
function resumeSport(s) { sport = s; sport.fix = false; runSport(); }

function backToSport() {
  screen("sport", { stay: 1, btn: showSportMenu });
  drawSport(1);
}

// Ogni secondo si ridisegnano solo le righe cambiate. all: tutto da capo
var spRows = [];
function drawSport(all) {
  if (mode != "sport") return;
  var ms = elapsed(), F = g.theme.fg;
  if (all) { spRows = []; g.reset().clear(); }
  [ [12, 18, accent(), T(ACT[sport.type]).toUpperCase()],
    [41, 38, F, fmtDur(Math.floor(ms / 1000))],
    [76, 24, F, fmtKm(sport.dist)],
    [101, 20, F, paceStr(sport.type, ms, sport.dist)],
    [124, 20, "#f00", (lastBpm || "--") + " bpm"],
    [146, 16, sport.paused ? accent() : F, sport.off ? T("GPS spento") : sport.paused ? T("IN PAUSA") : sport.fix ? "GPS ok" : T("Cerco GPS...")],
    [166, 14, F, T("Tasto: menu")]
  ].forEach(function (r, i) {
    if (spRows[i] == r[3]) return;
    spRows[i] = r[3];
    var h = r[1] / 2;
    g.reset().clearRect(0, r[0] - h, 175, r[0] + h - 1).setColor(r[2]);
    g.setFontAlign(0, 0);
    say(r[3], 88, r[0], r[1], 172);
  });
}

function showSportMenu() {
  var m = { "": { title: "Allenamento", mode: "sportmenu", back: backToSport, btn: backToSport } };
  m[sport.paused ? "Riprendi" : "Pausa"] = function () {
    if (sport.paused) { sport.t0 = Date.now(); sport.paused = false; if (sport.off) sportPower(1); haptic("resume"); }
    else { sport.acc += Date.now() - sport.t0; sport.paused = true; sport.pausedAt = Date.now(); sport.last = null; haptic("pause"); }
    saveState();
    backToSport();
  };
  m["Termina e salva"] = function () { endSport(true); };
  m["Elimina allenamento"] = function () { ask("Elimina?", function () { endSport(false); }, showSportMenu); };
  showList(m);
}

function endSport(keep) {
  clearInterval(sportTimer);
  sportTimer = undefined;
  if (!sport.paused) sport.acc += Date.now() - sport.t0;
  var file = sport.f;
  var e = {
    f: file,
    d: sport.start, t: sport.type,
    s: Math.floor(sport.acc / 1000), m: Math.round(sport.dist),
    bpm: sport.hrN ? Math.round(sport.hrSum / sport.hrN) : 0
  };
  sport = null;
  saveState();
  haptic(keep ? "ok" : "stop");
  Bangle.setGPSPower(0, APP);
  stopHR();
  applyCardio();
  if (!keep) { trackErase(file); showClock(); return; }

  var log = readLog();
  log.push(e);
  while (log.length > 20) trackErase(log.shift().f);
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

