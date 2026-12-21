// ---------------------------------------------------------------
//  VIBRAZIONI
//  Ogni azione importante ha un ritmo diverso, riconoscibile senza guardare.
// ---------------------------------------------------------------
var STRENGTH = [0, 0.7, 1];
var HAPTIC = {               // durate in ms, alternate: vibra, pausa, vibra...
  start:  [180],             // avvio: una lunga
  stop:   [70, 90, 70],      // fine o azzeramento: due corte
  pause:  [70],              // pausa: una corta
  resume: [110],             // ripresa: una media
  lap:    [40],              // giro
  tick:   [30],              // impostazione cambiata
  ok:     [60, 70, 140],     // riuscito: corta e lunga
  err:    [350]              // errore
};
function haptic(n) {
  if (!cfg.actBuzz) return;
  var p = HAPTIC[n], i = 0;
  function next() {
    if (i >= p.length) return;
    Bangle.buzz(p[i], STRENGTH[cfg.actBuzz]).then(function () {
      setTimeout(next, p[i + 1] || 0);
      i += 2;
    });
  }
  next();
}
// Vibrazione breve a ogni pressione del tasto (valori provati al polso: 50 ms, 0.7)
function btnFeedback() { if (cfg.btnBuzz) Bangle.buzz(50, STRENGTH[cfg.btnBuzz]); }
