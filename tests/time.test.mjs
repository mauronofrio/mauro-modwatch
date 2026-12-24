// Ciò che dipende dal tempo: sveglie, ora legale, riavvii, blocco dello schermo, pause, mezzanotte, luce
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.mjs";
const MIN = 60000, HOUR = 60 * MIN, at = (y, m, d, h, mi = 0) => new Date(y, m - 1, d, h, mi);
const gb = (s, o) => s.run(`GB(${JSON.stringify(o)})`);
const alarm = (s, h, m, r = "tutti") => s.run(`cfg.alarms.push({h:${h},m:${m},on:true,r:'${r}'});save();syncSched()`);
// Ora in cui l'orologio comincia a suonare, entro ms
function ringsAt(s, ms) {
  for (const end = s.w.now + ms; s.w.now < end;) { s.go(5000); if (s.run("mode") == "ring") return new Date(s.w.now).toTimeString().slice(0, 5); }
}

test("la sveglia suona all'ora giusta, anche nelle notti del cambio d'ora", () => {
  for (const [y, m, d] of [[2026, 12, 21], [2027, 3, 27], [2027, 10, 30]]) for (const sched37 of [false, true]) {
    const s = simulate({ now: at(y, m, d, 22) }); s.w.sched37 = sched37; alarm(s, 7, 0);
    assert.equal(ringsAt(s, 12 * HOUR), "07:00", `${d}/${m} ${sched37}`);
    s.w.ui.btn(); assert.equal(ringsAt(s, 20 * HOUR), undefined, "una volta sola");
  }
});
test("un timer a cavallo del cambio d'ora dura il giusto", () => {
  for (const start of [at(2027, 3, 28, 1, 50), new Date(+at(2027, 10, 31, 1, 50) + HOUR)]) {
    const s = simulate({ now: start }); s.run("startTimer(20)"); ringsAt(s, 3 * HOUR);
    assert.ok(Math.abs(s.w.now - start - 20 * MIN) < 5000, start + " " + (s.w.now - start) / MIN);
  }
});
test("creare una sveglia per un'ora già passata non la fa suonare subito", () => {
  const s = simulate({ now: at(2026, 12, 21, 18) }); s.w.sched37 = true; alarm(s, 7, 0);
  assert.equal(ringsAt(s, HOUR), undefined); assert.equal(ringsAt(s, 14 * HOUR), "07:00");
});
test("sveglia a schermo bloccato: dopo mezzo minuto il tocco posticipa ancora", () => {
  const s = simulate({ now: at(2026, 12, 21, 6, 59) }); alarm(s, 7, 0); ringsAt(s, 5 * MIN);
  s.go(30000); assert.deepEqual([s.w.locked, s.run("mode")], [false, "ring"]);
  s.w.ui.touch(1, { x: 88, y: 155 }); assert.equal(s.run("mode"), "clock");
  assert.equal(ringsAt(s, 11 * MIN), "07:10");
});
test("sveglia ignorata: tre posticipi, poi smette e lascia un avviso", () => {
  const s = simulate({ now: at(2026, 12, 21, 6, 59) }); alarm(s, 7, 0); let n = 0;
  while (ringsAt(s, 30 * MIN)) { n++; while (s.run("mode") == "ring") s.go(1000); }
  assert.equal(n, 4); assert.equal(s.run("readMsgs()[0].title"), "Sveglia persa");
});
test("il posticipo si vede tra le sveglie e si annulla, anche cancellando la sveglia", () => {
  for (const come of ["showAlarms();L.m['Posticipata 07:10'].act();L.m['Sì, cancella'].act()", "editAlarm(1);L.m['Elimina']();L.m['Sì, cancella'].act()", "editAlarm(1);L.m['Attiva'].onchange(false)"]) {
    const s = simulate({ now: at(2026, 12, 21, 6, 59) }); alarm(s, 12, 0, "una"); alarm(s, 7, 0, "una"); ringsAt(s, 5 * MIN);
    s.w.ui.touch(1, { x: 88, y: 155 }); assert.ok(s.run("alarmSnoozeAt"));
    s.run(come); assert.equal(s.run("alarmSnoozeAt"), 0); assert.equal(ringsAt(s, HOUR), undefined, come);
  }
});
test("cancellare un'altra sveglia non tocca il posticipo", () => {
  const s = simulate({ now: at(2026, 12, 21, 6, 59) }); alarm(s, 12, 0); alarm(s, 7, 0); ringsAt(s, 5 * MIN); s.w.ui.touch(1, { x: 88, y: 155 });
  s.run("editAlarm(0);L.m['Elimina']();L.m['Sì, cancella'].act()"); assert.equal(s.run("snoozeI"), 0); assert.equal(ringsAt(s, 11 * MIN), "07:10");
});
test("timer, cronometro, posticipo e impostazioni sopravvivono a un riavvio", () => {
  const a = simulate(); a.run("cfg.goal=9000;save();startTimer(20);sw.run=true;sw.t0=Date.now();alarmSnoozeAt=Date.now()+600000;snoozeI=0;saveState()"); a.go(5 * MIN);
  const b = simulate({ files: a.kill(), now: a.w.now + 30000 });
  assert.deepEqual([b.run("cfg.goal"), b.run("Math.round((timerEnd-Date.now())/60000)"), b.run("Math.round(swTime()/1000)")], [9000, 15, 330]);
  assert.ok(ringsAt(b, 6 * MIN));
});
test("un timer scaduto a orologio spento da tempo non suona più", () => {
  const a = simulate(); a.run("startTimer(5)"); const b = simulate({ files: a.kill(), now: a.w.now + HOUR });
  assert.equal(b.run("timerEnd"), 0); assert.equal(ringsAt(b, HOUR), undefined);
});
test("allenamento: se la batteria finisce si perdono al massimo 2 minuti", () => {
  const a = simulate(); a.run("startSport(0)"); a.go(9 * MIN + 30000);
  const b = simulate({ files: a.files, now: a.w.now + HOUR });          // senza kill: spento di colpo
  assert.equal(b.run("mode"), "sport"); assert.ok(b.run("sport.paused")); assert.ok(b.run("elapsed()") >= 7.5 * MIN);
});
test("distanza: camminando, correndo e in bici è giusta; da fermi resta zero", () => {
  for (const v of [0.8, 1.4, 1.9, 2.8, 8, 0]) {
    const s = simulate(); s.run("startSport(1)");
    for (let i = 0; i <= 600; i++) { s.w.now += 1000; s.fire("GPS", { fix: 1, lat: 41.9 + v * i / 111195, lon: 12.5 + (v ? 0 : (i % 3) / 1e5), alt: 1 }); }
    assert.ok(Math.abs(s.run("sport.dist") - v * 600) <= 8, v + " m/s: " + s.run("sport.dist"));
  }
});
test("GPS: si spegne dopo 5 minuti di pausa e torna con Riprendi", () => {
  const s = simulate(); s.run("startSport(0)"); assert.equal(s.w.gps, 1);
  s.run("showSportMenu();L.m['Pausa']()"); s.go(4 * MIN); assert.equal(s.w.gps, 1); s.go(2 * MIN); assert.equal(s.w.gps, 0);
  s.run("showSportMenu();L.m['Riprendi']()"); assert.equal(s.w.gps, 1);
});
test("eliminare un allenamento chiede conferma", () => {
  const s = simulate(); s.run("startSport(0);showSportMenu();L.m['Elimina allenamento']()"); assert.ok(s.run("!!sport"));
  s.run("L.m['No']()"); assert.equal(s.run("mode"), "sportmenu"); s.run("L.m['Elimina allenamento']();L.m['Sì, cancella'].act()"); assert.equal(s.run("sport"), null);
});
test("chiamata: dopo 30 secondi Rifiuta funziona ancora", () => {
  const s = simulate(); gb(s, { t: "call", cmd: "incoming", name: "A" }); s.go(30000); assert.equal(s.w.locked, false);
  s.w.ui.touch(1, { x: 40, y: 150 }); assert.equal(s.w.sent.filter(o => o.t == "call").length, 1);
});
test("torcia: resta accesa, al massimo 5 minuti; una chiamata ripristina la luce", () => {
  const s = simulate({ now: at(2026, 12, 21, 20) }); s.files["setting.json"] = '{"brightness":0.25}'; s.run("lightSys=undefined;applyLight();Bangle.setLocked(false);showTorch()");
  assert.equal(s.w.bright, 1); s.go(MIN); assert.equal(s.run("mode"), "torch"); s.go(5 * MIN); assert.deepEqual([s.run("mode"), s.w.bright], ["clock", 0.25]);
  s.run("showTorch()"); gb(s, { t: "call", cmd: "incoming", name: "A" }); assert.equal(s.w.bright, 0.25);
});
test("luce: sempre presente, più tenue di giorno, piena la sera", () => {
  const s = simulate({ now: at(2026, 12, 21, 7, 58) }); s.run("applyLight()"); assert.equal(s.w.bright, 1);
  s.go(5 * MIN); assert.equal(s.w.bright, 0.3); s.go(10 * HOUR); assert.equal(s.w.bright, 1);
  s.run("cfg.dayLight=1;applyLight()"); s.go(15 * HOUR); assert.equal(s.w.bright, 1);
});
test("trova telefono suona per un minuto, non per 10 secondi", () => {
  const s = simulate(); s.run("openFind()"); s.go(50000); const off = () => s.w.sent.filter(o => o.t == "findPhone" && !o.n).length;
  assert.equal(off(), 0); s.go(30000); assert.equal(off(), 1);
});
test("trova orologio annullato durante una chiamata non suona dopo", () => {
  const s = simulate(); gb(s, { t: "call", cmd: "incoming", name: "A" }); gb(s, { t: "find", n: true }); gb(s, { t: "find", n: false }); gb(s, { t: "call", cmd: "end" });
  assert.equal(s.run("mode"), "clock");
});
test("misura del battito: arriva in fondo senza che lo schermo si blocchi", () => {
  const s = simulate(); s.run("cfg.cardio=true;Bangle.setLocked(false);goTo('hr')"); s.w.ui.touch(1, { x: 88, y: 60 }); s.go(29000);
  assert.deepEqual([s.run("mode"), s.run("hrLive")], ["page", 1]); s.go(2000); assert.equal(s.run("hrLive"), 0);
});
test("notifica senza accendere lo schermo: dopo 15 secondi torna il quadrante e resta da leggere", () => {
  const s = simulate(); s.run("cfg.notifLight=false"); gb(s, { t: "notify", id: 1, title: "a", body: "b" });
  assert.equal(s.run("mode"), "msg"); s.go(16000); assert.deepEqual([s.run("mode"), s.run("unreadCount()"), s.w.locked], ["clock", 1, true]);
});
test("obiettivo: nessun falso avviso a mezzanotte, e quello del giorno dopo arriva", () => {
  const s = simulate({ now: at(2026, 12, 21, 23, 58) }); s.w.steps = 9000; s.run("cfg.goalDay=dayKey(new Date());cfg.dnd=true"); s.go(2 * MIN + 500);
  assert.equal(s.run("readMsgs().length"), 0); s.w.steps = 0; s.go(HOUR); s.w.steps = 9000; s.go(MIN); assert.equal(s.run("readMsgs().length"), 1);
});
test("batteria scarica: un avviso al 15%, uno al 5%, nessuno in carica", () => {
  const s = simulate(); s.run("cfg.dnd=true;cfg.goalNote=false"); let n = [];
  for (const b of [20, 15, 14, 10, 5, 4]) { s.w.batt = b; s.fire("health", { steps: 50 }); n.push(s.run("readMsgs().length?readMsgs()[0].body:''")); }
  assert.deepEqual(n, ["", "15%", "15%", "15%", "5%", "5%"]);
  s.w.charging = true; s.run("writeMsgs([])"); s.fire("health", { steps: 50 }); assert.equal(s.run("readMsgs().length"), 0);
});
test("sonno: la notte giusta anche appena dopo mezzanotte del cambio d'ora", () => {
  const s = simulate({ now: at(2027, 3, 29, 0, 30) });
  for (let k = 0; k < 48; k++) s.w.health.push({ date: new Date(+at(2027, 3, 27, 22) + k * 10 * MIN), steps: 0, bpm: 0, movement: 1, activity: "LIGHT_SLEEP" });
  assert.equal(s.run("night(new Date())"), null);
});
test("tenendo premuto + il valore corre, con un tocco fa un passo, con uno swipe nulla", () => {
  const s = simulate(); s.run("Bangle.setLocked(false);cfg.alarms=[{h:7,m:0,on:false,r:'una'}];editAlarm(0);showNumEdit('Minuti',L.m['Minuti'])");
  const plus = { x: 156, y: 90 }, press = ms => { s.w.ui.drag({ ...plus, dx: 0, dy: 0, b: 1 }); s.go(ms); s.w.ui.drag({ ...plus, dx: 0, dy: 0, b: 0 }); s.w.ui.touch(2, plus); };
  press(50); press(50); s.w.ui.drag({ ...plus, dx: 0, dy: 0, b: 1 }); s.w.ui.drag({ x: 110, y: 90, dx: -46, dy: 0, b: 1 }); s.go(2000); s.w.ui.drag({ x: 110, y: 90, dx: 0, dy: 0, b: 0 });
  const ui = s.w.ui; press(2000); ui.touch(1, { x: 88, y: 155 }); s.go(50);
  const m = s.run("cfg.alarms[0].m"); assert.ok(m >= 25 && m <= 40, "minuti " + m);
  s.run("openTimer()"); press(50); assert.equal(s.run("cfg.timerMin"), 6);
  assert.ok(!JSON.parse(s.files["modwatch.json"]).timerMin); s.w.ui.touch(1, { x: 88, y: 155 }); assert.equal(JSON.parse(s.files["modwatch.json"]).timerMin, 6);
});
test("spegnere Dati al telefono ferma anche i dati in diretta", () => {
  const s = simulate(); gb(s, { t: "act", hrm: true, stp: true, int: 1 }); s.go(3000); const n = s.w.sent.filter(o => o.t == "act").length; assert.ok(n >= 2);
  s.run("showModMenu();L.m['Dati al telefono'].onchange(false)"); s.go(20000); assert.equal(s.w.sent.filter(o => o.t == "act").length, n);
});
test("fuso: la regola mandata dal telefono resta dopo un riavvio; senza telefono, o scegliendo Italia, vale quella italiana", () => {
  const IT = [60, 60, 4, 0, 2, 0, 120, 4, 0, 9, 0, 180], NY = [60, -300, 1, 0, 2, 0, 120, 0, 0, 10, 0, 120];
  const zone = files => { const s = simulate({ files: Object.fromEntries(Object.entries(files).map(([f, o]) => [f, JSON.stringify(o)])) }); s.boot(); return [].concat(s.w.zone); };
  assert.deepEqual(zone({}), IT);
  assert.deepEqual(zone({ "modwatch.tz.json": { d: NY } }), NY);
  assert.deepEqual(zone({ "modwatch.tz.json": { z: 5.5 } }), [5.5]);                       // India: niente ora legale
  assert.deepEqual(zone({ "modwatch.tz.json": { d: NY }, "modwatch.json": { tz: "it" } }), IT);
  assert.deepEqual(zone({ "modwatch.json": { tz: "phone" } }), [undefined]);               // Gadgetbridge: decide il sistema
});
test("fuso: la scelta nel menu si salva anche quando è Italia", () => {
  const s = simulate(), tz = () => JSON.parse(s.files["modwatch.json"] || "{}").tz;
  s.run("showTimeMenu()"); assert.equal(s.run("L.m['Fuso orario'].value"), 1);
  s.run("L.m['Fuso orario'].onchange(0)"); assert.equal(tz(), "it");
  s.run("L.m['Fuso orario'].onchange(1)"); assert.equal(tz(), "phone");
});
test("sveglia e timer durante il codice di abbinamento suonano appena si chiude, comunque si chiuda", () => {
  for (const close of ["mwPassDone()", "UI.btn()", "UI.swipe(1)", ""]) {
    const s = simulate({ now: at(2026, 12, 21, 6, 59, 40) }); alarm(s, 7, 0); s.go(30000);
    s.run("mwPass('123456')"); s.go(32000); assert.equal(s.run("ringQ.length"), 1, "in attesa");
    if (close) s.run(close); else s.go(20000);
    assert.equal(s.run("mode"), "ring", close || "da sola"); s.w.ui.btn(); assert.equal(s.run("mode"), "clock");
  }
  const s = simulate(); s.run("mwPass('123456')"); s.run("mwPassDone()"); assert.equal(s.run("mode"), "clock");
  // Il codice arriva mentre la sveglia suona, o durante una chiamata: dopo si riprende da lì
  const r = simulate({ now: at(2026, 12, 21, 6, 59) }); alarm(r, 7, 0); ringsAt(r, 5 * MIN); r.run("mwPass('123456')"); assert.equal(r.run("mode"), "app");
  r.run("mwPassDone()"); assert.equal(r.run("mode"), "ring"); r.w.ui.btn(); assert.equal(r.run("mode"), "clock");
  gb(r, { t: "call", cmd: "incoming", name: "A" }); r.run("mwPass('123456')"); r.run("mwPassDone()"); assert.equal(r.run("mode"), "call");
});
