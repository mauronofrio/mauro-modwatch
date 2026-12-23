// ---------------------------------------------------------------
//  COLLEGAMENTO COL TELEFONO (protocollo Gadgetbridge per Bangle.js)
//  Arrivano come GB({t: tipo, ...}); gbSend invia quelli in uscita.
// ---------------------------------------------------------------
var ownLink = !Bangle.musicControl;     // falso se c'è "Android Integration", che invia già stato e salute
function connected() { return !!NRF.getSecurityStatus().connected; }
function gbSend(o) {
  if (!connected()) return;
  Bluetooth.println("");
  Bluetooth.println(JSON.stringify(o));
}
function sendStatus() { if (ownLink) gbSend({ t: "status", bat: E.getBattery(), chg: Bangle.isCharging() ? 1 : 0 }); }
var fcAsked = 0;
function askForecast() {                // previsioni dei prossimi giorni, al massimo ogni ora
  if (!cfg.meteo || Date.now() - fcAsked < 3600000 || !connected()) return;
  fcAsked = Date.now();
  gbSend({ t: "weather", v: 2, f: true });
}
NRF.on("connect", function () {
  setTimeout(function () {
    if (ownLink) gbSend({ t: "ver", fw: process.env.VERSION, hw: process.env.HWVERSION, mw: VERSION });
    sendStatus();
    askForecast();
  }, 2000);
});
Bangle.on("charging", sendStatus);
// Ogni 10 minuti il firmware chiude un blocco di dati: il telefono li chiede quando vuole (mwhealth)
Bangle.on("health", sendStatus);

// PHONE[tipo] gestisce un messaggio in arrivo: ogni modulo aggiunge i suoi
// Per provarli senza telefono, dalla console:
//  GB({t:"notify", src:"WhatsApp", title:"Mario", body:"Ci vediamo alle 8?"})
//  GB({t:"weather", temp:290, hum:60, txt:"Nuvoloso", wind:12, loc:"Roma"})
var GB0 = global.GB;                    // "Android Integration", se c'è: riceve ciò che ModWatch non gestisce
global.GB = function (e) {
  if (!e) return;
  // Un byte nullo nel testo sarebbe l'inizio di un'immagine ("\0" + immagine, vedi emo): dal telefono non deve arrivare
  for (var k in e) if (typeof e[k] == "string" && e[k].indexOf("\0") >= 0) e[k] = e[k].split("\0").join("");
  if (PHONE[e.t]) PHONE[e.t](e);
  else if (GB0) GB0(e);
};

var actIv, recIv;
var PHONE = {
  // Dati in diretta chiesti dal telefono
  act: function (e) {
    if (actIv) clearInterval(actIv);
    actIv = undefined;
    Bangle.setHRMPower(e.hrm && cfg.sync ? 1 : 0, "mwact");
    if (!cfg.sync || !(e.hrm || e.stp)) return;
    var last = Bangle.getStepCount();
    actIv = setInterval(function () {
      if (!connected()) return PHONE.act({});
      var s = Bangle.getStepCount();
      gbSend({ t: "act", stp: s - last, hrm: e.hrm ? lastBpm : 0, rt: 1 });
      last = s;
    }, Math.max(1, e.int || 1) * 1000);
  },
  // L'app ModWatch chiede i blocchi di salute (vedi healthSend)
  mwhealth: function (e) { healthSend(e.from); },
  // Gadgetbridge recupera i dati che si è perso
  actfetch: function (e) {
    var n = 0;
    gbSend({ t: "actfetch", state: "start" });
    if (cfg.sync && hasHealth()) {
      var week = Date.now() - 7 * 86400000;
      require("health").readAllRecordsSince(new Date(Math.max(e.ts || 0, week) - 600000), function (r) {
        var ts = r.date.getTime() + 600000;            // il telefono vuole la fine del blocco
        if (ts < e.ts) return;
        gbSend({ t: "act", ts: ts, stp: r.steps, hrm: r.bpm, mov: r.movement, act: r.activity });
        n++;
      });
    }
    gbSend({ t: "actfetch", state: "end", count: n });
  },
  is_gps_active: function () { gbSend({ t: "gps_power", status: Bangle.isGPSOn() }); },
  // Tracciati degli allenamenti, nel formato dell'app Recorder
  listRecs: function (e) {
    var l = trackList().map(function (f) { return f.slice(12, 21); });
    if (e.id && e.id.length > 2) l = l.filter(function (x) { return x > e.id; });
    gbSend({ t: "actTrksList", list: cfg.sync ? l : [] });
  },
  fetchRec: function (e) {
    if (recIv) clearInterval(recIv);
    recIv = undefined;
    if (e.id == "stop" || !cfg.sync) return;
    var f = require("Storage").open("recorder.log" + e.id + ".csv", "r"), n = 0;
    gbSend({ t: "actTrk", log: e.id, lines: "erase", cnt: n });
    recIv = setInterval(function () {
      var s = "", l, i;
      for (i = 0; i < 4 && (l = f.readLine()) !== undefined; i++) s += l;
      gbSend({ t: "actTrk", log: e.id, lines: s || undefined, cnt: ++n });
      if (!s) { clearInterval(recIv); recIv = undefined; }
    }, 50);
  }
};
