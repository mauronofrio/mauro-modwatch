// Portafoglio dimostrativo, tolto da ModWatch il 2026-12-22: il Bangle.js 2 non ha NFC.
// Per rimetterlo: riportarlo in src/, aggiungere "wallet" a ORDER (29-pages.js) e cfg.wallet.
// --- Portafoglio (DIMOSTRATIVO) ------------------------------------
// Il Bangle.js 2 non ha NFC: questa è solo l'interfaccia del futuro orologio,
// non effettua nessun pagamento reale.
function drawCard() {
  g.setColor(accent()).fillRect({ x: 14, y: 34, x2: 161, y2: 122, r: 10 });
  g.setColor("#ff0").fillRect({ x: 26, y: 56, x2: 46, y2: 72, r: 3 });         // chip
  g.setColor(BG).drawLine(26, 64, 46, 64).drawLine(36, 56, 36, 72);
  for (var r = 6; r <= 14; r += 4) g.setColor(BG).drawCircle(136, 64, r);       // simbolo contactless
  g.setColor(accent()).fillRect(120, 50, 134, 78);
  g.setColor(BG).setFont("Vector", 16).setFontAlign(-1, 0).drawString("**** 0000", 26, 96);
  g.setFont("6x8", 1).drawString(T("CARTA DEMO"), 26, 112);
}
function drawWallet() {
  pageTitle("card", accent(), "Portafoglio");
  drawCard();
  var txt = cfg.payLocked ? T("Bloccato: sblocca dal telefono") :
            Date.now() < pinOkUntil ? T("Tocca per pagare (demo)") : T("Tocca e inserisci il codice");
  g.setColor(cfg.payLocked ? "#f00" : FG).setFontAlign(0, 0);
  say(txt, 88, 142, 14);
}
PAGES.wallet = { mod: "wallet", draw: drawWallet, tap: function () { walletTap(); } };
// Dal telefono: imposta il codice dei pagamenti e sblocca il portafoglio
PHONE.paypin = function (e) {
  if (!/^[0-9]{4}$/.test(String(e.pin))) return;
  cfg.payPin = String(e.pin); cfg.payLocked = false; pinOkUntil = 0; pinTries = 0;
  save();
  drawPage();
};

// --- Codice di sblocco dei pagamenti -------------------------------
// Dopo il codice giusto si può pagare per 24 ore senza reinserirlo,
// finché l'orologio non viene messo in carica (= tolto dal polso).
// 3 errori: portafoglio bloccato, si sblocca solo dal telefono.
var pinOkUntil = 0, pinTries = 0;
var PINKEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "X", "0", "<"];

function walletTap() {
  if (cfg.payLocked) return showWalletLocked();
  if (Date.now() < pinOkUntil) return startPay();
  showPinPad();
}

function backToWallet() { goTo("wallet"); }

function showPinPad() {
  var entered = "", msg = T("Inserisci il codice");

  function draw() {
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(msg, 88, 10);
    for (var i = 0; i < 4; i++) {
      var x = 61 + i * 18;
      if (i < entered.length) g.setColor(accent()).fillCircle(x, 28, 5);
      else g.setColor(FG).drawCircle(x, 28, 5);
    }
    PINKEYS.forEach(function (k, i) {
      var x0 = 4 + (i % 3) * 57, y0 = 44 + Math.floor(i / 3) * 33;
      g.setColor(FG).drawRect({ x: x0, y: y0, x2: x0 + 53, y2: y0 + 29, r: 6 });
      g.setColor(k == "X" ? "#f00" : FG).setFont("Vector", 18).setFontAlign(0, 0).drawString(k, x0 + 27, y0 + 15);
    });
  }

  function key(k) {
    if (k == "X") return backToWallet();
    if (k == "<") { entered = entered.substr(0, Math.max(0, entered.length - 1)); return draw(); }
    entered += k;
    draw();
    if (entered.length < 4) return;
    if (entered == cfg.payPin) {
      pinTries = 0;
      pinOkUntil = Date.now() + 24 * 3600000;
      haptic("ok");
      startPay();
    } else {
      pinTries++;
      haptic("err");
      entered = "";
      if (pinTries >= 3) { pinTries = 0; cfg.payLocked = true; save(); return showWalletLocked(); }
      var left = 3 - pinTries;
      msg = T("Errato. Tentativi rimasti:") + " " + left;
      draw();
    }
  }

  screen("pin", {
    swipe: function (lr) { if (lr > 0) backToWallet(); },
    touch: function (n, e) {
      if (!e || e.y < 44) return;
      var c = Math.max(0, Math.min(2, Math.floor((e.x - 4) / 57)));
      var r = Math.max(0, Math.min(3, Math.floor((e.y - 44) / 33)));
      key(PINKEYS[r * 3 + c]);
    }
  });
  draw();
}

function showWalletLocked() {
  screen("pin", { swipe: function (lr) { if (lr > 0) backToWallet(); } });
  g.reset().clear();
  pageTitle("card", "#f00", "Portafoglio");
  g.setColor("#f00").setFont("Vector", 20).setFontAlign(0, 0).drawString(T("Bloccato"), 88, 60);
  g.setColor(FG).setFont("6x8", 1);
  g.drawString(T("Troppi codici errati."), 88, 92);
  g.drawString(T("Sbloccalo dall'app"), 88, 106);
  g.drawString(T("sul telefono."), 88, 118);
}
function startPay() {
  var t0 = Date.now(), payIv;
  screen("pay", { close: function () { if (payIv) clearInterval(payIv); } });
  payIv = setInterval(function () {
    var el = Date.now() - t0;
    FG = g.theme.fg; BG = g.theme.bg;
    g.reset().clear();
    pageTitle("card", accent(), "Portafoglio");
    if (el < 3000) {
      var k = Math.floor(el / 250) % 4;
      for (var i = 0; i <= k; i++) g.setColor(accent()).drawCircle(88, 84, 14 + i * 14);
      g.setColor(FG).setFont("Vector", 16).setFontAlign(0, 0).drawString(T("Avvicina al POS"), 88, 150);
    } else {
      clearInterval(payIv); payIv = undefined;
      g.setColor(FG).setFont("Vector", 20).setFontAlign(0, 0).drawString(T("Demo completata"), 88, 66);
      g.setFont("6x8", 1).drawString(T("Nessun pagamento reale:"), 88, 100);
      g.drawString(T("il Bangle.js 2 non ha NFC."), 88, 112);
      g.drawString(T("Tasto: quadrante"), 88, 150);
    }
  }, 250);
}
