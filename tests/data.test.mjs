// Formati dei file e aggiornamenti, un solo telefono, meteo v2, app compilata
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulate } from "./sim.mjs";
import { minified } from "../tools/build.mjs";
const J = JSON.stringify, gb = (s, o) => s.run(`GB(${J(o)})`);
const PHONE = "11:22:33:44:55:66 public", OTHER = "99:88:77:66:55:44 public", RPA = "5a:00:00:00:00:01 private-resolvable", RPA2 = "5a:00:00:00:00:02 private-resolvable";
const trust = s => JSON.parse(s.files["modwatch.trust.json"] || "{}");

test("si salvano solo le impostazioni diverse da quelle di partenza", () => {
  const s = simulate(); s.run("cfg.goal=9000;save()"); const f = JSON.parse(s.files["modwatch.json"]);
  assert.equal(f.goal, 9000); assert.equal(f.stride, undefined); assert.equal(f.v, s.run("CFGV"));
  assert.deepEqual(J(simulate({ files: s.files }).run("cfg")), J(s.run("cfg")));
});
test("il file delle impostazioni di prima si legge ancora", () => {
  const old = { goal: 7000, cardio: true, facesVer: 2, goalDay: 21, accent: 1, alarms: [{ h: 6, m: 30, on: true, r: "lv", last: 21 }] };
  const s = simulate({ files: { "modwatch.json": J(old) } });
  assert.deepEqual([s.run("cfg.goal"), s.run("cfg.accent"), s.run("cfg.alarms[0].h"), s.run("cfg.alarms[0].last"), s.run("cfg.goalDay")], [7000, 1, 6, 0, undefined]);
});
test("un aggiornamento non riporta i quadranti eliminati e non tocca le modifiche", () => {
  const mio = { name: "Il mio blu", items: [{ t: "time", x: 5, y: 5 }] };
  const s = simulate({ files: { "modwatch.json": J({ facesVer: 2 }), "mwface.blu.json": J(mio) } }), f = JSON.parse(s.files["mwface.blu.json"]);
  // Arriva solo il quadrante nuovo (Digitale, versione 4): quelli eliminati non tornano
  assert.deepEqual(s.run("faceFiles()").sort(), ["mwface.blu.json", "mwface.digitale.json"]);
  assert.deepEqual([s.run("faceFiles().length") - 1, f.name, f.items[0], f.items[1].t, f.items.length], [1, "Il mio blu", mio.items[0], "status", 2]);
  const t = simulate({ files: s.files }); assert.equal(JSON.parse(t.files["mwface.blu.json"]).items.length, 2);
});
// Rettangoli e poligoni (come riquadri) disegnati da drawLCD; p: true se è un poligono con angoli smussati
const lcd = (ch) => simulate().run(`var R=[];g.fillRect=function(a,b,c,d){R.push([a,b,c,d,0]);return g};
  g.fillPoly=function(p){var x=[],y=[];for(var i=0;i<p.length;i+=2){x.push(p[i]);y.push(p[i+1])}
  R.push([Math.min.apply(0,x),Math.min.apply(0,y),Math.max.apply(0,x),Math.max.apply(0,y),p.length/2]);return g};
  drawLCD('${ch}',172,41,68,1,'#fff');R`);
