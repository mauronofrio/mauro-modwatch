// ---------------------------------------------------------------
//  UN SOLO TELEFONO: chi non è il proprietario non si collega
//  Il controllo è in modwatch.5.boot.js, quindi vale con qualunque app aperta.
//  Un dispositivo nuovo entra solo dopo aver cancellato tutti i dati da qui.
// ---------------------------------------------------------------
var TRFILE = "modwatch.trust.json";     // own: il telefono, dev: i computer di chi sviluppa
var newAsked = 0;

// Chiamata dal controllo quando ha appena respinto uno sconosciuto. Al massimo ogni 10 minuti
global.mwNew = function () {
  if (UI.busy || sport || Date.now() - newAsked < 600000) return;
  newAsked = Date.now();
  if (!isDnd()) haptic("pause");
  showNewPhone(goHome);
};
// Codice di abbinamento (lo chiede il file di boot): va digitato sul telefono, entro 30 s
var passOn;
global.mwPass = function (k) {
  if (sport) return;
  if (mode == "ring") ringQ.unshift(ringNow);          // stava suonando: riprende dopo il codice
  if (!isDnd()) haptic("pause");
  openApp(function () {
    appHead("bt", "Abbinamento");
    g.setColor(FG).setFontAlign(0, 0);
    say(k.substr(0, 3) + " " + k.substr(3), 88, 84, 44);
    g.setFontMW(16);
    g.wrapString(T("Inseriscilo sul telefono"), 164).forEach(function (l, i) { g.drawString(l, 88, 136 + i * 20); });
  }, goHome, 0, goHome, { awake: 40, busy: 1, btn: goHome, close: function () { passOn = 0; } });
  passOn = 1;
};
global.mwPassDone = function () { if (passOn) { haptic("ok"); goHome(); } };
function showNewPhone(back) {
  openApp(function () {
    appHead("phone", "Nuovo telefono");
    g.setColor(FG).setFontMW(16).setFontAlign(0, 0);
    g.wrapString(T("Per collegarlo si cancellano prima tutti i dati dell'orologio"), 164)
      .forEach(function (l, i) { g.drawString(l, 88, 52 + i * 20); });
    btns("RIFIUTA", "CANCELLA");
  }, function (x, y) {
    if (y < 134) return;
    if (x < 88) back(); else ask("Cancellare tutto?", wipeWatch, back);
  }, 0, back, { awake: 20 });
}
function showPhoneMenu() {
  var t = require("Storage").readJSON(TRFILE, 1) || {};
  E.showAlert(t.own ? T("Abbinato. Altri telefoni non possono collegarsi.") : T("Nessuno abbinato: il primo che si collega diventa il tuo."),
    T("Telefono")).then(showSystemMenu);
}

// File da cancellare: tutto ciò che non è un programma. Dati di ModWatch, salute, quadranti, dati di altre app
function dataFiles() {
  var S = require("Storage"), keep = ["setting.json", "welcome.json", TRFILE];
  S.list(/\.info$/).forEach(function (f) { keep = keep.concat(f, ((S.readJSON(f, 1) || {}).files || "").split(",")); });
  return S.list(/^[^.]/, { sf: false }).filter(function (f) { return keep.indexOf(f) < 0; });
}
function wipeWatch() {
  var S = require("Storage"), dev = (S.readJSON(TRFILE, 1) || {}).dev;
  appHead("phone", "Nuovo telefono");
  g.setColor(FG).setFontAlign(0, 0);
  say(T("Cancello..."), 88, 90, 20);
  E.removeAllListeners("kill");                         // altrimenti lo stato verrebbe riscritto uscendo
  S.writeJSON(TRFILE, { own: "-", dev: dev });          // intanto non entra nessuno
  NRF.disconnect();
  setTimeout(function () {
    try { NRF.eraseBonds(); } catch (e) {}
    S.list(/^[^.]/, { sf: true }).forEach(function (f) { S.open(f, "r").erase(); });     // tracciati
    dataFiles().forEach(function (f) { S.erase(f); });
    S.writeJSON(TRFILE, { dev: dev });                  // il prossimo che si collega è il nuovo proprietario
    setTimeout(function () { E.reboot(); }, 1000);      // riavvio completo: azzera anche passi e dati in memoria
  }, 1500);
}
