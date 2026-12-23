// --- Passi -----------------------------------------------------
function drawSteps() {
  var s = stepsToday(), p = pct("steps");
  pageTitle("steps", accent(), "Passi");
  g.setColor(FG).setFontMW(44).setFontAlign(0, 0).drawString(fmtNum(s), 88, 52);
  say(T("obiettivo") + " " + fmtNum(cfg.goal), 88, 79, 14);
  g.drawRect(16, 88, 160, 98);
  g.setColor(accent()).fillRect(18, 90, 18 + Math.round(140 * p), 96);
  var cols = [["KM", val("dist")], ["KCAL", val("kcal")], [T("META"), val("goal")]];
  cols.forEach(function (c, i) {
    var cx = 30 + i * 58;
    g.setColor(FG).setFontAlign(0, 0);
    say(c[0], cx, 114, 14, 54);
    g.setFontMW(20).drawString(c[1], cx, 134);
  });
  g.setColor(accent());
  say(T("Tocca: storico"), 88, 157, 14);
}
PAGES.steps = { n: "Passi", ico: "steps", mod: "passi", draw: drawSteps, tap: function () { openHist("steps", "steps"); } };
