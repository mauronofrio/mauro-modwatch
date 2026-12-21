// ---------------------------------------------------------------
//  PAGINE (swipe a sinistra dal quadrante, una funzione per pagina)
//  quadrante -> battito -> passi -> sonno -> meteo -> portafoglio -> app -> impostazioni
//  Swipe a destra torna indietro, il tasto torna al quadrante.
//  Le pagine dei moduli spenti non compaiono.
// ---------------------------------------------------------------
var page = 0, pages = ["face"];
var hrLog = (require("Storage").readJSON(STFILE, 1) || {}).hr || [], hrLive = 0;

function buildPages() {
  pages = ["face"];
  if (cfg.cardio) pages.push("hr");
  if (cfg.passi) pages.push("steps");
  if (cfg.sleep) pages.push("sleep");
  if (cfg.meteo) pages.push("weather");
  if (cfg.wallet) pages.push("wallet");
  pages.push("apps");
  pages.push("settings");
}

function goPage(i) {
  closeApp();
  L = null;
  buildPages();
  page = Math.max(0, Math.min(pages.length - 1, i));
  var p = pages[page];
  if (p == "face") return showClock();
  mode = "page";
  E.showMenu();
  Bangle.setUI({
    mode: "custom",
    btn: showClock,
    swipe: function (lr) { if (lr < 0) goPage(page + 1); else if (lr > 0) goPage(page - 1); },
    touch: function (n, e) {
      if (!e) return;
      var p = pages[page];
      if (p == "hr") { if (e.y > 108) openHist("hr", "hr"); else startLiveHR(); }
      else if (p == "steps") openHist("steps", "steps");
      else if (p == "sleep") openHist("sleep", "sleep");
      else if (p == "weather") openForecast();
      else if (p == "settings") showMainMenu();
      else if (p == "wallet") walletTap();
      else if (p == "apps") tapApps(e.x, e.y);
    }
  });
  drawPage();
}

function drawPage() {
  if (mode != "page") return;
  FG = g.theme.fg; BG = g.theme.bg;
  g.reset().clear();
  var p = pages[page];
  if (p == "hr") drawHR();
  else if (p == "steps") drawSteps();
  else if (p == "sleep") drawSleep();
  else if (p == "weather") drawWeather();
  else if (p == "settings") drawSettings();
  else if (p == "wallet") drawWallet();
  else if (p == "apps") drawApps();
  // pallini di navigazione in basso
  var n = pages.length, x0 = 88 - (n - 1) * 5;
  for (var i = 0; i < n; i++) {
    if (i == page) g.setColor(accent()).fillCircle(x0 + i * 10, 171, 3);
    else g.setColor(FG).drawCircle(x0 + i * 10, 171, 2);
  }
}

// Titolo centrato in alto: icona + testo, come blocco unico
function pageTitle(ic, c, txt) {
  txt = T(txt);
  g.setFont("Vector", 18);
  var iw = ic ? 22 : 0;
  var x0 = Math.round(88 - (iw + g.stringWidth(txt)) / 2);
  if (ic) icon(ic, x0, 6, c);
  g.setColor(FG).setFont("Vector", 18).setFontAlign(-1, 0).drawString(txt, x0 + iw, 14);
}

// --- Battito ---------------------------------------------------
function startLiveHR() {
  if (hrLive) return;
  hrLive = 1;
  Bangle.setHRMPower(1, APP);
  haptic("start");
  drawPage();
  setTimeout(function () { hrLive = 0; stopHR(); haptic("stop"); drawPage(); }, 30000);
}

function drawHR() {
  pageTitle("heart", "#f00", "Battito");
  g.setColor(FG).setFont("Vector", 56).setFontAlign(0, 0).drawString(lastBpm ? String(lastBpm) : "--", 88, 56);
  g.setFont("6x8", 1).drawString("bpm", 88, 86);
  var st = hrLive ? T("Misura in corso...") : T("Tocca per misurare ora");
  g.setColor(hrLive ? "#f00" : FG).drawString(st, 88, 100);
  if (hrLog.length) {
    var mn = 999, mx = 0;
    hrLog.forEach(function (e) { mn = Math.min(mn, e.b); mx = Math.max(mx, e.b); });
    g.setColor(FG).drawString("min " + mn + "   max " + mx, 88, 113);
    var lo = Math.max(30, mn - 10), hi = mx + 10, bw = Math.floor(160 / 24);
    hrLog.forEach(function (e, i) {
      var h = Math.max(2, Math.round(28 * (e.b - lo) / (hi - lo)));
      g.setColor("#f00").fillRect(8 + i * bw, 150 - h, 8 + i * bw + bw - 2, 150);
    });
  }
  g.setColor(accent()).drawString(T("Tocca qui: storico"), 88, 160);
}

// --- Passi -----------------------------------------------------
function drawSteps() {
  var s = stepsToday(), p = pct("steps");
  pageTitle("steps", accent(), "Passi");
  g.setColor(FG).setFont("Vector", 44).setFontAlign(0, 0).drawString(fmtNum(s), 88, 52);
  g.setFont("6x8", 1).drawString(T("obiettivo") + " " + fmtNum(cfg.goal), 88, 78);
  g.drawRect(16, 88, 160, 98);
  g.setColor(accent()).fillRect(18, 90, 18 + Math.round(140 * p), 96);
  var cols = [["KM", val("dist")], ["KCAL", val("kcal")], [T("META"), val("goal")]];
  cols.forEach(function (c, i) {
    var cx = 30 + i * 58;
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(c[0], cx, 116);
    g.setFont("Vector", 20).drawString(c[1], cx, 136);
  });
  g.setColor(accent()).setFont("6x8", 1).drawString(T("Tocca: storico"), 88, 158);
}

// --- Impostazioni ----------------------------------------------
function drawSettings() {
  pageTitle("gear", FG, "Impostazioni");
  drawGear(88, 86, 40, accent());
  g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(T("Tocca per aprire"), 88, 148);
}
