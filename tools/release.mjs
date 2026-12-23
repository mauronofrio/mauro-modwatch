// Prepara i file di una versione pubblicata (GitHub Releases), che l'app del telefono installa sull'orologio:
// i quattro file di ModWatch e modwatch-release.json con versione, dimensioni e impronte SHA-256.
//   node tools/release.mjs [cartella]      (di serie release/)
import { mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { outputs, build } from "./build.mjs";

export async function release(dir = "release") {
  await build();                     // web/engine.js rigenerato da src/: l'editor pubblicato è sempre quello giusto
  const { out } = await outputs();
  const { version } = JSON.parse(out["modwatch.info"].toString());
  mkdirSync(dir, { recursive: true });
  const files = Object.entries(out).map(([name, data]) => {
    writeFileSync(join(dir, name), data);
    return { name, size: data.length, sha256: createHash("sha256").update(data).digest("hex") };
  });
  // L'editor dei quadranti (web/): l'app Android lo scarica con la versione e lo apre al suo interno.
  // Nelle Releases i nomi sono piatti: "editor-" + nome del file
  const editor = readdirSync(new URL("../web/", import.meta.url)).filter(f => /\.(html|js)$/.test(f)).map(f => {
    const data = readFileSync(new URL("../web/" + f, import.meta.url));
    writeFileSync(join(dir, "editor-" + f), data);
    return { name: f, asset: "editor-" + f, size: data.length, sha256: createHash("sha256").update(data).digest("hex") };
  });
  // I font (tools/fonts.py): un pacchetto per font, che l'app scarica e scrive sull'orologio quando lo si sceglie
  const index = JSON.parse(readFileSync(new URL("../assets/fonts/fonts.json", import.meta.url)));
  const fonts = index.map(({ id, name }) => {
    const data = readFileSync(new URL(`../assets/fonts/${id}.bin`, import.meta.url));
    writeFileSync(join(dir, `font-${id}.bin`), data);
    return { id, name, asset: `font-${id}.bin`, size: data.length, sha256: createHash("sha256").update(data).digest("hex") };
  });
  // L'app avvia questo file dopo l'installazione
  const manifest = { app: "mauro-modwatch", version, start: "modwatch.app.js", files, editor, fonts };
  writeFileSync(join(dir, "modwatch-release.json"), JSON.stringify(manifest, null, 1));
  return manifest;
}
if (process.argv[1].endsWith("release.mjs")) {
  const m = await release(process.argv[2]);
  console.log(`ModWatch ${m.version}: ${m.files.map(f => f.name).join(", ")}`);
}
