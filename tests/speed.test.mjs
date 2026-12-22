// I ridisegni parziali devono dare la stessa immagine di un ridisegno completo, pixel per pixel
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.mjs";
const LONG = "Ci vediamo stasera alle otto davanti al cinema oppure direttamente in pizzeria ".repeat(5);
const MOVES = [-3, -10, -47, -60, 5, 20, -200, 33, 144, 7, 500, -1];

function notifications(s, n) {
  s.run("cfg.dnd=true");
  for (let i = 0; i < n; i++) s.run(`GB(${JSON.stringify({ t: "notify", id: i, src: ["WhatsApp", "Banca", "Calendario", "Gmail"][i % 4], title: ["Alessandro Bartolomeo", "Eva"][i % 2], body: LONG })})`);
}
function sameAsFull(s, full, nome) {
  for (const dy of MOVES) {
    s.w.ui.drag({ b: 1, dy }); s.flush();
    const fast = s.pixels(); s.run(full);
    assert.ok(fast == s.pixels(), nome + " spostamento " + dy);
  }
}
test("scorrimento delle liste", () => {
  for (const open of ["showMainMenu()", "showScreenMenu()", "showNotifs()", "showNotifMenu()"]) for (const dark of [true, false]) {
    const s = simulate(); s.run(`cfg.dark=${dark};applyTheme()`); notifications(s, 8); s.run("mode=\"menu\";" + open);
    sameAsFull(s, "drawList()", open + dark);
  }
});
test("scorrimento di un messaggio lungo", () => {
  const a = simulate(); notifications(a, 1); a.run("showMsg(readMsgs()[0],showClock)");
  for (const dy of MOVES) { a.w.ui.drag({ b: 1, dy }); a.flush(); }
  a.w.ui.drag({ b: 1, dy: 100000 }); a.flush();
  const c = simulate(); notifications(c, 1); c.run("showMsg(readMsgs()[0],showClock)");
  assert.ok(a.pixels() == c.pixels(), "tornati in cima");
  for (let i = 0; i < 100; i++) { a.w.ui.drag({ b: 1, dy: -7 }); a.flush(); }
  c.w.ui.drag({ b: 1, dy: -100000 }); c.flush();
  assert.ok(a.pixels() == c.pixels(), "arrivati in fondo a piccoli passi");
});
test("timer, cronometro e allenamento che scorrono", () => {
  const s = simulate(), step = (ms, tick, full) => { s.w.now += ms; s.run(tick); const p = s.pixels(); s.run(full); assert.ok(p == s.pixels(), full + " +" + ms); };
  s.run("openTimer();startTimer(5);drawTimerApp()"); for (const t of [1000, 1000, 61000, 120000]) step(t, "drawTimerApp(1)", "drawTimerApp()");
  s.run("stopTimer();openSw();sw.run=true;sw.t0=Date.now();drawSwApp()"); for (const t of [100, 1000, 60000, 3600000]) step(t, "drawSwApp(1)", "drawSwApp()");
  s.run("showClock();startSport(0)"); for (const t of [1000, 59000]) { s.run("sport.dist+=321;sport.fix=true;lastBpm=140"); step(t, "drawSport()", "drawSport(1)"); }
});
test("in carica il cardio non si accende", () => {
  const s = simulate(); s.w.charging = true; s.w.hrm = 0; s.run("cfg.cardio=true;applyCardio()"); assert.equal(s.w.hrm, 0);
  s.w.charging = false; s.run("applyCardio()"); assert.equal(s.w.hrm, 1);
});
