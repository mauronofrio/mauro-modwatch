
// ---------------------------------------------------------------
//  NOTIFICHE (swipe su)
// ---------------------------------------------------------------
function readMsgs() { return require("Storage").readJSON(MSGFILE, 1) || []; }

// Unico punto in cui si salvano: qui valgono i limiti, così la memoria non si riempie mai.
// Oltre cfg.notifMax si eliminano le più vecchie.
var BODYMAX = 400;                  // caratteri di testo conservati per notifica
var unread;                         // conteggio tenuto a mente: il quadrante lo chiede a ogni disegno
function writeMsgs(msgs) {
  while (msgs.length > cfg.notifMax) msgs.shift();
  unread = undefined;
  if (msgs.length) require("Storage").writeJSON(MSGFILE, msgs);
  else require("Storage").erase(MSGFILE);
}
function unreadCount() {
  if (unread === undefined) unread = readMsgs().filter(function (m) { return m.u; }).length;
  return unread;
}

function markRead(x) {
  var msgs = readMsgs(), changed = false;
  msgs.forEach(function (m) { if (m.d == x.d && m.u) { m.u = 0; changed = true; } });
  if (changed) writeMsgs(msgs);
}

// Schermata di una notifica: app in alto, mittente centrato, testo a capo automatico.
// Trascina su/giù per leggere i testi lunghi, swipe a destra per chiudere, tasto: quadrante.
// auto: appena arrivata. Resta "da leggere" finché non si tocca lo schermo o il tasto.
var msgAuto = 0;                    // 1 = notifica aperta da sola e non ancora toccata
function showMsg(x, then, auto) {
  msgAuto = auto ? 1 : 0;
  function seen() { if (to) clearTimeout(to); if (msgAuto) { msgAuto = 0; markRead(x); } }
  if (!auto) markRead(x);
  var off = 0, drawn = 0, q, to, LH = 19, TOP = 44;
  g.setFont("Vector", 16);
  var lines = g.wrapString(x.body || "", 158);
  var maxOff = Math.max(0, lines.length * LH - (176 - TOP - 4));
  var d = new Date(x.d);

  function draw() {
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    appIcon(x.src, 7, 5);
    g.setColor(accent()).setFont("Vector", 14).setFontAlign(-1, 0);
    g.drawString(fit(clk(d) + "  " + (x.src || T("Notifica")), 130), 42, 9);
    g.setColor(FG).setFont("Vector", 18);
    g.drawString(fit(x.title || "", 130), 42, 27);
    g.setColor(accent()).drawLine(8, TOP - 6, 167, TOP - 6);
    drawn = off;
    g.setClipRect(0, TOP - 4, 170, 175);
    body(TOP - 4, 175);
    g.setClipRect(0, 0, 175, 175);
    scrollBar(TOP - 4, off, maxOff);
  }
  function body(y0, y1) {                               // righe di testo nella striscia y0-y1
    g.setColor(FG).setFont("Vector", 16).setFontAlign(-1, -1);
    for (var i = Math.max(0, Math.floor((y0 - TOP + off) / LH)); i < lines.length; i++) {
      var y = TOP + i * LH - off;
      if (y > y1) return;
      g.drawString(lines[i], 9, y);
    }
  }
  function scroll() {
    q = undefined;
    if (mode != "msg" || drawn == off) return;
    var dy = drawn - off;
    drawn = off;
    scrollArea(TOP - 4, dy, body);
    scrollBar(TOP - 4, off, maxOff);
  }

  screen("msg", {
    close: function () { if (to) clearTimeout(to); },
    btn: function () { seen(); goHome(); },
    touch: function (n, e) { seen(); if (e) msgActions(x, function () { showMsg(x, then); }); },
    drag: function (e) { seen(); if (e.dy && maxOff) { off = Math.max(0, Math.min(maxOff, off - e.dy)); if (!q) q = setTimeout(scroll, 0); } },
    swipe: function (lr) { seen(); if (lr > 0) then(); }
  });
  draw();
  // Mostrata senza sbloccare lo schermo: nessun blocco la chiuderebbe, quindi lo fa un timer
  if (auto && Bangle.isLocked()) to = setTimeout(goHome, 15000);
}