const box = R => [Math.min(...R.map(r => r[0])), Math.min(...R.map(r => r[1])), Math.max(...R.map(r => r[2])), Math.max(...R.map(r => r[3]))];
test("cifre digitali: l'1 come sul Bip, con piede largo e bandierina, asta verso il centro", () => {
  const R = lcd("1"), [x0, y0, x1, y1] = box(R);
  assert.equal(x1, 172, "allineata a destra come le altre cifre (il piede è un poligono: bordo escluso)");
  assert.ok(R.some(r => r[0] == x0 && r[2] == x1 && r[3] == y1), "piede largo quanto la cifra");
  const asta = R.find(r => r[1] == y0 && r[3] - r[1] > 40);
  assert.ok(asta && asta[0] > x0 + 8 && asta[2] < (x0 + x1) / 2 + 6, "asta verso il centro");
  assert.ok(R.some(r => r[1] == y0 && r[2] <= asta[0] && r[0] <= x0 + 3), "bandierina lunga, quasi dal bordo sinistro");
});
test("cifre digitali: le estremità libere dei tratti sono smussate come sul Bip, gli angoli no", () => {
  const tre = lcd("3"), [x0, y0, x1, y1] = box(tre), mid = (y0 + y1) / 2;
  const g = tre.find(r => r[1] < mid && r[3] > mid);
  assert.ok(g && g[0] == x0 && g[4] > 4, "il tratto centrale del 3 parte dal bordo, con la punta smussata");
  const zero = lcd("0");
  assert.ok(zero.every(r => r[4] == 0), "lo 0 non ha estremità libere");
});
test("cifre digitali: i tratti smussati non sporgono da quelli dritti (fillPoly esclude bordo destro e basso)", () => {
  const R = lcd("4"), rect = R.filter(r => !r[4]), poly = R.filter(r => r[4]);
  const destra = Math.max(...rect.map(r => r[2])), basso = Math.max(...rect.map(r => r[3]));
  assert.equal(Math.max(...poly.map(r => r[2])), destra + 1, "l'asta destra arriva allo stesso pixel del tratto centrale");
  assert.ok(Math.max(...poly.map(r => r[3])) <= Math.max(basso, ...poly.map(r => r[3])));
  const zero = box(lcd("0")), uno = box(lcd("1"));
  assert.deepEqual([uno[2], uno[3]], [zero[2] + 1, zero[3] + 1], "l'1 (piede smussato) finisce dove finisce lo 0");
});
test("Digitale: l'orario più lontano dal bordo destro, anche sul quadrante già installato", () => {
  const ore = f => JSON.parse(f).items.filter(x => x.t == "time").map(x => x.x);
  assert.deepEqual(ore(simulate().files["mwface.digitale.json"]), [166, 166]);
  const vecchio = JSON.parse(simulate().files["mwface.digitale.json"]); vecchio.items.forEach(x => { if (x.t == "time") x.x = 172; });
  const s = simulate({ files: { "modwatch.json": J({ facesVer: 4 }), "mwface.digitale.json": J(vecchio) } });
  assert.deepEqual(ore(s.files["mwface.digitale.json"]), [166, 166]);
  vecchio.items[4].x = 150;
  const m = simulate({ files: { "modwatch.json": J({ facesVer: 4 }), "mwface.digitale.json": J(vecchio) } });
  assert.deepEqual(ore(m.files["mwface.digitale.json"]), [150, 166], "una posizione scelta dal telefono resta");
});
test("gli stati attivi compaiono su ogni quadrante predefinito", () => {
  for (const k of ["classico", "analogico", "anelli", "cerchi", "blu", "digitale"]) {
    const s = simulate(); s.run(`mwFaceChanged('mwface.${k}.json')`); const p = s.pixels(); s.run("cfg.dnd=true;cfg.alarms=[{h:7,m:0,on:true,r:'tutti'}];drawClock()"); assert.notEqual(s.pixels(), p, k);
  }
});
test("meteo: basta il formato nuovo di Gadgetbridge, e un dato mancante non diventa NaN", () => {
  const s = simulate(), b = [12, 15, 256 - 3, 60, 0, 0, 96, 0xE8, 3, ...Array(29).fill(0), 0, 0];
  gb(s, { t: "weather", v: 2, d: Buffer.from(b).toString("base64"), l: "Roma", c: "Pioggia" });
  assert.deepEqual([s.run("val('temp')"), s.run("weather.hum"), s.run("weather.wind"), s.run("weather.k"), s.run("weather.loc"), s.run("Math.round(weather.lo-273.15)")], ["12°", 60, 10, 1, "Roma", -3]);
  s.run("goTo('weather')");
  for (const e of [{ t: "weather", v: 2 }, { t: "weather", v: 1, txt: "x" }]) { const t = simulate(); gb(t, e); assert.equal(t.run("val('temp')"), "--"); }
});
test("l'oggetto delle email compare nel testo", () => {
  const s = simulate(); gb(s, { t: "notify", id: 1, sender: "Mario", subject: "Riunione", body: "" }); assert.deepEqual([s.run("readMsgs()[0].title"), s.run("readMsgs()[0].body")], ["Mario", "Riunione\n"]);
});
test("ciò che ModWatch non gestisce arriva ad Android Integration", () => {
  const s = simulate(); s.run("var preso;GB0=function(e){preso=e.t}"); gb(s, { t: "http" }); assert.equal(s.run("preso"), "http");
  gb(s, { t: "is_gps_active" }); assert.equal(s.run("preso"), "http");
});

