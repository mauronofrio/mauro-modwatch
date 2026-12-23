// Salute: l'orologio raccoglie, il telefono chiede i blocchi (mwhealth), battito impostato dall'app
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.mjs";
const J = JSON.stringify, gb = (s, o) => s.run(`GB(${J(o)})`), fire = (s, e, a) => s.on[e].forEach(f => f(a));
const sent = (s, t) => s.w.sent.filter(o => o.t == t);
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m);
const block = (date, steps) => ({ date, steps, bpm: 70, movement: 3, activity: "WALKING" });
const steps = m => { const b = Buffer.from(m.b, "base64"), out = []; for (let p = 0; p + 10 <= b.length; p += 10) out.push(b[p] == 255 && b[p + 1] == 255 ? null : b[p] * 256 + b[p + 1]); return out; };

test("salute: il telefono riceve anche i blocchi di ieri sera dopo mezzanotte", () => {
  const s = simulate({ now: at(22, 0, 30) });
  s.w.health.push(block(at(21, 22), 120), block(at(21, 23, 50), 40), block(at(22, 0, 10), 7));
  gb(s, { t: "mwhealth", from: +at(21, 22) }); s.go(5000);
  const m = sent(s, "mwh");
  assert.deepEqual(m.map(o => [o.y, o.m, o.d, o.k, o.end]), [[2026, 12, 21, 132, undefined], [2026, 12, 22, 0, undefined], [undefined, undefined, undefined, undefined, 1]]);
  assert.deepEqual(steps(m[0]).filter(x => x !== null), [120, 40]);
  assert.deepEqual(steps(m[1]).filter(x => x !== null), [7]);
});
test("salute: al massimo 7 giorni indietro", () => {
  const s = simulate({ now: at(22, 12) });
  s.w.health.push(block(at(10, 9), 1), block(at(16, 9), 2), block(at(22, 9), 3));
  gb(s, { t: "mwhealth", from: +at(1, 0) }); s.go(20000);
  const days = sent(s, "mwh").filter(o => !o.end);
  assert.ok(days.every(o => o.d >= 15), J(days.map(o => o.d)));
  assert.deepEqual(days.flatMap(steps).filter(x => x !== null), [2, 3]);
});
test("salute: con i dati al telefono spenti risponde solo la fine", () => {
  const s = simulate({ now: at(22, 12) }); s.w.health.push(block(at(22, 9), 3)); s.run("cfg.sync=false");
  gb(s, { t: "mwhealth", from: +at(21, 0) }); s.go(5000);
  assert.deepEqual(sent(s, "mwh"), [{ t: "mwh", end: 1, off: 1 }]);
});
test("salute: l'orologio non manda più i blocchi da solo", () => {
  const s = simulate(); fire(s, "health", { steps: 50, bpm: 60, movement: 9, activity: "WALKING" });
  assert.deepEqual([sent(s, "status").length, sent(s, "act").length], [1, 0]);
});
test("salute: all'avvio si cancellano i file vecchi e lo storico di ModWatch", () => {
  const s = simulate({ now: at(22, 12), files: { "health-2026-9.raw": "x", "health-2026-10.raw": "x", "health-2026-11.raw": "x", "health-2026-12.raw": "x", "health-2025-12.raw": "x", "modwatch.days.json": "{}" } });
  assert.deepEqual(Object.keys(s.files).filter(f => /^health-|days/.test(f)).sort(), ["health-2026-11.raw", "health-2026-12.raw"]);
  const j = simulate({ now: new Date(2027, 0, 5), files: { "health-2026-11.raw": "x", "health-2026-12.raw": "x", "health-2027-1.raw": "x" } });
  assert.deepEqual(Object.keys(j.files).filter(f => /^health-/.test(f)).sort(), ["health-2026-12.raw", "health-2027-1.raw"]);
});
test("battito: frequenza della misura impostata dal telefono, solo valori ammessi", () => {
  const s = simulate();
  assert.equal(s.run("hrInfo()"), 0);
  assert.deepEqual([s.run("hrSet(20)"), s.run("cfg.cardio"), s.run("cfg.hrEvery"), s.run("hrInfo()"), s.run("!!hrmTimer")], [1, true, 20, 20, true]);
  assert.deepEqual([s.run("hrSet(7)"), s.run("hrInfo()")], [0, 20]);
  assert.deepEqual([s.run("hrSet(0)"), s.run("cfg.cardio"), s.run("hrInfo()"), s.run("!!hrmTimer")], [1, false, 0, false]);
  assert.equal(JSON.parse(s.files["modwatch.json"]).hrEvery, 20);
});
test("pagine: passi di oggi ora per ora, battito attuale, sonno senza settimana", () => {
  const s = simulate({ now: at(21, 18) }); s.w.health.push(block(at(21, 9), 300));
  s.run("buildPages();goPage(pages.indexOf('steps'))"); s.w.ui.touch(1, { x: 88, y: 88 }); assert.equal(s.run("mode"), "app");
  s.w.ui.touch(1, { x: 88, y: 88 }); assert.equal(s.run("mode"), "app");
  s.run("cfg.cardio=true;buildPages();goPage(pages.indexOf('hr'))"); s.w.ui.touch(1, { x: 88, y: 150 }); assert.equal(s.run("mode"), "page");
  assert.equal(s.run("typeof lastWeek"), "undefined");
});
test("obiettivo dei passi impostato dal telefono, solo valori ammessi", () => {
  const s = simulate();
  assert.deepEqual([s.run("goalSet(10500)"), s.run("cfg.goal")], [1, 10500]);
  assert.equal(JSON.parse(s.files["modwatch.json"]).goal, 10500);
  for (const v of [999, 30500, 1234, "'5000'"]) assert.deepEqual([s.run(`goalSet(${v})`), s.run("cfg.goal")], [0, 10500]);
});
