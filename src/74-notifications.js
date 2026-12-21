
// ---------------------------------------------------------------
//  NOTIFICHE (swipe su)
//  Gadgetbridge (Android) invia al Bangle chiamate GB({...}).
//  Per provarle senza telefono, nella console dell'IDE:
//  GB({t:"notify", src:"WhatsApp", title:"Mario", body:"Ci vediamo alle 8?"})
//  GB({t:"weather", temp:290, hum:60, txt:"Nuvoloso", wind:12, loc:"Roma"})
//  GB({t:"paypin", pin:"1234"})   <- nuovo codice pagamenti + sblocco
// ---------------------------------------------------------------
function goHome() { if (sport) backToSport(); else showClock(); }
function readMsgs() { return require("Storage").readJSON(MSGFILE, 1) || []; }

function unreadCount() {
  return readMsgs().filter(function (m) { return m.u; }).length;
}

function markRead(x) {
  var msgs = readMsgs(), changed = false;
  msgs.forEach(function (m) { if (m.d == x.d && m.u) { m.u = 0; changed = true; } });
  if (changed) require("Storage").writeJSON(MSGFILE, msgs);
}

// Schermata di una notifica: app in alto, mittente centrato, testo a capo automatico.
// Trascina su/giù per leggere i testi lunghi, swipe a destra per chiudere, tasto: quadrante.
// auto: appena arrivata. Resta "da leggere" finché non si tocca lo schermo o il tasto.
var msgAuto = 0;                    // 1 = notifica aperta da sola e non ancora toccata
function showMsg(x, then, auto) {
  closeApp(); L = null; mode = "msg"; E.showMenu();
  msgAuto = auto ? 1 : 0;
  function seen() { if (msgAuto) { msgAuto = 0; markRead(x); } }
  if (!auto) markRead(x);
  var off = 0, LH = 19, TOP = 44;
  g.setFont("Vector", 16);
  var lines = g.wrapString(x.body || "", 158);
  var maxOff = Math.max(0, lines.length * LH - (176 - TOP - 4));
  var d = new Date(x.d);

  function draw() {
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    appIcon(x.src, 8, 9);
    g.setColor(accent()).setFont("6x8", 1).setFontAlign(-1, 0)
     .drawString(((x.src || T("Notifica")) + "  " + clk(d)).substr(0, 22), 36, 8);
    var fs = 18, t = String(x.title || "").substr(0, 24);
    while (fs > 12 && g.setFont("Vector", fs).stringWidth(t) > 134) fs--;
    g.setColor(FG).setFont("Vector", fs).setFontAlign(-1, 0).drawString(t, 36, 25);
    g.setColor(accent()).drawLine(8, TOP - 6, 167, TOP - 6);
    g.setClipRect(0, TOP - 4, 175, 175);
    g.setColor(FG).setFont("Vector", 16).setFontAlign(-1, -1);
    lines.forEach(function (l, i) {
      var y = TOP + i * LH - off;
      if (y > TOP - LH && y < 176) g.drawString(l, 9, y);
    });
    g.setClipRect(0, 0, 175, 175);
    if (maxOff > 0) {                                   // barra di scorrimento
      var view = 176 - TOP, total = view + maxOff, bh = Math.max(12, view * view / total);
      g.setColor(accent()).fillRect(172, TOP + (view - bh) * off / maxOff, 174, TOP + (view - bh) * off / maxOff + bh);
    }
  }

  Bangle.setUI({
    mode: "custom",
    btn: function () { seen(); goHome(); },
    touch: seen,
    drag: function (e) { seen(); if (e.dy && maxOff) { off = Math.max(0, Math.min(maxOff, off - e.dy)); draw(); } },
    swipe: function (lr) { seen(); if (lr > 0) then(); }
  });
  draw();
}

function GB(e) {
  // Dal telefono: imposta il codice dei pagamenti e sblocca il portafoglio
  // es. GB({t:"paypin", pin:"1234"})
  if (e && e.t == "paypin" && /^[0-9]{4}$/.test(String(e.pin))) {
    cfg.payPin = String(e.pin); cfg.payLocked = false; pinOkUntil = 0; pinTries = 0;
    save();
    drawPage();
    return;
  }
  if (e && e.t == "weather") {
    weather = { temp: e.temp, hum: e.hum, txt: e.txt, wind: e.wind, loc: e.loc, time: Date.now() };
    require("Storage").writeJSON(WFILE, weather);
    drawClock();
    drawPage();
    return;
  }
  // Notifica letta o cancellata sul telefono: la togliamo anche dall'orologio
  if (e && e.t == "notify-") {
    var all = readMsgs(), left = all.filter(function (m) { return m.id != e.id; });
    if (left.length != all.length) { require("Storage").writeJSON(MSGFILE, left); drawClock(); }
    return;
  }
  if (!e || e.t != "notify") return;
  var msgs = readMsgs();
  // Stessa notifica aggiornata (es. chat con nuovi messaggi): sostituisce la vecchia
  msgs = msgs.filter(function (m) { return e.id === undefined || m.id != e.id; });
  var x = { id: e.id, u: 1, d: Date.now(), src: e.src || "", title: e.title || e.sender || "", body: e.body || "" };
  msgs.push(x);
  while (msgs.length > 10) msgs.shift();
  require("Storage").writeJSON(MSGFILE, msgs);
  if (cfg.dnd) { drawClock(); return; }            // non disturbare: salva in silenzio
  if (cfg.notifBuzz) Bangle.buzz(200);
  // Schermo sbloccato = orologio in uso: basta la vibrazione, senza interrompere.
  // Una notifica apertasi da sola e mai toccata non conta come uso: la nuova la sostituisce.
  var inUse = !Bangle.isLocked() && !(mode == "msg" && msgAuto);
  if (inUse || mode == "ring") { drawClock(); return; }
  if (cfg.notifLight) {
    Bangle.setLocked(false);        // si può scorrere subito, poi il blocco riporta dov'era
    Bangle.setLCDPower(1);
  }
  showMsg(x, goHome, 1);
}

function showNotifs() {
  mode = "menu";
  var msgs = readMsgs();
  var m = { "": { title: "Notifiche", back: showClock, closeUD: 1 } };
  if (!msgs.length) m["Nessuna notifica"] = function () {};
  for (var i = msgs.length - 1; i >= 0; i--) {
    (function (x, i) {
      var d = new Date(x.d);
      var label = clk(d) + " " + String(x.title || x.src).substr(0, 14);
      if (m[label]) label += " #" + i;
      m[label] = { raw: 1, app: x.src, dot: x.u, sub: function () { showMsg(x, showNotifs); } };
    })(msgs[i], i);
  }
  if (msgs.length) m["Cancella tutte"] = function () { require("Storage").erase(MSGFILE); haptic("stop"); showNotifs(); };
  showList(m);
}