test("telefono: il primo diventa il proprietario, gli altri vengono scollegati senza perdere dati", () => {
  const s = simulate(); s.w.online = false; s.boot(); s.run("cfg.goal=9000;save()");
  s.connect(PHONE); assert.deepEqual([trust(s).own, s.w.kicked], [PHONE, 0]); s.connect(PHONE); assert.equal(s.w.kicked, 0);
  s.connect(OTHER); assert.deepEqual([s.w.kicked, s.w.online, trust(s).own, s.run("mode")], [1, false, PHONE, "app"]);
  s.w.ui.touch(1, { x: 40, y: 155 }); assert.equal(s.run("mode"), "clock"); assert.ok(s.files["modwatch.json"]);
  s.connect(OTHER); assert.deepEqual([s.w.kicked, s.run("mode")], [2, "clock"], "non lo richiede di continuo");
  s.connect(PHONE); assert.equal(s.w.online, true);
});
test("telefono nuovo: entra solo dopo aver cancellato tutto, tranne i programmi", () => {
  const dati = { "health-2026-12.raw": "x", "mwlang.json": "{}", "messages.json": "[]", "recorder.log20261221a.csv": "x" };
  const s = simulate({ files: { ...dati, "health.info": J({ files: "health,altro.app.js" }), "altro.app.js": "codice", "setting.json": "{}", ".boot0": "x", "modwatch.info": J({ files: "modwatch.icons,sched" }), "modwatch.trust.json": J({ own: PHONE, dev: ["pc"] }) } });
  s.w.online = false; s.boot(); s.run("cfg.goal=9000;save()"); gb(s, { t: "notify", id: 1, title: "a", body: "b" }); s.run("showClock()");
  s.connect(OTHER); s.w.ui.touch(1, { x: 130, y: 155 }); assert.equal(s.run("L.title"), "Cancellare tutto?");
  s.run("L.m['Sì, cancella'].act()"); s.connect(OTHER); assert.equal(s.w.online, false, "bloccato mentre cancella");
  s.go(5000); assert.ok(s.w.rebooted); s.kill();
  assert.deepEqual(Object.keys(s.files).sort(), [".boot0", "altro.app.js", "health", "health.info", "modwatch.icons", "modwatch.info", "modwatch.trust.json", "sched", "setting.json"]);
  assert.deepEqual(trust(s), { dev: ["pc"] });
  const t = simulate({ files: s.files }); t.w.online = false; t.boot(); t.connect(OTHER); assert.deepEqual([trust(t).own, t.w.kicked, t.run("cfg.goal")], [OTHER, 0, 8000]);
  t.connect("pc"); assert.equal(t.w.kicked, 0);
});
test("telefono che cambia indirizzo: lo si abbina e poi lo si riconosce", () => {
  const s = simulate(); s.w.online = false; s.boot(); s.connect(RPA); s.go(4000); assert.equal(trust(s).own, undefined);
  s.w.bonds = { [RPA]: PHONE, [RPA2]: PHONE }; s.w.bond(); s.go(2000); assert.equal(trust(s).own, PHONE);
  s.connect(RPA2); assert.equal(s.w.kicked, 0); s.connect("5b:00:00:00:00:09 private-resolvable"); assert.equal(s.w.kicked, 1);
});
test("chi è già collegato quando parte il controllo viene verificato", () => {
  const s = simulate({ files: { "modwatch.trust.json": J({ own: PHONE }) } }); s.w.peer = OTHER; s.boot(); assert.equal(s.w.kicked, 1);
});

