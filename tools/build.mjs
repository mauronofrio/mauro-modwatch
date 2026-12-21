// Unisce src/ in build/modwatch.app.js (per l'orologio) e prepara web/engine.js (per l'editor).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { minify } from "terser";
const root = new URL("..", import.meta.url);
const rd = f => readFileSync(new URL(f, root), "utf8").replace(/\r\n/g, "\n");
const { version } = JSON.parse(rd("package.json"));

const parts = readdirSync(new URL("src", root)).filter(f => /^\d.*\.js$/.test(f)).sort();
const code = parts.map(f => rd("src/" + f)).join("\n").replace("__VERSION__", version);
// Solo spazi, commenti e nomi locali: i nomi globali restano, servono a telefono e scheduler
const { code: min } = await minify(code, { ecma: 5, compress: false, mangle: { toplevel: false }, format: { ascii_only: false } });
const bad = [...min].filter(c => c.charCodeAt(0) > 255);
if (bad.length) throw new Error("Caratteri che l'orologio non sa scrivere: " + [...new Set(bad)].join(" "));

mkdirSync(new URL("build", root), { recursive: true });
writeFileSync(new URL("build/modwatch.app.js", root), min, "latin1");
writeFileSync(new URL("build/modwatch.5.boot.js", root), rd("src/modwatch.5.boot.js").trim(), "latin1");
writeFileSync(new URL("build/modwatch.info", root), JSON.stringify({
  id: "modwatch", name: "ModWatch", type: "clock", src: "modwatch.app.js", version, tags: "clock",
  files: "modwatch.info,modwatch.app.js,modwatch.5.boot.js",
  data: "modwatch.json,modwatch.log.json,modwatch.msgs.json,modwatch.weather.json,modwatch.state.json,mwlang.json,mwface.*.json" }));
writeFileSync(new URL("web/engine.js", root), "// Generato da tools/build.mjs: non modificare\n" + rd("src/20-engine.js") + rd("src/25-faces.js"));
console.log(`ModWatch ${version}: ${parts.length} moduli, ${code.length} -> ${min.length} byte`);
