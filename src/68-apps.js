// --- Pagina App --------------------------------------------------
// Un elenco a tutta larghezza, 3 app per schermata: bersagli grandi, si scorre trascinando.
// Swipe a destra: pagina precedente, a sinistra: pagina successiva
function showApps() {
  var m = { "": { title: "App", back: function () { goPage(page - 1); }, next: function () { goPage(page + 1); } } };
  if (cfg.sport) m["Sport"] = { ico: "steps", act: showActMenu };
  m["Timer"] = { ico: "timer", act: openTimer };
  m["Crono"] = { ico: "stopwatch", act: openSw };
  m["Sveglie"] = { ico: "bell", act: showAlarms };
  m["Musica"] = { ico: "note", act: openMusic };
  m["Trova"] = { ico: "phone", act: openFind };
  if (cfg.sport) m["Storico"] = { ico: "list", act: showHistory };
  showList(m);
}
PAGES.apps = { open: showApps };
