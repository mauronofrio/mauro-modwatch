import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { strings } from "../tools/strings.mjs";
const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL("../web/lang.js", import.meta.url), "utf8") + ";this.o={LANGS,TEXTS,languagePack}", ctx);
const { LANGS, TEXTS, languagePack } = ctx.o;

test("ogni testo dell'orologio ha la sua traduzione", () => {
  const known = new Set(TEXTS.map(r => r[0]));
  assert.deepEqual(strings().filter(s => !known.has(s)), []);
});
test("ogni riga ha tutte le lingue, con caratteri che l'orologio sa disegnare", () => {
  for (const r of TEXTS) {
    assert.equal(r.length, LANGS.length, r[0]);
    for (const s of r) assert.ok(s && [...s].every(c => c.charCodeAt(0) < 256), s);
  }
});
test("pacchetti lingua completi", () => {
  assert.equal(languagePack("it"), null);
  for (const [id] of LANGS.slice(1)) {
    const p = languagePack(id);
    assert.equal(p.days.length, 7); assert.equal(p.months.length, 12);
  }
});
