// --- Pagina App (griglia di icone) -------------------------------
function appList() {
  var a = [];
  if (cfg.sport) a.push(["Sport", "steps", showActMenu]);
  a.push(["Timer", "timer", openTimer]);
  a.push(["Crono", "stopwatch", openSw]);
  a.push(["Sveglie", "bell", showAlarms]);
  if (cfg.sport) a.push(["Storico", "list", showHistory]);
  return a;
}
function drawApps() {
  pageTitle(null, FG, "App");
  appList().forEach(function (x, i) {
    var cx = 30 + (i % 3) * 58, cy = 56 + Math.floor(i / 3) * 58;
    g.setColor(accent()).drawCircle(cx, cy, 20).drawCircle(cx, cy, 19);
    icon(x[1], cx - 8, cy - 8, FG);
    g.setColor(FG).setFont("6x8", 1).setFontAlign(0, 0).drawString(T(x[0]), cx, cy + 28);
  });
}
function tapApps(x, y) {
  var a = appList(), col = Math.min(2, Math.floor(x / 58.7)), row = Math.floor((y - 28) / 58);
  var it = row >= 0 ? a[row * 3 + col] : undefined;
  if (it) it[2]();
}
