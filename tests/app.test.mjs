// Esegue tutta l'app con un orologio simulato e ne prova il comportamento
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { source, iconFile, iconNames } from "../tools/build.mjs";

function boot() {
  const files = {}, on = {}, w = { locked: true, light: false, buzz: 0, ui: null };
  const Storage = {
    read: f => files[f], write: (f, d) => { files[f] = d; return true; }, erase: f => { delete files[f]; },
    readJSON: f => files[f] === undefined ? undefined : JSON.parse(files[f]),
    writeJSON: (f, o) => { files[f] = JSON.stringify(o); return true; }, list: re => Object.keys(files).filter(f => re.test(f))
  };
  const g = new Proxy({ theme: { fg: "#fff", bg: "#000" }, stringWidth: s => String(s).length * 9, wrapString: s => [s] },
    { get: (t, k, self) => k in t ? t[k] : () => self });
  const Bangle = {
    on: (e, f) => (on[e] ||= []).push(f), setUI: u => w.ui = u, buzz: () => { w.buzz++; return Promise.resolve(); },
    isLocked: () => w.locked, setLocked: v => { if (w.locked != v) { w.locked = v; (on.lock || []).forEach(f => f(v)); } }, setLCDPower: v => w.light = !!v,
    isCharging: () => false, getHealthStatus: () => ({ steps: 1234 }), setHRMPower() {}, setGPSPower() {}
  };
  const ctx = vm.createContext({ g, Bangle, Bluetooth: { println() {} }, process: { env: {} }, require: () => Storage, atob, print: m => { throw new Error(m); }, BTN: 0, setWatch() {},
    E: { on() {}, showMenu() {}, getBattery: () => 80 }, NRF: { on() {}, getSecurityStatus: () => ({ connected: true }) },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {} });
  vm.runInContext(source, ctx);
  return { w, run: c => vm.runInContext(c, ctx) };
}
const N = "GB({t:'notify',id:1,src:'WhatsApp',title:'Mario',body:'Ciao'})";

