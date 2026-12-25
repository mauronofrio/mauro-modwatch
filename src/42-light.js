// ---------------------------------------------------------------
//  LUCE e RISPARMIO ENERGETICO
//  Una luminosità sola: lo schermo si legge da solo alla luce, chi lo accende è al buio, a qualunque ora.
//  Torcia: sempre al massimo.
// ---------------------------------------------------------------
var LIGHT_MIN = 0.05, lightNow, lightSys;
// Vero se il risparmio energetico è acceso e comprende k
function eco(k) { return cfg.eco && cfg[k]; }
function applyLight() {
  if (lightSys === undefined) lightSys = sysGet("brightness", 1);      // si rilegge quando cambia (sysSet)
  var v = lightSys;
  if (eco("ecoDim")) v = Math.max(LIGHT_MIN, v / 2);
  if (mode == "torch") v = 1;
  if (v == lightNow || !Bangle.setLCDBrightness) return;
  lightNow = v;
  Bangle.setLCDBrightness(v);
}
// Prova una luminosità mentre la si sceglie; senza valore torna quella impostata
function tryLight(v) {
  lightNow = undefined;
  if (v === undefined) applyLight(); else if (Bangle.setLCDBrightness) Bangle.setLCDBrightness(v / 100);
}
// Quanto resta accesa la luce (0 = sempre)
function applyTimeout() {
  var t = sysGet("timeout", 10);
  Bangle.setLCDTimeout(eco("ecoLight") ? Math.min(t || 5, 5) : t);
}
function applyEco() { applyLight(); applyTimeout(); if (!bleT) bleSlow(); }
// Uscendo da ModWatch torna la luminosità impostata
E.on("kill", function () { if (Bangle.setLCDBrightness) Bangle.setLCDBrightness(sysGet("brightness", 1)); });
