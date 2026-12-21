// Esegue tutta l'app con un orologio simulato e ne prova il comportamento
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
const src = new URL("../src/", import.meta.url);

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
    setLocked: v => { if (w.locked != v) { w.locked = v; (on.lock || []).forEach(f => f(v)); } }, setLCDPower: v => w.light = !!v,
    isCharging: () => false, getHealthStatus: () => ({ steps: 1234 }), setHRMPower() {}, setGPSPower() {}
  };
  const ctx = vm.createContext({ g, Bangle, require: () => Storage, print: m => { throw new Error(m); }, BTN: 0, setWatch() {},
    E: { on() {}, showMenu() {}, getBattery: () => 80 }, NRF: { on() {}, getSecurityStatus: () => ({ connected: true }) },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {} });
  const code = readdirSync(src).filter(f => /^\d/.test(f)).sort().map(f => readFileSync(new URL(f, src), "utf8")).join("\n");
  vm.runInContext(code, ctx);
  return { w, run: c => vm.runInContext(c, ctx) };
}
const N = "GB({t:'notify',id:1,src:'WhatsApp',title:'Mario',body:'Ciao'})";

test("una notifica accende e sblocca lo schermo", () => {
  const { w, run } = boot();
  run(N);
  assert.deepEqual([w.light, w.locked, w.buzz, run("mode"), run("unreadCount()")], [true, false, 1, "msg", 1]);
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
