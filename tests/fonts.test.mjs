// I font a pixel (tools/fonts.py): pacchetti ben formati e presenti nelle versioni pubblicate
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { release } from "../tools/release.mjs";

const index = JSON.parse(readFileSync(new URL("../assets/fonts/fonts.json", import.meta.url)));

function unpack(buf) {
  const files = {};
  for (let o = 0; o < buf.length;) {
    const n = buf[o], name = buf.subarray(o + 1, o + 1 + n).toString("latin1");
    const len = buf.readUInt32LE(o + 1 + n);
    files[name] = buf.subarray(o + 5 + n, o + 5 + n + len);
    o += 5 + n + len;
  }
  return files;
}

test("ogni pacchetto ha mwfont.json e, per ogni grandezza, caratteri e larghezze coerenti", () => {
  assert.ok(index.length >= 4);
  for (const { id, name } of index) {
    const files = unpack(readFileSync(new URL(`../assets/fonts/${id}.bin`, import.meta.url)));
    const meta = JSON.parse(files["mwfont.json"]);
    assert.equal(meta.id, id);
    assert.equal(meta.name, name);
    for (const h of meta.sizes) {
      const w = files[`mwfont.${h}w`], bin = files[`mwfont.${h}`];
      assert.ok(w.length == 224 || w.length == 96, `${id} ${h}: ${w.length} caratteri`);
      const bits = w.reduce((a, x) => a + x, 0) * h;
      assert.equal(bin.length, Math.ceil(bits / 8), `${id} ${h}`);
      assert.ok(w["8".charCodeAt(0) - 32] > 0);
    }
    assert.equal(Object.keys(files).length, meta.sizes.length * 2 + 1);
  }
});

test("la versione pubblicata elenca i font con le impronte", async () => {
  const m = await release(mkdtempSync(join(tmpdir(), "mw-")));
  assert.deepEqual(m.fonts.map(f => f.id), index.map(f => f.id));
  for (const f of m.fonts) assert.match(f.sha256, /^[0-9a-f]{64}$/), assert.equal(f.asset, `font-${f.id}.bin`);
});
