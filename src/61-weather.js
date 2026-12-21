// ---------------------------------------------------------------
//  METEO: adesso e prossimi giorni
//  Tipo di tempo: 0 temporale, 1 pioggia, 2 neve, 3 nebbia, 4 sereno, 5 poco nuvoloso, 6 nuvoloso
// ---------------------------------------------------------------
function skyOf(code) {                  // codici OpenWeatherMap (200-804)
  if (!code) return -1;
  if (code < 300) return 0;
  if (code < 600) return 1;
  if (code < 700) return 2;
  if (code < 800) return 3;
  return code == 800 ? 4 : code < 803 ? 5 : 6;
}
function skyOfByte(b) { return [0, 1, -1, 1, 2, 3, (b & 31) ? (b & 31) < 3 ? 5 : 6 : 4, -1][b >> 5]; }   // formato compatto

// Previsioni: il telefono invia tutto in un blocco binario (Gadgetbridge 0.86 o successivo)
function parseForecast(d) {
  var b = atob(d.split("\n").join("")), o = 38, n, i, out = [];
  function u(i) { return b.charCodeAt(i); }
  function s(i) { var v = u(i); return v > 127 ? v - 256 : v; }
  if (b.length <= o) return out;
  n = u(o++);
  if (n) o += 4 + n * 6;                // previsioni orarie: non usate
  n = u(o++);
  for (i = 0; i < n; i++) out.push({ h: s(o + i), l: s(o + n + i), k: skyOfByte(u(o + 2 * n + i)), r: u(o + 5 * n + i) });
  return out;
}
function gotWeather(e) {
  weather = weather || {};
  if (e.v == 2) {
    // Gadgetbridge recente manda solo questo formato: dentro ci sono anche i valori di adesso
    var b = e.d ? atob(e.d.split("\n").join("")) : "";
    if (b.length < 9) return;
    var u = function (i) { return b.charCodeAt(i); }, k = function (i) { return (u(i) > 127 ? u(i) - 256 : u(i)) + 273.15; };
    Object.assign(weather, { temp: k(0), hi: k(1), lo: k(2), hum: u(3), k: skyOfByte(u(6)), wind: (u(7) + u(8) * 256) / 100, time: Date.now() });
    if (e.l) weather.loc = e.l;
    if (e.c) weather.txt = e.c;
    var fc = parseForecast(e.d);
    if (fc.length) { weather.days = fc; weather.dt = Date.now(); }
  } else {
    var days = weather.days, dt = weather.dt;
    weather = { temp: e.temp, hum: e.hum, txt: e.txt, wind: e.wind, loc: e.loc, hi: e.hi, lo: e.lo, k: skyOf(e.code), time: Date.now() };
    if (days) { weather.days = days; weather.dt = dt; }
    askForecast();
  }
  require("Storage").writeJSON(WFILE, weather);
  drawClock();
  drawPage();
}

function skyIcon(k, x, y) {             // 20x16
  if (k == 4 || k == 5) {
    g.setColor("#ff0").fillCircle(x + 8, y + 7, 4);
    for (var i = 0; i < 4; i++) g.drawLine(x + [8, 1, 3, 13][i], y + [0, 7, 2, 2][i], x + [8, 15, 13, 3][i], y + [14, 7, 12, 12][i]);
    if (k == 4) return;
    g.setColor(FG).fillCircle(x + 10, y + 11, 3).fillCircle(x + 15, y + 10, 4).fillRect(x + 9, y + 11, x + 18, y + 14);
    return;
  }
  if (k < 0) return;
  g.setColor(FG).fillCircle(x + 5, y + 6, 4).fillCircle(x + 11, y + 4, 4).fillCircle(x + 15, y + 6, 3).fillRect(x + 4, y + 6, x + 16, y + 9);
  if (k == 0) g.setColor("#ff0").fillPoly([x + 11, y + 9, x + 6, y + 13, x + 10, y + 13, x + 8, y + 17, x + 14, y + 12, x + 10, y + 12]);
  else if (k == 1) g.setColor("#0ff").drawLine(x + 5, y + 11, x + 3, y + 15).drawLine(x + 10, y + 11, x + 8, y + 15).drawLine(x + 15, y + 11, x + 13, y + 15);
  else if (k == 2) g.setColor("#0ff").fillRect(x + 4, y + 12, x + 5, y + 13).fillRect(x + 9, y + 14, x + 10, y + 15).fillRect(x + 14, y + 12, x + 15, y + 13);
  else if (k == 3) g.drawLine(x + 2, y + 12, x + 17, y + 12).drawLine(x + 4, y + 15, x + 15, y + 15);
}
function deg(v) { return v + "\xB0"; }

function drawWeather() {
  var w = weather;
  pageTitle("cloud", "#0ff", w && w.loc ? String(w.loc).substr(0, 12) : "Meteo");
  g.setColor(FG).setFontAlign(0, 0);
  if (!w || w.temp === undefined) {
    say(T("Nessun dato meteo"), 88, 70, 18);
    say(T("Arriva dal telefono"), 88, 96, 16);
    say("(Gadgetbridge)", 88, 116, 16);
    return;
  }
  var t = String(Math.round(w.temp - 273.15)), tw;
  g.setFont("Vector", 52).drawString(t, 82, 54);
  tw = g.stringWidth(t);
  g.drawCircle(82 + tw / 2 + 8, 36, 4);                 // simbolo dei gradi
  skyIcon(w.k === undefined ? -1 : w.k, 12, 46);
  if (w.hi !== undefined) {
    g.setFont("Vector", 16).setColor("#f00").drawString(deg(Math.round(w.hi - 273.15)), 156, 42);
    g.setColor(g.theme.dark ? "#0ff" : "#00f").drawString(deg(Math.round(w.lo - 273.15)), 156, 64);
  }
  g.setColor(FG).setFont("Vector", 18).drawString(fit(w.txt || "", 164), 88, 92);
  if (w.hum !== undefined) say(T("Umidità") + " " + w.hum + "%", 88, 112, 14);
  if (w.wind !== undefined) say(T("Vento") + " " + Math.round(w.wind) + " km/h", 88, 127, 14);
  say(T("Aggiornato") + " " + clk(new Date(w.time)), 88, 142, 14);
  if (w.days && w.days.length) { g.setColor(accent()); say(T("Tocca: prossimi giorni"), 88, 158, 14); }
}
function openForecast() {
  if (!weather || !weather.days || !weather.days.length) return;
  openApp(function () {
    appHead("cloud", "Prossimi giorni");
    var d0 = new Date(weather.dt);
    weather.days.slice(0, 5).forEach(function (x, i) {  // il primo è domani
      var y = 45 + i * 28, d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1 + i, 12);
      g.setColor(FG).setFont("Vector", 18).setFontAlign(-1, 0).drawString(GIORNI[d.getDay()], 8, y);
      skyIcon(x.k, 48, y - 8);
      g.setColor(FG).setFont("Vector", 18).setFontAlign(1, 0).drawString(deg(x.h), 104, y);
      g.setColor(g.theme.dark ? "#0ff" : "#00f").setFont("Vector", 16).drawString(deg(x.l), 140, y);
      say(x.r + "%", 174, y, 12);
    });
  }, function () {}, 0, function () { goTo("weather"); });
}
PAGES.weather = { mod: "meteo", draw: drawWeather, tap: openForecast };
PHONE.weather = gotWeather;
