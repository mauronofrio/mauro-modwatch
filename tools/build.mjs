// Unisce src/ in build/modwatch.app.js (per l'orologio) e prepara web/engine.js (per l'editor).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { minify } from "terser";
const root = new URL("..", import.meta.url);
const rd = f => readFileSync(new URL(f, root), "utf8").replace(/\r\n/g, "\n");
const { version } = JSON.parse(rd("package.json"));

const icons = JSON.parse(rd("assets/app-icons.json"));
export const iconFile = Buffer.concat(Object.values(icons).map(s => Buffer.from(s, "base64")));
export const iconNames = Object.keys(icons);
const parts = readdirSync(new URL("src", root)).filter(f => /^\d.*\.js$/.test(f)).sort();
export const source = parts.map(f => rd("src/" + f)).join("\n").replace("__VERSION__", version).replace("__ICONS__", iconNames.join(" "));

// Solo spazi, commenti e nomi locali: i nomi globali restano, servono a telefono e scheduler
export const minified = async () => (await minify(source, { ecma: 5, compress: false, mangle: { toplevel: false }, format: { ascii_only: false } })).code;

// I file da installare sull'orologio, in memoria
export async function outputs() {
  const min = await minified();
  const bad = [...min].filter(c => c.charCodeAt(0) > 255);
  if (bad.length) throw new Error("Caratteri che l'orologio non sa scrivere: " + [...new Set(bad)].join(" "));
  const out = {
    "modwatch.app.js": Buffer.from(min, "latin1"),
    "modwatch.5.boot.js": Buffer.from(rd("src/modwatch.5.boot.js").trim(), "latin1"),
    "modwatch.icons": iconFile,
    "modwatch.info": Buffer.from(JSON.stringify({
      id: "modwatch", name: "ModWatch", type: "clock", src: "modwatch.app.js", version, tags: "clock",
      files: "modwatch.info,modwatch.app.js,modwatch.5.boot.js,modwatch.icons",
      data: "modwatch.json,modwatch.log.json,modwatch.msgs.json,modwatch.weather.json,modwatch.state.json,modwatch.days.json,modwatch.trust.json,modwatch.batt.json,modwatch.tz.json,mwlang.json,mwface.*.json,mwfont.*,mwe.*" }))
  };
  return { out, size: min.length };
}
export async function build() {
  const { out, size } = await outputs();
  mkdirSync(new URL("build", root), { recursive: true });
  for (const f in out) writeFileSync(new URL("build/" + f, root), out[f]);
  writeFileSync(new URL("web/engine.js", root), "// Generato da tools/build.mjs: non modificare\n" + rd("src/20-engine.js") + rd("src/25-faces.js"));
  console.log(`ModWatch ${version}: ${parts.length} moduli, ${source.length} -> ${size} byte`);
}
if (process.argv[1].endsWith("build.mjs")) await build();
