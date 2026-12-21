import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const ctx = vm.createContext({ print() { throw new Error([...arguments].join(" ")); } });
for (const f of ["font", "watch-screen", "engine", "ble"])
  vm.runInContext(readFileSync(new URL(`../web/${f}.js`, import.meta.url), "utf8"), ctx);
const run = c => vm.runInContext(c, ctx);

test("ogni quadrante predefinito si disegna senza errori", () => {
  for (const k of run("Object.keys(defaultFaces())")) {
    run(`drawFace(defaultFaces().${k}, new Date(2026,11,21,10,9))`);
    assert.ok(run("g.buf.filter(v=>v).length") > 500, k);
  }
});
test("i comandi di scrittura ricostruiscono il file, anche con virgolette e accenti", () => {
  const text = JSON.stringify({ name: 'Città "1" \\ è', items: Array(60).fill({ t: "text", v: "x" }) });
  let out = "";
  const store = { write(n, d, off, size) { assert.equal(n, "mwface.a.json"); assert.equal(off, out.length); if (!off) assert.equal(size, text.length); out += d; return true; } };
  ctx.text = text;
  for (const c of run('writeCommands("mwface.a.json", text)')) {
    assert.ok(/^[\x20-\x7e]+$/.test(c) && c.length < 1800);
    new Function("require", "return " + c)(() => store);
  }
  assert.equal(out, text);
});