test("l'app compilata si avvia e funziona come i sorgenti", async () => {
  const code = await minified(), a = simulate(), b = simulate({ code });
  for (const c of ["showClock()", "showMainMenu()", "goApps()", "goTo('steps')", "openTimer()", "GB({t:'notify',id:1,src:'WhatsApp',title:'Mario',body:'Ciao'})", "showNotifs()"]) {
    a.run(c); b.run(c); assert.ok(a.pixels() == b.pixels(), c);
  }
});
test("l'editor conosce tutti gli elementi, i dati e le icone dell'orologio", () => {
  const ed = readFileSync(new URL("../web/editor.js", import.meta.url), "utf8"), s = simulate();
  const has = (blocco, k) => assert.match(ed.slice(ed.indexOf("const " + blocco)), new RegExp(`[ {]${k}: `), blocco + " " + k);
  for (const k of s.run("Object.keys(ITEMS)")) has("KINDS", k);
  for (const k of s.run("Object.keys(VALS)")) has("DATA", k);
  for (const k of s.run("Object.keys(ICONS)")) has("ICON_NAMES", k);
});
test("quadranti: anteprima a schermo intero, swipe per cambiarli, tocco per sceglierli", () => {
  const s = simulate(), first = s.run("cfg.faceFile"), files = s.run("faceFiles()");
  s.run("showFaceMenu()");
  assert.equal(s.run("mode"), "faces");
  const a = s.pixels();
  s.w.ui.swipe(-1, 0); s.flush();
  assert.notEqual(s.pixels(), a, "lo swipe mostra un altro quadrante");
  const next = files[(files.indexOf(first) + 1) % files.length];
  assert.equal(s.run("cfg.faceFile"), first, "guardare non cambia il quadrante");
  s.w.ui.swipe(1, 0); s.w.ui.swipe(-1, 0); s.flush();
  s.w.ui.touch(1, { x: 88, y: 88 }); s.flush();
  assert.deepEqual([s.run("cfg.faceFile"), s.run("mode")], [next, "clock"]);
  s.run("showFaceMenu()"); s.w.ui.btn(); s.flush();
  assert.notEqual(s.run("mode"), "faces", "il tasto torna indietro");
  assert.equal(s.run("cfg.faceFile"), next);
});
test("Bluetooth: comandi solo a chi è abbinato con il codice mostrato sull'orologio", () => {
  const s = simulate({ files: { "modwatch.trust.json": J({ own: PHONE }) } }); s.boot();
  assert.equal(J(s.w.security), J({ display: 1, mitm: 1, bond: 1, encryptUart: 1 }));
  s.connect(PHONE); s.fire("passkey", "123456"); s.flush();
  assert.deepEqual([s.run("mode"), s.run("UI.busy")], ["app", 1], "il codice resta sullo schermo");
  const k = s.w.kicked; s.secure("mitm"); s.flush();
  assert.deepEqual([s.run("mode"), s.w.kicked], ["clock", k], "abbinato: torna al quadrante");
  s.connect(PHONE); s.secure("plain"); assert.equal(s.w.kicked, k + 1, "abbinamento senza codice rifiutato");
});
test("Bluetooth: il telefono conosciuto ma non abbinato riceve la richiesta di abbinamento", () => {
  const s = simulate({ files: { "modwatch.trust.json": J({ own: PHONE }) } }); s.boot();
  s.connect(PHONE); s.go(4000); assert.equal(s.w.asked, 1, "abbinamento chiesto");
  s.connect(PHONE); s.w.enc = "mitm"; s.go(4000); assert.equal(s.w.asked, 1, "già abbinato: niente");
});
test("batteria: le letture ballerine diventano un valore stabile che fuori carica non risale", () => {
  const s = simulate(); s.w.batt = 98; s.boot();
  const seen = [];
  for (const b of [97, 99, 98, 97, 99, 98, 99, 97, 98, 99, 98, 97, 99, 98]) { s.w.batt = b; s.go(60000); seen.push(s.run("E.getBattery()")); }
  const late = seen.slice(6);
  assert.ok(late.every((v, i) => i == 0 || v <= late[i - 1]), "non risale: " + seen);
  assert.ok(Math.max(...late) - Math.min(...late) <= 1, "stabile: " + seen);
  s.w.batt = 60; for (let i = 0; i < 10; i++) s.go(60000);
  assert.ok(s.run("E.getBattery()") <= 62, "un calo vero si vede");
  s.w.charging = true; s.w.batt = 70; s.fire("charging", true); assert.equal(s.run("E.getBattery()"), 70, "in carica sale subito");
  s.w.charging = false; s.w.batt = 69; s.fire("charging", false); s.fire("kill");
  const t = simulate({ files: s.files }); t.w.batt = 64; t.boot(); assert.equal(t.run("E.getBattery()"), 68, "dopo un riavvio riparte dal valore di prima");
});
test("collegandosi, l'orologio dice anche la versione di ModWatch (l'app la usa per gli aggiornamenti)", () => {
  const s = simulate(); s.w.sent = []; s.fire("connect", "aa:00:00:00:00:01 public"); s.go(2500);
  const v = s.w.sent.find(o => o.t == "ver");
  assert.equal(v && v.mw, s.run("VERSION"));
});
test("menu ordinato dal telefono: pagine e app a tutto schermo o nella lista", () => {
  const s = simulate();
  const def = s.run("buildPages();pages.join()");
  s.run("menuSet([['timer',1],['steps',0]]);buildPages()");
  // Il timer diventa una pagina, i passi vanno nella lista; ciò che non è nell'elenco resta com'è di serie, in fondo
  assert.equal(s.run("pages[1]"), "timer");
  assert.ok(!s.run("pages.includes('steps')"));
  assert.equal(s.run("pages[pages.length-1]"), "settings");
  assert.equal(s.run("menuInfo()[0].join()"), "timer,Timer,1,1");
  s.run("goTo('timer')"); assert.equal(s.run("mode"), "app");
  s.run("goApps()"); assert.equal(s.run("mode"), "clock");       // dalla prima pagina indietro: il quadrante
  s.run("goTo('apps')"); assert.equal(s.run("L.keys[0]"), "Passi");
  s.run("L.m['Passi'].act()"); assert.equal(s.run("mode"), "app");
  s.run("goApps()"); assert.equal(s.run("mode + L.title"), "menuApp");
  s.run("menuSet(undefined);buildPages()"); assert.equal(s.run("pages.join()"), def);
});
