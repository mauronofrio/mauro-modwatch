// ---------------------------------------------------------------
//  LUCE: c'è sempre, ma di giorno più tenue (lo schermo si legge già da solo)
//  Al buio basta comunque per vedere tutto. Torcia: sempre al massimo.
// ---------------------------------------------------------------
var lightNow, lightSys;
function applyLight() {
  if (lightSys === undefined) lightSys = sysGet("brightness", 1);      // si rilegge quando cambia (sysSet)
  var h = new Date().getHours(), v = lightSys;
  if (h >= 8 && h < 18) v = Math.min(v, cfg.dayLight);
  if (mode == "torch") v = 1;
  if (v == lightNow || !Bangle.setLCDBrightness) return;
  lightNow = v;
  Bangle.setLCDBrightness(v);
}
// Uscendo da ModWatch torna la luminosità impostata
E.on("kill", function () { if (Bangle.setLCDBrightness) Bangle.setLCDBrightness(sysGet("brightness", 1)); });