test("una notifica accende e sblocca lo schermo", () => {
  const { w, run } = boot();
  run(N);
  assert.deepEqual([w.light, w.locked, w.buzz, run("mode"), run("unreadCount()")], [true, false, 1, "msg", 1]);
});
test("se l'orologio è in uso vibra soltanto, senza cambiare schermata", () => {
  for (const [apri, modo] of [["showMainMenu()", "menu"], ["showClock()", "clock"], ["openTimer()", "app"]]) {
    const { w, run } = boot();
    run("Bangle.setLocked(false)"); run(apri); run(N);
    assert.deepEqual([run("mode"), w.buzz, run("unreadCount()")], [modo, 1, 1], apri);
  }
});
test("una seconda notifica sostituisce la prima solo se non la si sta leggendo", () => {
  const { w, run } = boot(), N2 = N.replace("id:1", "id:2");
  run(N); const prima = w.ui; run(N2);
  assert.notEqual(w.ui, prima); assert.equal(run("unreadCount()"), 2);
  w.ui.touch(); const aperta = w.ui; run(N.replace("id:1", "id:3"));
  assert.equal(w.ui, aperta); assert.equal(w.buzz, 3);
});
test("durante un allenamento a schermo bloccato si mostra, poi si torna all'allenamento", () => {
  const { w, run } = boot();
  run("cfg.actBuzz=0;startSport(0)"); run(N);
  assert.equal(run("mode"), "msg"); w.ui.btn(); assert.equal(run("mode"), "sport");
});
test("se la si ignora si torna al quadrante e resta da leggere", () => {
  const { w, run } = boot();
  run(N); w.light = false; run("Bangle.setLocked(true)");
  assert.deepEqual([run("mode"), run("unreadCount()")], ["clock", 1]);
});
test("toccare lo schermo o premere il tasto la segna come letta", () => {
  for (const azione of ["touch", "btn"]) {
    const { w, run } = boot();
    run(N); w.ui[azione]();
    assert.equal(run("unreadCount()"), 0, azione);
  }
});
test("con Non disturbare lo schermo resta spento e l'orologio non vibra", () => {
  const { w, run } = boot();
  run("cfg.dnd=true"); run(N);
  assert.deepEqual([w.light, w.locked, w.buzz, run("mode"), run("unreadCount()")], [false, true, 0, "clock", 1]);
});
test("l'accensione si può disattivare", () => {
  const { w, run } = boot();
  run("cfg.notifLight=false"); run(N);
  assert.deepEqual([w.light, run("mode")], [false, "msg"]);
});
test("le app note hanno la loro icona, anche col difetto di indexOf del firmware", () => {
  const { run } = boot();
  assert.deepEqual([run("has('gmail','mail')"), run("has('instagram','messenger')")], [true, false]);
});
test("ogni app in elenco ha un'immagine valida", () => {
  const { run } = boot();
  assert.equal(iconFile.length, iconNames.length * 298);
  for (let i = 0; i < iconFile.length; i += 298) assert.deepEqual([...iconFile.subarray(i, i + 3)], [28, 28, 0x83]);
  for (const [, nome, , lettera] of source.matchAll(/\["[a-z]+", "([^"#]+)"(, "(.)")?\]/g)) if (!lettera && !["Una volta", "Ogni giorno", "Lun-Ven", "Weekend"].includes(nome)) assert.ok(iconNames.includes(nome), nome);
  assert.deepEqual([...run("findApp('Instagram')")], ["instagram", "instagram"]);
  assert.equal(run("findApp('Banca')")[2], "B");
});
test("le notifiche conservate hanno un limite, nel numero e nel testo", () => {
  const { run } = boot();
  run("cfg.dnd=true");
  for (let i = 0; i < 40; i++) run(N.replace("id:1", "id:" + i).replace("Ciao", "x".repeat(5000)));
  assert.deepEqual([run("readMsgs().length"), run("readMsgs()[9].id"), run("readMsgs()[0].body.length"), run("unreadCount()")], [10, 39, 400, 10]);
  run("cfg.notifMax=5;writeMsgs(readMsgs())");
  assert.deepEqual([run("readMsgs().length"), run("readMsgs()[4].id"), run("unreadCount()")], [5, 39, 5]);
  run("writeMsgs([])"); assert.equal(run("unreadCount()"), 0);
});
test("aprire una notifica, sull'orologio o sul telefono, la lascia in elenco come letta", () => {
  const { w, run } = boot();
  run("cfg.dnd=true"); run(N); run(N.replace("id:1", "id:2"));
  run("showMsg(readMsgs()[0],showNotifs)"); run("GB({t:'notify-',id:2})");
  assert.deepEqual([run("readMsgs().length"), run("unreadCount()")], [2, 0]);
  run("showNotifs()"); assert.equal(run("L.keys[L.keys.length-1]"), "Cancella tutte");
  run("L.m['Cancella tutte'].act()"); assert.equal(run("readMsgs().length"), 0);
});
test("notifica letta sul telefono: ignora, segna come letta o rimuovi", () => {
  for (const [scelta, restano, daLeggere] of [[0, 1, 1], [1, 1, 0], [2, 0, 0]]) {
    const { run } = boot();
    run("cfg.dnd=true;cfg.notifSync=" + scelta); run(N); run("GB({t:'notify-',id:1})");
    assert.deepEqual([run("readMsgs().length"), run("unreadCount()")], [restano, daLeggere], "scelta " + scelta);
  }
});
test("i nomi troppo lunghi vengono tagliati, quelli corti no", () => {
  const { run } = boot();
  assert.equal(run("fit('Mario',130)"), "Mario");
  const t = run("fit('Alessandro Bartolomeo De Santis',130)");
  assert.ok(t.startsWith("Alessandro") && t.endsWith("..") && t.length * 9 <= 130, t);
});
test("la lista delle notifiche si apre, anche con mittenti uguali", () => {
  const { run } = boot();
  run("cfg.dnd=true"); run(N); run(N.replace("id:1", "id:2")); run("showNotifs()");
  assert.equal(run("L.keys.length"), 3);
});
