// --- Pagina App --------------------------------------------------
// Un elenco a tutta larghezza, 3 app per schermata: bersagli grandi, si scorre trascinando.
// Swipe a destra: pagina precedente, a sinistra: pagina successiva
// Le app (n: nome, ico: icona, act: apre, mod: impostazione che la accende). L'ordine e la posizione
// (lista o a tutto schermo) li sceglie il telefono: vedi 29-pages
APPDEF.sport = { n: "Sport", ico: "steps", act: function () { showActMenu(); }, mod: "sport" };
APPDEF.timer = { n: "Timer", ico: "timer", act: function () { openTimer(); } };
APPDEF.crono = { n: "Crono", ico: "stopwatch", act: function () { openSw(); } };
APPDEF.alarms = { n: "Sveglie", ico: "bell", act: function () { showAlarms(); } };
APPDEF.music = { n: "Musica", ico: "note", act: function () { openMusic(); } };
// A tutto schermo si passa scorrendo: suona solo toccando
APPDEF.find = { n: "Trova", ico: "phone", act: function () {
  if (appFrom === undefined) return openFind();
  openApp(function () {
    appHead("phone", "Trova telefono");
    g.setColor(FG).setFontMW(18).setFontAlign(0, 0).drawString(T("Tocca per farlo suonare"), 88, 90);
  }, function () { var f = appFrom; openFind(); appFrom = f; });
} };
APPDEF.history = { n: "Storico", ico: "list", act: function () { showHistory(); }, mod: "sport" };

// Una pagina messa nella lista: si apre da sola, swipe a destra torna alla lista
function openPageAlone(k) {
  var p = PAGES[k];
  openApp(function () { g.reset().clear(); p.draw(); }, function (x, y) { if (p.tap) p.tap(x, y); });
}

function showApps() {
  var m = { "": { title: "App", back: function () { goPage(page - 1); }, next: function () { goPage(page + 1); } } };
  menuList().forEach(function (e) {
    var k = e[0], d = PAGES[k] || APPDEF[k];
    if (e[1] || !menuOn(k)) return;
    m[d.n] = { ico: d.ico, act: function () { appFrom = undefined; if (APPDEF[k]) d.act(); else openPageAlone(k); } };
  });
  showList(m);
}
PAGES.apps = { open: showApps };
