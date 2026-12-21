// ---------------------------------------------------------------
//  CHIAMATE IN ARRIVO
//  Si mostrano sempre, anche con l'orologio in uso. Con Non disturbare
//  compaiono senza vibrare né accendere lo schermo.
// ---------------------------------------------------------------
var callNow, callIv, callTO;
PHONE.call = function (e) {
  if (e.cmd == "incoming") {
    callNow = { name: String(e.name || e.number || T("Sconosciuto")), number: String(e.name && e.number || "") };
    if (mode != "ring") showCall();
  } else {                              // risposto, rifiutato o terminato sul telefono
    callNow = undefined;
    if (mode == "call") endCall();
  }
};
function callQuiet() { if (callIv) clearInterval(callIv); callIv = undefined; }
function endCall() {
  callNow = undefined;
  nextRing();                           // eventuale sveglia rimasta in attesa, altrimenti quadrante
}
function showCall() {
  var loud = !isDnd();
  function quiet() { if (callIv) { callQuiet(); draw(); } else endCall(); }
  screen("call", {
    stay: 1, busy: 1, awake: loud ? 90 : 0,
    close: function () { callQuiet(); if (callTO) clearTimeout(callTO); callTO = undefined; },
    btn: quiet,                         // primo tocco silenzia, secondo chiude
    touch: function (n, e) {
      if (!e || e.y < 128) return;
      if (e.x < 88) { gbSend({ t: "call", n: "REJECT" }); haptic("stop"); endCall(); }
      else quiet();
    }
  });
  callTO = setTimeout(endCall, 90000);  // se il telefono non avvisa della fine
  if (loud) {
    Bangle.buzz(600);
    callIv = setInterval(function () { Bangle.buzz(600); }, 1500);
  }
  function draw() {
    appHead("phone", "Chiamata");
    g.setFont("Vector", 24);
    var l = g.wrapString(callNow.name, 164), y = l.length > 1 ? 62 : 74;
    g.setColor(FG).setFontAlign(0, 0).drawString(fit(l[0], 164), 88, y);
    if (l[1]) g.drawString(fit(l.slice(1).join(" "), 164), 88, y + 28);
    say(callNow.number, 88, 118, 16);
    g.setColor("#f00").fillRect({ x: 6, y: 132, x2: 84, y2: 170, r: 8 });
    g.setColor("#fff");
    say(T("RIFIUTA"), 45, 152, 15, 74);
    g.setColor(FG).drawRect({ x: 91, y: 132, x2: 169, y2: 170, r: 8 });
    say(callIv ? T("SILENZIA") : T("CHIUDI"), 130, 152, 15, 74);
  }
  draw();
}
