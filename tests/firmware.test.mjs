// Sul firmware vero (l'emulatore dell'IDE Espruino): ModWatch parte e ogni schermata si apre senza errori.
// Coglie ciò che il simulatore non imita, come le funzioni che il firmware ha già su ogni oggetto.
// Le impostazioni sono in firmware-menu.test.mjs: i due file girano in parallelo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { withWatch, visit } from "./fw.mjs";

test("firmware vero: pagine, quadranti e app", { timeout: 120000 }, t => withWatch(t, async e => {
  const pages = await e.eval("(buildPages(),pages)");
  assert.ok(pages.includes("apps") && pages.includes("settings"), "App e Impostazioni ci sono: " + pages);
  // Swipe veri su tutte le pagine, avanti e indietro
  await e.eval("(Bangle.setLocked(0),showClock(),1)");
  for (let i = 1; i < pages.length; i++) await e.swipe("sinistra");
  assert.equal(await e.eval("pages[page]"), "settings", "swipe fino all'ultima pagina");
  for (let i = 1; i < pages.length; i++) await e.swipe("destra");
  assert.equal(await e.eval("pages[page]"), "face", "e di nuovo al quadrante");
  await e.btn();
  for (const f of ["classico", "analogico", "anelli", "cerchi", "blu"])
    assert.deepEqual(await e.run(`mwFaceChanged('mwface.${f}.json')`, 300), [], "quadrante " + f);
  await visit(e, [
    "goTo('hr')", "goTo('steps')", "goTo('sleep')", "goTo('weather')", "goTo('wallet')", "goTo('apps')", "goTo('settings')",
    "openHist('steps','steps')", "openForecast()", "openTimer()", "openSw()", "showAlarms()", "openMusic()",
    "showActMenu()", "showHistory()", "showSportMenu()", "showQuick()", "showClock()"
  ]);
}));
