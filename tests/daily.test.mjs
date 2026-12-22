// Chiamate, musica, storico, sonno, previsioni, promemoria, non disturbare a orari, dati al telefono
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.mjs";
const J = JSON.stringify, gb = (s, o) => s.run(`GB(${J(o)})`), fire = (s, e, a) => s.on[e].forEach(f => f(a));
const sent = (s, t) => s.w.sent.filter(o => o.t == t);
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m);
const now = (s, d) => { s.w.now = +d; };

test("chiamata: si mostra anche con l'orologio in uso, si silenzia e si rifiuta", () => {
  const s = simulate(); s.w.locked = false; s.run("mode='menu';showMainMenu()");
  gb(s, { t: "call", cmd: "incoming", name: "Mamma", number: "+39123" });
  assert.deepEqual([s.run("mode"), s.w.buzz > 0, s.w.light], ["call", true, true]);
  s.w.ui.btn(); assert.deepEqual([s.run("mode"), s.run("!!callIv")], ["call", false]);
  s.w.ui.touch(1, { x: 40, y: 150 });
  assert.deepEqual([sent(s, "call"), s.run("mode")], [[{ t: "call", n: "REJECT" }], "clock"]);
});
test("chiamata: finisce quando lo dice il telefono, e una notifica non la copre", () => {
  const s = simulate(); gb(s, { t: "call", cmd: "incoming", number: "123" });
  s.w.locked = true; gb(s, { t: "notify", id: 1, src: "WhatsApp", title: "a", body: "b" }); assert.equal(s.run("mode"), "call");
  gb(s, { t: "call", cmd: "end" }); assert.equal(s.run("mode"), "clock");
});
test("chiamata e sveglia insieme: nessuna delle due va persa", () => {
  const s = simulate(); s.run("cfg.alarms=[{h:7,m:0,on:true,r:'tutti'}]");
  gb(s, { t: "call", cmd: "incoming", name: "A" }); s.run("mwFire('a0')"); assert.equal(s.run("mode"), "call");
  gb(s, { t: "call", cmd: "end" }); assert.equal(s.run("mode"), "ring");
  gb(s, { t: "call", cmd: "incoming", name: "B" }); assert.equal(s.run("mode"), "ring");
  s.w.ui.btn(); assert.equal(s.run("mode"), "call");
});
test("non disturbare a orari, anche a cavallo della mezzanotte", () => {
  const s = simulate(); s.run("cfg.dndAuto=true;cfg.dndA=23;cfg.dndB=7");
  const r = [22, 23, 3, 7].map(h => { now(s, at(21, h)); return s.run("isDnd()"); }); assert.deepEqual(r, [false, true, true, false]);
  now(s, at(21, 3)); s.w.buzz = 0; s.w.light = false; gb(s, { t: "call", cmd: "incoming", name: "A" });
  assert.deepEqual([s.run("mode"), s.w.buzz, s.w.light], ["call", 0, false]);
});
test("musica: mostra il brano e invia i comandi", () => {
  const s = simulate(); s.run("openMusic()"); const vuota = s.pixels();
  gb(s, { t: "musicinfo", track: "Azzurro", artist: "Celentano" }); gb(s, { t: "musicstate", state: "play" }); assert.notEqual(s.pixels(), vuota);
  for (const [x, y] of [[88, 115], [88, 115], [30, 115], [150, 115], [30, 158], [150, 158]]) s.w.ui.touch(1, { x, y });
  assert.deepEqual(sent(s, "music").map(o => o.n), ["pause", "play", "previous", "next", "volumedown", "volumeup"]);
});
test("trova telefono smette di suonare uscendo in qualunque modo", () => {
  for (const esci of ["showClock()", "goApps()", "GB({t:'call',cmd:'incoming',name:'A'})"]) {
    const s = simulate(); s.run("openFind()"); s.run(esci); s.run("showClock()");
    assert.deepEqual(sent(s, "findPhone").map(o => o.n), [true, false], esci);
  }
});
test("il telefono fa suonare l'orologio e lo ferma", () => {
  const s = simulate(); gb(s, { t: "find", n: true }); assert.equal(s.run("mode"), "ring");
  gb(s, { t: "find", n: false }); assert.equal(s.run("mode"), "clock");
});
test("promemoria: obiettivo una volta al giorno, movimento dopo un'ora da fermo", () => {
  const s = simulate(); now(s, at(21, 15)); s.w.steps = 9000;
  fire(s, "health", { steps: 100 }); fire(s, "health", { steps: 100 });
  assert.equal(s.run("readMsgs().length"), 1); now(s, at(22, 15)); fire(s, "health", { steps: 100 }); assert.equal(s.run("cfg.goalDay"), "d20261222");
  s.run("cfg.move=true;writeMsgs([])"); for (let i = 0; i < 5; i++) fire(s, "health", { steps: 0 }); assert.equal(s.run("readMsgs().length"), 0);
  fire(s, "health", { steps: 0 }); assert.equal(s.run("readMsgs()[0].title"), "Muoviti un po'");
  s.run("writeMsgs([])"); for (let i = 0; i < 9; i++) fire(s, "health", { steps: 0, activity: "NOT_WORN" }); assert.equal(s.run("readMsgs().length"), 0);
});
function sleepData(s) {                  // 23:00-07:00, con mezz'ora sveglio alle 3; un pisolino il giorno prima
  for (let k = 0; k < 48; k++) { const d = new Date(+at(20, 23) + k * 600000); s.w.health.push({ date: d, steps: 0, bpm: 0, movement: 1, activity: k >= 24 && k < 27 ? "UNKNOWN" : k % 4 ? "LIGHT_SLEEP" : "DEEP_SLEEP" }); }
  for (let k = 0; k < 6; k++) s.w.health.push({ date: new Date(+at(20, 19) + k * 600000), steps: 0, bpm: 0, movement: 1, activity: "LIGHT_SLEEP" });
}
test("sonno: trova la notte, con fasi e risvegli", () => {
  const s = simulate(); now(s, at(21, 9)); sleepData(s);
  const n = s.run("night(new Date())");
  assert.deepEqual([n.light + n.deep, n.awake, s.run("nightClock(night(new Date()).a)"), s.run("nightClock(night(new Date()).z+1)")], [450, 30, "23:00", "07:00"]);
  s.run("buildPages();goPage(pages.indexOf('sleep'))"); assert.equal(s.run("pages[page]"), "sleep");
});
test("storico: settimana corretta e giorni passati calcolati una volta sola", () => {
  const s = simulate(); now(s, at(21, 18));
  for (let d = 15; d < 22; d++) for (let h = 8; h < 12; h++) s.w.health.push({ date: at(d, h), steps: d * 10, bpm: 60 + h, movement: 1, activity: "WALKING" });
  assert.deepEqual([...s.run("lastWeek().map(x=>x.v[0])")], [600, 640, 680, 720, 760, 800, 6240]);
  assert.deepEqual([...s.run("lastWeek()[5].v")].slice(1, 4), [70, 68, 71]);
  s.w.health = []; assert.equal(s.run("lastWeek()[0].v[0]"), 600);
  for (const k of ["steps", "hr", "sleep"]) { s.run(`openHist('${k}','${k}')`); s.w.ui.touch(1, { x: 80, y: 80 }); s.w.ui.swipe(1, 0); }
  assert.equal(s.run("mode"), "page");
});
test("previsioni: legge il blocco binario di Gadgetbridge", () => {
  const s = simulate(), b = [...Array(38).fill(0), 2, 1, 2, 3, 4, ...Array(12).fill(0), 3, 12, 256 - 2, 20, 5, 256 - 8, 11, 192, 96, 128, 0, 0, 0, 0, 0, 0, 0, 80, 100];
  gb(s, { t: "weather", v: 1, temp: 290, hi: 293, lo: 280, hum: 60, txt: "Sereno", wind: 5, loc: "Roma", code: 800 });
  gb(s, { t: "weather", v: 2, l: "Roma", d: Buffer.from(b).toString("base64").replace(/(.{20})/g, "$1\n") });
  assert.equal(J(s.run("weather.days")), J([{ h: 12, l: 5, k: 4, r: 0 }, { h: -2, l: -8, k: 1, r: 80 }, { h: 20, l: 11, k: 2, r: 100 }]));
  gb(s, { t: "weather", v: 1, temp: 291, code: 500 }); assert.equal(s.run("weather.temp"), 291); assert.equal(s.run("weather.days.length"), 3);
  s.run("openForecast()"); assert.equal(s.run("mode"), "app");
});
test("dati al telefono: stato, blocchi arretrati, e niente se disattivato", () => {
  const s = simulate(); now(s, at(21, 9)); sleepData(s);
  fire(s, "health", { steps: 50, bpm: 60, movement: 9, activity: "WALKING" }); assert.deepEqual([sent(s, "status").length, sent(s, "act")[0].stp], [1, 50]);
  s.w.sent.length = 0; gb(s, { t: "actfetch", ts: +at(21, 6) });
  assert.deepEqual([sent(s, "actfetch").map(o => o.state), sent(s, "act").length, sent(s, "act")[0].ts], [["start", "end"], 7, +at(21, 6)]);
  s.run("cfg.sync=false"); s.w.sent.length = 0; gb(s, { t: "actfetch", ts: 0 }); fire(s, "health", { steps: 5 }); assert.equal(sent(s, "act").length, 0);
});
test("allenamento: tracciato salvato, elencato, inviato, e cancellato se annullato", () => {
  const s = simulate(); s.run("startSport(0)");
  for (let i = 0; i < 5; i++) { s.w.now += 5000; fire(s, "GPS", { fix: 1, lat: 41.9 + i / 1e4, lon: 12.5, alt: 50 }); }
  const f = s.run("sport.f"); assert.match(f, /^recorder\.log\d{8}a\.csv$/); assert.equal(s.files[f].split("\n").length, 7);
  s.run("endSport(true)"); gb(s, { t: "listRecs" }); assert.deepEqual(sent(s, "actTrksList")[0].list, [f.slice(12, 21)]);
  gb(s, { t: "fetchRec", id: f.slice(12, 21) }); assert.equal(sent(s, "actTrk")[0].lines, "erase");
  s.run("startSport(1)"); s.w.now += 9000; fire(s, "GPS", { fix: 1, lat: 1, lon: 1, alt: NaN }); const g = s.run("sport.f"); assert.notEqual(g, f); s.run("endSport(false)"); assert.equal(s.files[g], undefined);
});
test("lo storico si prepara da solo, un giorno per volta", () => {
  const s = simulate(); now(s, at(21, 18)); s.w.health.push({ date: at(20, 10), steps: 500, bpm: 70, movement: 1, activity: "WALKING" });
  for (let i = 0; i < 6; i++) fire(s, "health", { steps: 50 });
  const d = JSON.parse(s.files["modwatch.days.json"]); assert.equal(Object.keys(d).length, 6); assert.deepEqual(d.d20261220, [500, 70, 70, 70, 0]);
});
test("chiamate delle app: l'icona dell'app al posto del telefono, e le versioni di Telegram hanno quella di Telegram", () => {
  const a = simulate(); gb(a, { t: "call", cmd: "incoming", name: "Giulia" }); const phone = a.pixels();
  const b = simulate(); gb(b, { t: "call", cmd: "incoming", name: "Giulia", src: "Telegram" });
  assert.equal(b.run("mode"), "call");
  assert.equal(b.run("callNow.src"), "Telegram");
  assert.notEqual(b.pixels(), phone, "intestazione con l'icona e il nome dell'app");
  for (const n of ["Plus Messenger", "Telegram X", "Nekogram", "Telegram"]) assert.equal(b.run(`findApp(${JSON.stringify(n)})[1]`), "telegram", n);
});
test("messaggi: dall'orologio si risponde con una risposta rapida e si elimina anche dal telefono", () => {
  const s = simulate(); s.run("cfg.dnd=true");
  gb(s, { t: "notify", id: 7, src: "WhatsApp", title: "Giulia", body: "Ci sei?", reply: true });
  gb(s, { t: "notify", id: 8, src: "Gmail", title: "Banca", body: "Estratto conto" });
  s.run("showMsg(readMsgs()[0],showNotifs)"); s.w.locked = false;
  s.w.ui.touch(1, { x: 88, y: 100 }); assert.equal(s.run("L.title"), "Giulia", "tocco: azioni della notifica");
  assert.ok(s.run("L.keys.indexOf('Rispondi')") >= 0);
  s.run("L.m['Rispondi'].sub()"); assert.equal(s.run("L.title"), "Rispondi");
  s.w.sent = []; s.run("L.m['Arrivo']()");
  assert.deepEqual(J(s.w.sent.filter(o => o.t == "notify")), J([{ t: "notify", id: 7, n: "REPLY", msg: "Arrivo" }]));
  s.run("showMsg(readMsgs()[1],showNotifs)"); s.w.ui.touch(1, { x: 88, y: 100 });
  assert.ok(s.run("L.keys.indexOf('Rispondi')") < 0, "senza risposta dal telefono, niente Rispondi");
  s.w.sent = []; s.run("L.m['Elimina'].act()");
  assert.deepEqual(J(s.w.sent.filter(o => o.t == "notify")), J([{ t: "notify", id: 8, n: "DISMISS" }]));
  assert.deepEqual(s.run("readMsgs().map(m=>m.id)"), [7]);
  s.w.sent = []; s.run("clearMsgs(showNotifs);L.m['Sì, cancella'].act()");
  assert.deepEqual(J(s.w.sent.filter(o => o.t == "notify")), J([{ t: "notify", id: 7, n: "DISMISS" }]), "Cancella tutte: anche sul telefono");
});
