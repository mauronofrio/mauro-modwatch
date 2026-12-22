// Orologio virtuale di ModWatch (pacchetto bangle-emulator): npm run emu, poi http://localhost:8090
import { readFileSync, readdirSync, existsSync } from "node:fs";

const ROOT = new URL("./", import.meta.url);
const J = JSON.stringify;

// Parte da una copia dell'ultimo backup dell'orologio vero (tools/watch.py backup), senza i dati di salute
function lastBackup() {
  const dir = new URL("backup/", ROOT);
  const all = existsSync(dir) ? readdirSync(dir).filter(d => existsSync(new URL(`${d}/index.json`, dir))).sort() : [];
  if (!all.length) return null;
  const d = all.at(-1), index = JSON.parse(readFileSync(new URL(`${d}/index.json`, dir), "utf8")), files = {};
  for (const [fn, name] of Object.entries(index))
    if (!/^health-.*\.raw$/.test(name)) files[name] = readFileSync(new URL(`${d}/${fn}`, dir));
  return { name: d, files };
}

export default {
  title: "ModWatch virtuale",
  state: "build/emu-flash.bin",
  start: "modwatch.app.js",
  async setup(emu) {
    const b = lastBackup();
    if (!b) { await emu.factoryReset(); return "app di fabbrica"; }
    await emu.restore(b.files);
    return "backup " + b.name;
  },
  async push(emu) {
    const { build } = await import("./tools/build.mjs?" + Date.now());   // sempre i sorgenti di adesso
    await build();
    const files = {};
    for (const f of ["modwatch.app.js", "modwatch.5.boot.js", "modwatch.icons", "modwatch.info"]) files[f] = readFileSync(new URL("build/" + f, ROOT));
    return emu.install(files, { run: "modwatch.app.js" });
  },
  actions: [
    { label: "Notifica", js: `GB(${J({ t: "notify", id: 1, src: "WhatsApp", title: "Giulia", body: "Ci vediamo alle otto davanti al cinema?" })})` },
    { label: "Chiamata", js: `GB(${J({ t: "call", cmd: "incoming", name: "Mario Rossi", number: "+39 333 1234567" })})` },
    { label: "Fine chiamata", js: `GB(${J({ t: "call", cmd: "end" })})` },
    { label: "Musica", js: `GB(${J({ t: "musicinfo", track: "Il cielo in una stanza", artist: "Gino Paoli" })})` }
  ]
};
