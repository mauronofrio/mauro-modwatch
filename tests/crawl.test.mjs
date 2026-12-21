// Apre ogni pagina, ogni app, ogni menu e ogni voce con tutti i moduli accesi: nessuna deve dare errore
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.mjs";
import { source } from "../tools/build.mjs";
const ALL = "cfg.cardio=cfg.sport=cfg.timer=cfg.sleep=cfg.meteo=cfg.wallet=cfg.passi=true;cfg.alarms=[{h:7,m:0,on:true,r:'lv'}];" +
  "require('Storage').writeJSON(LOGFILE,[{d:1e12,t:0,s:600,m:2000,bpm:140}]);GB({t:'notify',id:1,src:'X',title:'a',body:'b'});";
function open(path) {                    // path: indici delle voci da toccare a partire da un punto d'ingresso
  const s = simulate(); s.run(ALL + path[0]);
  for (const i of path.slice(1)) {
    s.run(`L.off=${i}*LRH;drawList()`);
    s.w.ui.touch(1, { x: 80, y: 32 + i * 48 - s.run("L.off") + 20 });
    s.flush();
  }
  return s;
}
test("su un orologio nuovo ogni impostazione ha un valore", () => {
  const s = simulate(), code = s.run("''") + [...source.matchAll(/\bcfg\.([a-zA-Z0-9]+)/g)].map(m => m[1]);
  const later = ["prevClock", "goalDay", "facesVer"];     // nascono dopo, quando servono
  for (const k of new Set(code.split(","))) if (!later.includes(k)) assert.notEqual(s.run("typeof cfg." + k), "undefined", k);
});
test("tutti i menu e tutte le voci", () => {
  let n = 0;
  const seen = new Set(), todo = [["mode='menu';showMainMenu()"], ["showQuick()"], ["showNotifs()"], ["showActMenu()"], ["showHistory()"], ["showAlarms()"], ["goApps()"]];
  while (todo.length) {
    const path = todo.pop(), s = open(path); n++;
    if (!s.run("!!L")) continue;
    const key = s.run("L.title+'|'+L.keys.join()");
    if (seen.has(key) || path.length > 5) continue;
    seen.add(key);
    for (let i = 0; i < s.run("L.keys.length"); i++) todo.push([...path, i]);
  }
  assert.ok(n > 80, "voci provate: " + n);
});
test("App e Impostazioni ci sono sempre, anche a moduli spenti", () => {
  const s = simulate(); s.run("cfg.cardio=cfg.passi=cfg.sleep=cfg.meteo=cfg.wallet=false;buildPages()");
  assert.equal(s.run("pages.join()"), "face,apps,settings");
});
test("pagina App: al massimo 3 per schermata, swipe tra le pagine vicine", () => {
  const s = simulate(); s.run(ALL + "goApps()");
  assert.ok(s.run("(176-LY0)/LRH") <= 3);
  assert.equal(s.run("L.keys.length"), 7);
  s.w.ui.swipe(-1, 0); assert.equal(s.run("pages[page]"), "settings");
  s.w.ui.swipe(1, 0); assert.equal(s.run("L.title"), "App");
  s.w.ui.swipe(1, 0); assert.equal(s.run("pages[page]"), "wallet");
});
test("tutte le pagine e tutte le app, toccate ovunque", () => {
  const pages = simulate(); pages.run(ALL + "buildPages()");
  for (let p = 1; p < pages.run("pages.length"); p++) for (let y = 40; y < 170; y += 30) for (const x of [25, 88, 150]) {
    const s = simulate(); s.run(ALL + `goPage(${p})`); s.w.ui.touch(1, { x, y }); s.flush();
    if (s.run("mode") == "app") { s.w.ui.touch(1, { x, y }); s.w.ui.swipe(1, 0); }
  }
});
