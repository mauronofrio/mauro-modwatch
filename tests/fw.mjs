// Orologio virtuale con il firmware vero, per i test: app di fabbrica + ModWatch appena compilato
import assert from "node:assert/strict";
import { Emulator } from "bangle-emulator";
import { outputs } from "../tools/build.mjs";

export async function withWatch(t, fn) {
  let e;
  // In GitHub Actions (CI) l'emulatore deve esserci: saltare i test pubblicherebbe una versione non provata
  try { e = await Emulator.start(); } catch (x) { if (process.env.CI) throw x; return t.skip("emulatore non disponibile: " + x.message); }
  try {
    const { out } = await outputs();
    await e.factoryReset();
    assert.deepEqual(await e.install(out, { run: "modwatch.app.js" }), [], "avvio");
    assert.equal(await e.eval("global.__FILE__"), "modwatch.app.js");
    await fn(e);
    assert.ok(await e.eval("process.memory().free") > 3000, "memoria libera");
  } finally { e.stop(); }
}
// Apre ogni schermata, la tocca al centro e controlla che non compaiano errori
export async function visit(e, screens) {
  for (const s of screens) {
    assert.deepEqual(await e.run(`Bangle.setLocked(0);${s}`, 300), [], s);
    await e.tap(88, 100);
    assert.deepEqual(await e.run("1", 100), [], s + " dopo un tocco");
  }
}
