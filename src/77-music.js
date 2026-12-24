// ---------------------------------------------------------------
//  MUSICA E TROVA TELEFONO
// ---------------------------------------------------------------
var music = {};
PHONE.musicinfo = function (e) { music.track = e.track; music.artist = e.artist; musicDirty(); };
PHONE.musicstate = function (e) { music.play = e.state == "play"; musicDirty(); };
function musicDirty() { if (appDraw == drawMusic) drawMusic(); }

function drawMusic() {
  appHead("note", "Musica");
  g.setColor(FG).setFontMW(18).setFontAlign(0, 0);
  if (!connected()) return say(T("Telefono non collegato"), 88, 90, 16);
  var l = g.wrapString(emo(music.track || T("Nessun brano")), 160);
  g.drawString(fit(l[0], 164), 88, 48);
  if (l[1]) g.drawString(fit(l.slice(1).join(" "), 164), 88, 68);
  g.setFontMW(14).drawString(fit(music.artist || "", 164), 88, 86);
  g.setColor(accent()).fillCircle(88, 115, 19).setColor(BG);
  if (music.play) g.fillRect(81, 106, 85, 124).fillRect(91, 106, 95, 124);
  else g.fillPoly([82, 105, 98, 115, 82, 125]);
  g.setColor(FG).fillPoly([40, 106, 40, 124, 26, 115]).fillRect(22, 106, 24, 124)
   .fillPoly([136, 106, 136, 124, 150, 115]).fillRect(152, 106, 154, 124);
  g.setColor(FG).drawLine(8, 140, 167, 140);
  say(T("Volume"), 88, 158, 15, 90);
  g.setColor(accent()).setFontMW(30).drawString("-", 28, 158).drawString("+", 148, 158);
}
function touchMusic(x, y) {
  var c;
  if (y > 140) c = x < 88 ? "volumedown" : "volumeup";
  else if (y > 92) c = x < 60 ? "previous" : x > 116 ? "next" : music.play ? "pause" : "play";
  if (!c || !connected()) return;
  if (c == "play" || c == "pause") music.play = c == "play";
  gbSend({ t: "music", n: c });
  haptic("tick");
}
function openMusic() {
  openApp(drawMusic, touchMusic);
  // Il brano non si salva: dopo un riavvio lo si chiede al telefono, che altrimenti lo manda solo quando cambia
  if (!music.track) gbSend({ t: "music", n: "info" });
}

// --- Trova telefono: suona finché la schermata resta aperta -------
function openFind() {
  if (!connected()) {
    haptic("err");
    return openApp(function () {
      appHead("phone", "Trova telefono");
      g.setColor(FG).setFontMW(18).setFontAlign(0, 0).drawString(T("Telefono non collegato"), 88, 90);
    }, function () {});
  }
  openApp(function () {
    appHead("phone", "Trova telefono");
    g.setColor(FG).setFontMW(20).setFontAlign(0, 0).drawString(T("Sta suonando"), 88, 84);
    btns("FERMA");
  }, showClock, 0, undefined, { awake: 60, close: function () { gbSend({ t: "findPhone", n: false }); } });
  gbSend({ t: "findPhone", n: true });
  haptic("start");
}
// Il telefono cerca l'orologio
PHONE.find = function (e) {
  var on = ringNow && ringNow.k == "find";
  ringQ = ringQ.filter(function (r) { return r.k != "find"; });
  if (e.n && !on) ringAdd({ k: "find" });
  else if (!e.n && on) ringStop();
};
