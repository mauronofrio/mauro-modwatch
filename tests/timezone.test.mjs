// Sul firmware vero: la regola dell'ora legale sopravvive al riavvio di ModWatch, anche fuori dall'Italia
import { test } from "node:test";
import assert from "node:assert/strict";
import { withWatch } from "./fw.mjs";

test("firmware vero: fuso mandato dal telefono", { timeout: 120000 }, t => withWatch(t, async e => {
  // Ore locali di mezzogiorno UTC del 15 gennaio e del 1° luglio 2027
  const hours = () => e.eval("[1800014400,1814443200].map(function(s){return new Date(s*1000).getHours()})");
  const reload = async z => {
    await e.eval(`(require('Storage').writeJSON('modwatch.tz.json',${JSON.stringify(z)}),setTimeout(function(){load('modwatch.app.js')},50),1)`);
    await new Promise(r => setTimeout(r, 3000));
    assert.equal(await e.eval("global.__FILE__"), "modwatch.app.js");
  };
  assert.deepEqual(await hours(), [13, 14], "Italia finché il telefono non dice altro");
  await reload({ d: [60, -300, 1, 0, 2, 0, 120, 0, 0, 10, 0, 120] });
  assert.deepEqual(await hours(), [7, 8], "New York");
  await reload({ d: [60, 600, 0, 0, 9, 0, 120, 0, 0, 3, 0, 180] });
  assert.deepEqual(await hours(), [23, 22], "Sydney");
  await reload({ z: 9 });
  assert.deepEqual(await hours(), [21, 21], "Tokyo");
}));
