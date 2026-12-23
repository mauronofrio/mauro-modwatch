// --- Cronometro --------------------------------------------------
function swTime() { return sw.acc + (sw.run ? Date.now() - sw.t0 : 0); }
function fmtSw(ms) {
  var t = Math.floor(ms / 100), d = t % 10, s = Math.floor(t / 10) % 60,
      m = Math.floor(t / 600) % 60, h = Math.floor(t / 36000);
  return (h ? h + ":" + pad(m) : pad(m)) + ":" + pad(s) + "." + d;
}
function drawSwApp(tick) {
  if (tick) {
    if (!sw.run) return;
    g.reset().clearRect(0, 40, 175, 84);
  } else appHead("stopwatch", "Cronometro");
  var t = swTime(), txt = fmtSw(t);
  g.setColor(FG).setFontMW(txt.length > 7 ? 28 : 36).setFontAlign(0, 0).drawString(txt, 88, 62);
  if (tick) return;
  g.setFontMW(15);
  for (var i = sw.laps.length - 1, row = 0; i >= 0 && row < 3; i--, row++) {
    var lap = sw.laps[i] - (i ? sw.laps[i - 1] : 0);
    g.setColor(row ? FG : accent()).setFontAlign(-1, 0).drawString(T("Giro") + " " + (i + 1), 14, 95 + row * 17);
    g.setFontAlign(1, 0).drawString(fmtSw(lap), 162, 95 + row * 17);
  }
  if (sw.run) btns("GIRO", "STOP");
  else if (t > 0) btns("AZZERA", "AVVIA");
  else btns("AVVIA");
}
function touchSwApp(x, y) {
  if (y < 136) return;
  var t = swTime();
  if (sw.run) {
    if (x < 88) { sw.laps.push(t); if (sw.laps.length > 99) sw.laps.shift(); haptic("lap"); }
    else { sw.acc = t; sw.run = false; haptic("pause"); }
  } else if (t > 0 && x < 88) { sw = { t0: 0, acc: 0, run: false, laps: [] }; haptic("stop"); }
  else { sw.t0 = Date.now(); sw.run = true; haptic("start"); }
  saveState();
}
function openSw() { openApp(drawSwApp, touchSwApp, 100); }
