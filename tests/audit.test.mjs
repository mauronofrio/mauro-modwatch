// Problemi trovati dall'audit: ognuno con il suo controllo, perché non tornino
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.mjs";
const MIN = 60000;
const gb = (s, o) => s.run(`GB(${JSON.stringify(o)})`);

test("un byte nullo dal telefono non arriva al testo (sarebbe l'inizio di un'immagine)", () => {
  const s = simulate();
  gb(s, { t: "notify", id: 1, src: "X", title: "a\u0000^b", body: "c\u0000d" });
  assert.deepEqual([s.run("readMsgs()[0].title"), s.run("readMsgs()[0].body")], ["a^b", "cd"]);
});

test("fit con un'immagine malformata finisce subito", () => {
  const s = simulate();
  const t0 = Date.now();
  const r = s.run(`g.setFontMW(16);fit("abc\\0\\x10\\x10\\x5Exyz" + "w".repeat(80), 40)`);
  assert.ok(Date.now() - t0 < 2000);
  assert.ok(r.endsWith(".."));
});

test("un errore nel disegno non ferma l'ora", () => {
  const s = simulate();
  s.run("print=function(){};goTo('settings');PAGES.settings.draw=function(){throw new Error('x')}");
  s.go(2 * MIN);
  assert.notEqual(s.run("typeof clockTimer"), "undefined");
});

test("un font incompleto si ignora: resta il carattere di serie", () => {
  const s = simulate({ files: { "mwfont.json": JSON.stringify({ id: "x", name: "X", sizes: [16] }) } });
  assert.equal(s.run("FONT"), null);
  const t = simulate({ files: { "mwfont.json": JSON.stringify({ id: "x", name: "X" }) } });
  assert.equal(t.run("FONT"), null);
});

test("dati del menu sbagliati non si salvano e non rompono la navigazione", () => {
  const s = simulate();
  for (const bad of ['"abc"', "{}", "[null]", "[['nessuna',1]]", "[[1]]"]) {
    s.run(`menuSet(${bad})`);
    s.run("showClock();goPage(1)");
    assert.notEqual(s.run("mode"), "clock", bad);
  }
  s.run("menuSet([['timer',1],['timer',0]]);buildPages()");
  assert.equal(s.run("menuList().filter(e=>e[0]=='timer').length"), 1);
});

test("Trova a tutto schermo: scorrendo non suona, toccando sì", () => {
  const s = simulate();
  s.run("var cerca=0;gbSend=function(e){if(e.t=='findPhone'&&e.n)cerca++};connected=function(){return true};menuSet([['find',1]]);goTo('find')");
  assert.equal(s.run("cerca"), 0);
  s.run("UI.touch(1,{x:88,y:88})");
  assert.equal(s.run("cerca"), 1);
});

test("Trova senza telefono: una schermata vera, che il minuto non copre", () => {
  const s = simulate();
  s.run("connected=function(){return false};openFind()");
  assert.equal(s.run("mode"), "app");
});

test("il tasto dimentica da quale pagina era aperta l'app", () => {
  const s = simulate();
  s.run("menuSet([['timer',1]]);goTo('timer');showClock()");
  assert.equal(s.run("appFrom"), undefined);
});

test("le immagini delle emoji non si accumulano: restano solo quelle dei messaggi", () => {
  const s = simulate();
  for (let i = 0; i < 160; i++) s.files["mwe." + i.toString(16).padStart(8, "0")] = "x";
  gb(s, { t: "notify", id: 1, src: "X", title: "a", body: "ciao \u0001" + "00000005" });
  const left = Object.keys(s.files).filter(f => f.startsWith("mwe."));
  assert.deepEqual(left, ["mwe.00000005"]);
});
