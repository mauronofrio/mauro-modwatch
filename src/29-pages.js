// ---------------------------------------------------------------
//  PAGINE (swipe a sinistra dal quadrante)
//  Ogni modulo registra la sua: PAGES.nome = { mod, draw, tap } oppure { open }
//    mod   impostazione che la accende (non "on": nel firmware ogni oggetto ha già una funzione on). Senza: c'è sempre
//    draw  la disegna, tap(x, y) risponde al tocco
//    open  apre una schermata propria
//  Swipe a destra torna indietro, il tasto torna al quadrante.
// ---------------------------------------------------------------
var PAGES = {}, ORDER = ["hr", "steps", "sleep", "weather", "wallet", "apps", "settings"];
var page = 0, pages = ["face"];

function buildPages() {
  pages = ["face"].concat(ORDER.filter(function (k) { return !PAGES[k].mod || cfg[PAGES[k].mod]; }));
}
function goPage(i) {
  buildPages();
  page = Math.max(0, Math.min(pages.length - 1, i));
  var p = PAGES[pages[page]];
  if (!p) return showClock();
  if (p.open) return p.open();
  screen("page", {
    swipe: function (lr) { if (lr < 0) goPage(page + 1); else if (lr > 0) goPage(page - 1); },
    touch: function (n, e) { if (e) p.tap(e.x, e.y); }
  });
  drawPage();
}
function goTo(k) { buildPages(); goPage(pages.indexOf(k)); }
function goApps() { goTo("apps"); }

function drawPage() {
  if (mode != "page") return;
  g.reset().clear();
  PAGES[pages[page]].draw();
  // pallini di navigazione in basso
  var n = pages.length, x0 = 88 - (n - 1) * 5;
  for (var i = 0; i < n; i++) {
    if (i == page) g.setColor(accent()).fillCircle(x0 + i * 10, 171, 3);
    else g.setColor(FG).drawCircle(x0 + i * 10, 171, 2);
  }
}
