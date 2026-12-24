import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { strings } from "../tools/strings.mjs";
import { simulate } from "./sim.mjs";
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
test("il cielo, che il telefono manda in italiano, si legge nella lingua dell'orologio", () => {
  const sky = ["Sereno", "Quasi sereno", "Poco nuvoloso", "Coperto", "Nebbia", "Pioggerella", "Pioggia", "Rovesci", "Neve", "Temporale", "Nuvoloso"];
  const known = new Set(TEXTS.map(r => r[0]));
  assert.deepEqual(sky.filter(s => !known.has(s)), []);
  const s = simulate({ files: { "mwlang.json": JSON.stringify(languagePack("en")) } });
  s.run("var drawn=[],fit0=fit;fit=function(t,w){drawn.push(t);return fit0(t,w)};GB({t:'weather',temp:290,txt:'Poco nuvoloso',loc:'Roma'});goTo('weather')");
  assert.ok(s.run("drawn.indexOf('Partly cloudy')") >= 0, s.run("drawn.join()"));
});
