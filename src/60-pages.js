// ---------------------------------------------------------------
//  PAGINE (swipe a sinistra dal quadrante, una funzione per pagina)
//  quadrante -> battito -> passi -> meteo -> impostazioni
//  Swipe a destra torna indietro, il tasto torna al quadrante.
//  Le pagine dei moduli spenti non compaiono.
// ---------------------------------------------------------------
var page = 0, pages = ["face"];
var hrLog = (require("Storage").readJSON(STFILE, 1) || {}).hr || [], hrLive = 0;

function buildPages() {
  pages = ["face"];
  if (cfg.cardio) pages.push("hr");
  if (cfg.passi) pages.push("steps");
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
      if (p == "hr") startLiveHR();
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
      var h = Math.max(2, Math.round(38 * (e.b - lo) / (hi - lo)));
      g.setColor("#f00").fillRect(8 + i * bw, 160 - h, 8 + i * bw + bw - 2, 160);
    });
  }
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
    g.setFont("Vector", 20).drawString(c[1], cx, 138);
  });
}

// --- Impostazioni ----------------------------------------------
function drawSettings() {
  pageTitle("gear", FG, "Impostazioni");
  drawGear(88, 86, 40, accent());
  g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(T("Tocca per aprire"), 88, 148);
}

// --- Meteo -----------------------------------------------------
function drawWeather() {
  var w = weather;
  pageTitle("pin", "#0ff", w && w.loc ? String(w.loc).substr(0, 12) : "Meteo");
  if (!w) {
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0);
    g.drawString(T("Nessun dato meteo"), 88, 70);
    g.drawString(T("Arriva dal telefono"), 88, 90);
    g.drawString("(Gadgetbridge)", 88, 102);
    return;
  }
  var t = String(Math.round(w.temp - 273.15));
  g.setColor(FG).setFont("Vector", 56).setFontAlign(0, 0).drawString(t, 82, 58);
  var tw = g.stringWidth(t);
  g.drawCircle(82 + tw / 2 + 8, 38, 4);                 // simbolo dei gradi
  g.setFont("Vector", 18).drawString(String(w.txt || "").substr(0, 16), 88, 98);
  g.setFont("6x8", 1);
  if (w.hum !== undefined) g.drawString(T("Umidità") + " " + w.hum + "%", 88, 120);
  if (w.wind !== undefined) g.drawString(T("Vento") + " " + Math.round(w.wind) + " km/h", 88, 132);
  var d = new Date(w.time);
  g.drawString(T("Aggiornato") + " " + clk(d), 88, 152);
}