// Letta o chiusa sul telefono: cosa fare lo decide cfg.notifSync (di serie resta in elenco)
PHONE["notify-"] = function (e) {
  var all = readMsgs();
  if (!cfg.notifSync || !all.some(function (m) { return m.id == e.id && (m.u || cfg.notifSync == 2); })) return;
  if (cfg.notifSync == 2) all = all.filter(function (m) { return m.id != e.id; });
  else all.forEach(function (m) { if (m.id == e.id) m.u = 0; });
  writeMsgs(all);
  drawClock();
};
PHONE.notify = function (e) {
  var msgs = readMsgs();
  // Stessa notifica aggiornata (es. chat con nuovi messaggi): sostituisce la vecchia
  msgs = msgs.filter(function (m) { return e.id === undefined || m.id != e.id; });
  var title = String(e.title || e.sender || e.subject || ""), body = String(e.body || "");
  if (e.subject && e.subject != title) body = e.subject + "\n" + body;           // oggetto delle email
  // Millisecondi interi: con i decimali, riletto dal file, il numero può non essere più identico
  var x = { id: e.id, u: 1, d: Math.round(Date.now()), src: String(e.src || "").substr(0, 24), title: title.substr(0, 40), body: body.substr(0, BODYMAX) };
  if (e.reply) x.r = 1;                // il telefono può rispondere a questa notifica
  msgs.push(x);
  writeMsgs(msgs);
  if (isDnd()) { drawClock(); return; }            // non disturbare: salva in silenzio
  if (cfg.notifBuzz) Bangle.buzz(200);
  // Schermo sbloccato = orologio in uso: basta la vibrazione, senza interrompere.
  // Una notifica apertasi da sola e mai toccata non conta come uso: la nuova la sostituisce.
  var inUse = !Bangle.isLocked() && !(mode == "msg" && msgAuto);
  if (inUse || UI.busy) { drawClock(); return; }
  if (cfg.notifLight) {
    Bangle.setLocked(false);        // si può scorrere subito, poi il blocco riporta dov'era
    Bangle.setLCDPower(1);
  }
  showMsg(x, goHome, 1);
};

// Toccando una notifica aperta: rispondi (se il telefono può), elimina (anche dal telefono), indietro
function msgActions(x, back) {
  var m = { "": { title: x.title || x.src || "Notifica", back: back } };
  if (x.r && connected()) m["Rispondi"] = { sub: function () { showReplies(x, back); } };
  m["Elimina"] = { btn: 1, act: function () { delMsg(x); haptic("stop"); showNotifs(); } };
  m["Indietro"] = back;
  showList(m);
}
function showReplies(x, back) {
  var m = { "": { title: "Rispondi", back: function () { msgActions(x, back); } } };
  cfg.replies.forEach(function (r) {
    m[r] = function () { gbSend({ t: "notify", id: x.id, n: "REPLY", msg: r }); haptic("ok"); showNotifs(); };
  });
  showList(m);
}
// Elimina dall'orologio; il telefono decide se cancellarla anche lì (impostazione dell'app)
function delMsg(x) {
  // Orario e numero insieme: due notifiche possono arrivare nello stesso millisecondo
  writeMsgs(readMsgs().filter(function (m) { return m.d != x.d || m.id !== x.id; }));
  if (x.id !== undefined) gbSend({ t: "notify", id: x.id, n: "DISMISS" });
}
function clearMsgs(back) {
  ask("Cancella tutte?", function () {
    readMsgs().forEach(function (m) { if (m.id !== undefined) gbSend({ t: "notify", id: m.id, n: "DISMISS" }); });
    writeMsgs([]); back();
  }, back);
}
function showNotifs() {
  var msgs = readMsgs();
  var m = { "": { title: "Notifiche", back: showClock, closeUD: 1 } };
  if (!msgs.length) m["Nessuna notifica"] = function () {};
  for (var i = msgs.length - 1; i >= 0; i--) {
    (function (x, i) {
      var d = new Date(x.d);
      m["n" + i] = {
        txt: String(x.title || x.src || T("Notifica")).substr(0, 24), note: clk(d) + " " + String(x.src || "").substr(0, 13),
        app: x.src, dot: x.u, sub: function () { showMsg(x, showNotifs); }
      };
    })(msgs[i], i);
  }
  if (msgs.length) m["Cancella tutte"] = { btn: 1, act: function () { clearMsgs(showNotifs); } };
  showList(m);
}
