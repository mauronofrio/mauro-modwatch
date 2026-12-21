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
  sportTimer = setInterval(drawSport, 1000);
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
  drawSport();
}

function drawSport() {
  if (mode != "sport") return;
  var ms = elapsed(), W = 176;
  g.reset().clear();
  g.setColor(accent()).setFont("Vector", 18).setFontAlign(0, 0).drawString(T(ACT[sport.type]).toUpperCase(), W / 2, 12);
  g.setColor(g.theme.fg).setFont("Vector", 40).drawString(fmtDur(Math.floor(ms / 1000)), W / 2, 44);
  g.setFont("Vector", 24).drawString(fmtKm(sport.dist), W / 2, 82);
  g.setFont("Vector", 20).drawString(paceStr(sport.type, ms, sport.dist), W / 2, 108);
  g.setColor("#f00").drawString((lastBpm || "--") + " bpm", W / 2, 132);
  g.setFont("6x8", 1);
  if (sport.paused) g.setColor(accent()).drawString(T("IN PAUSA"), W / 2, 156);
  else g.setColor(g.theme.fg).drawString(sport.fix ? "GPS ok" : T("Cerco GPS..."), W / 2, 156);
  g.setColor(g.theme.fg).drawString(T("Tasto: menu"), W / 2, 168);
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

