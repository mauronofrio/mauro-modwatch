// ---------------------------------------------------------------
//  PAGINE (swipe a sinistra dal quadrante)
//  Ogni modulo registra la sua: PAGES.nome = { mod, draw, tap } oppure { open }
//    mod   impostazione che la accende (non "on": nel firmware ogni oggetto ha già una funzione on). Senza: c'è sempre
//    draw  la disegna, tap(x, y) risponde al tocco
//    open  apre una schermata propria
//  Swipe a destra torna indietro, il tasto torna al quadrante.
// ---------------------------------------------------------------
//  Pagine e app sono un elenco unico, nell'ordine scelto dal telefono (cfg.menu = [[chiave, 1 = a tutto
//  schermo, 0 = nella lista App], ...]). Le app (APPDEF, in 68-apps) a tutto schermo si aprono scorrendo;
//  le pagine nella lista si aprono toccandole. In fondo: la lista App (se non è vuota) e le Impostazioni.
// ---------------------------------------------------------------
var PAGES = {}, APPDEF = {};
var MENU_DEF = [["hr", 1], ["steps", 1], ["sleep", 1], ["weather", 1], ["sport", 0], ["timer", 0], ["crono", 0],
                ["alarms", 0], ["music", 0], ["find", 0], ["history", 0]];
var page = 0, pages = ["face"], appFrom;          // appFrom: pagina da cui è stata aperta l'app attuale

// L'elenco completo: l'ordine scelto, più ciò che una versione nuova ha aggiunto (in fondo, com'è di serie)
function menuList() {
  var has = function (a, k) { return a.some(function (e) { return e[0] == k; }); };
  var m = (Array.isArray(cfg.menu) ? cfg.menu : []).filter(function (e) { return Array.isArray(e) && has(MENU_DEF, e[0]) && menuDef(e[0]); });
  MENU_DEF.forEach(function (d) { if (!has(m, d[0]) && menuDef(d[0])) m.push(d); });
  // Una voce sola volta, e posizione 1/0
  return m.filter(function (e, i) { return m.findIndex(function (x) { return x[0] == e[0]; }) == i; })
          .map(function (e) { return [e[0], e[1] ? 1 : 0]; });
}
function menuDef(k) { return PAGES[k] || APPDEF[k]; }
function menuOn(k) { var d = menuDef(k); return d && (!d.mod || cfg[d.mod]); }
// Per l'app del telefono: chiave, nome, a tutto schermo, acceso nelle impostazioni
function menuInfo() {
  return menuList().map(function (e) { var d = PAGES[e[0]] || APPDEF[e[0]]; return [e[0], d.n, e[1], menuOn(e[0]) ? 1 : 0]; });
}
function menuSet(m) {
  cfg.menu = Array.isArray(m) ? m.filter(function (e) { return Array.isArray(e) && menuDef(e[0]); }).map(function (e) { return [e[0], e[1] ? 1 : 0]; }) : undefined;
  save(); if (mode == "page" || mode == "menu" && L && L.title == "App") showClock(); }

function buildPages() {
  var m = menuList().filter(function (e) { return menuOn(e[0]); });
  pages = ["face"].concat(m.filter(function (e) { return e[1]; }).map(function (e) { return e[0]; }));
  if (m.some(function (e) { return !e[1]; })) pages.push("apps");
  pages.push("settings");
}
function goPage(i) {
  buildPages();
  page = Math.max(0, Math.min(pages.length - 1, i));
  appFrom = undefined;
  if (APPDEF[pages[page]]) { appFrom = page; return APPDEF[pages[page]].act(); }
  var p = PAGES[pages[page]];
  if (!p) return showClock();
  if (p.open) return p.open();
  screen("page", {
    swipe: function (lr) { if (lr < 0) goPage(page + 1); else if (lr > 0) goPage(page - 1); },
    touch: function (n, e) { if (e && p.tap) p.tap(e.x, e.y); }
  });
  drawPage();
}
function goTo(k) { buildPages(); goPage(pages.indexOf(k)); }
// Uscita da un'app: alla lista App, o alla pagina prima se l'app era a tutto schermo
function goApps() { var f = appFrom; appFrom = undefined; if (f !== undefined) goPage(f - 1); else goTo("apps"); }

function drawPage() {
  if (mode != "page") return;
  g.reset().clear();
  try { PAGES[pages[page]].draw(); } catch (e) { print(e); }
  // pallini di navigazione in basso
  var n = pages.length, x0 = 88 - (n - 1) * 5;
  for (var i = 0; i < n; i++) {
    if (i == page) g.setColor(accent()).fillCircle(x0 + i * 10, 171, 3);
    else g.setColor(FG).drawCircle(x0 + i * 10, 171, 2);
  }
}
