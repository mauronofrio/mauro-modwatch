// Consumi: luce, risparmio energetico, velocità del Bluetooth e ridisegno parziale del quadrante
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { simulate } from "./sim.mjs";
import { withWatch } from "./fw.mjs";
const at = (h, m = 0) => new Date(2026, 11, 21, h, m), SEC = 1000, MIN = 60 * SEC;
const gb = (s, o) => s.run(`GB(${JSON.stringify(o)})`);

test("luminosità: una sola, uguale a tutte le ore, e quella vecchia di giorno si dimentica", () => {
  const s = simulate({ now: at(7, 58), files: { "setting.json": '{"brightness":0.6}', "modwatch.json": '{"dayLight":0.1,"v":2}' } });
  assert.equal(s.w.bright, 0.6); s.go(5 * MIN); assert.equal(s.w.bright, 0.6); s.go(12 * 60 * MIN); assert.equal(s.w.bright, 0.6);
  s.run("save()"); assert.ok(!/dayLight/.test(s.files["modwatch.json"]));
});
test("luminosità: lo schermo mostra il valore mentre lo si sceglie, dal 5 al 100%", () => {
  const s = simulate({ files: { "setting.json": '{"brightness":0.1}' } });
  const minus = n => { for (let i = 0; i < n; i++) s.w.ui.touch(1, { x: 20, y: 90 }); }, plus = () => s.w.ui.touch(1, { x: 156, y: 90 });
  s.run("showScreenMenu();showNumEdit('Luminosità',L.m['Luminosità'])"); assert.equal(s.w.bright, 0.1);
  plus(); assert.equal(s.w.bright, 0.15); minus(9); assert.equal(s.w.bright, 0.05);
  s.w.ui.btn(); assert.equal(s.w.bright, 0.1, "uscendo col tasto resta quella di prima");
  s.run("showScreenMenu();showNumEdit('Luminosità',L.m['Luminosità'])"); plus(); s.w.ui.touch(1, { x: 88, y: 155 });
  assert.equal(s.w.bright, 0.15); assert.equal(JSON.parse(s.files["setting.json"]).brightness, 0.15);
});
test("risparmio energetico: luce breve e dimezzata solo quando è acceso", () => {
  const s = simulate({ files: { "setting.json": '{"brightness":0.8,"timeout":20}' } });
  assert.equal(s.w.bright, 0.8); assert.equal(s.w.timeout, undefined);
  s.run("cfg.eco=true;applyEco()"); assert.deepEqual([s.w.bright, s.w.timeout], [0.4, 5]);
  s.run("cfg.ecoDim=cfg.ecoLight=false;applyEco()"); assert.deepEqual([s.w.bright, s.w.timeout], [0.8, 20]);
  s.run("cfg.ecoDim=cfg.ecoLight=true;save()");
  const r = simulate({ files: s.kill() }); assert.deepEqual([r.w.bright, r.w.timeout], [0.4, 5], "anche dopo un riavvio");
  r.run("cfg.eco=false;applyEco()"); assert.deepEqual([r.w.bright, r.w.timeout], [0.8, 20]);
});
test("risparmio energetico: la torcia resta al massimo", () => {
  const s = simulate(); s.run("cfg.eco=true;applyEco();showTorch()"); assert.equal(s.w.bright, 1);
  s.run("showClock()"); assert.equal(s.w.bright, 0.5);
});
test("risparmio energetico: le notifiche non accendono la luce, le chiamate sì", () => {
  const s = simulate(); s.run("cfg.eco=true"); gb(s, { t: "notify", id: 1, title: "a", body: "b" });
  assert.deepEqual([s.w.light, s.run("mode"), s.w.buzz], [false, "msg", 1]);
  gb(s, { t: "call", cmd: "incoming", name: "A" }); assert.equal(s.w.light, true);
  const n = simulate(); gb(n, { t: "notify", id: 1, title: "a", body: "b" }); assert.equal(n.w.light, true);
});
test("risparmio energetico: solo satelliti GPS negli allenamenti", () => {
  const s = simulate(); s.run("startSport(0)"); s.go(3 * SEC); assert.equal(s.w.gpsCmd, undefined);
  const e = simulate(); e.run("cfg.eco=true;startSport(0)"); e.go(3 * SEC); assert.equal(e.w.gpsCmd, "$PCAS04,1*18");
  // Il ricevitore se lo ricorda: senza risparmio va rimesso com'era, una volta sola
  e.run("cfg.eco=false;sportPower(0);sportPower(1)"); e.go(3 * SEC); assert.equal(e.w.gpsCmd, "$PCAS04,3*1A");
  e.w.gpsCmd = 0; e.run("sportPower(0);sportPower(1)"); e.go(3 * SEC); assert.equal(e.w.gpsCmd, 0);
});
test("Bluetooth: lento da solo dopo il collegamento, veloce solo per i trasferimenti", () => {
  const s = simulate(); s.go(20 * SEC); assert.equal(s.w.ble, 200, "già collegato all'avvio");
  gb(s, { t: "notify", id: 1, title: "a", body: "b" }); s.go(MIN); assert.equal(s.w.ble, 200);
  s.run("mwFast()"); assert.equal(s.w.ble, "auto"); s.go(100 * SEC); s.run("mwFast()"); s.go(100 * SEC); assert.equal(s.w.ble, "auto", "si prolunga");
  s.go(30 * SEC); assert.equal(s.w.ble, 200, "e scade da sola");
  s.w.online = false; s.fire("disconnect"); s.connect("aa:00:00:00:00:01 public"); assert.equal(s.w.ble, "auto"); s.go(16 * SEC); assert.equal(s.w.ble, 200);
  s.run("cfg.eco=true;applyEco()"); assert.equal(s.w.ble, 500);
  s.kill(); assert.equal(s.w.ble, "auto", "uscendo decide il firmware");
});
test("Bluetooth: se il firmware è occupato si riprova, senza telefono non si fa nulla", () => {
  const s = simulate(); s.w.bleBusy = true; s.go(20 * SEC); assert.equal(s.w.ble, undefined); s.w.bleBusy = false; s.go(20 * SEC); assert.equal(s.w.ble, 200);
  s.w.bleBusy = true; s.run("mwFast()"); s.go(20 * SEC); assert.equal(s.w.ble, 200); s.w.bleBusy = false; s.go(6 * SEC); assert.equal(s.w.ble, "auto", "anche la velocità alta si riprova");
  s.go(2 * MIN); assert.equal(s.w.ble, 200);
  const o = simulate(); o.w.online = false; o.fire("disconnect"); o.go(MIN); o.run("applyEco()"); assert.equal(o.w.ble, undefined);
});
test("stato: ogni 20 minuti, o prima se la batteria è cambiata", () => {
  const s = simulate({ now: at(12) }), n = () => s.w.sent.filter(o => o.t == "status").length;
  const next = () => { s.w.now += 10 * MIN; s.fire("health", { steps: 50 }); };
  s.fire("health", { steps: 50 }); const a = n(); next(); next(); next(); next(); assert.equal(n() - a, 2);
  const b = n(); s.w.batt = 79; next(); assert.equal(n() - b, 1);
});

// Cosa può cambiare sul quadrante da un minuto all'altro
const CHANGES = [
  "w.min=1", "w.min=9", "w.min=10", "s.steps=6251", "s.steps=9999;w.min=11", "s.steps=12000;w.min=12", "lastBpm=61", "lastBpm=128", "s.batt=9", "s.batt=100", "s.chg=1", "s.chg=0;s.batt=55",
  "timerEnd=1e15", "timerEnd=0;cfg.dnd=true", "cfg.dnd=false", "w.min=60", "w.min=479", "w.min=720", "w.min=1441", "s.steps=0;lastBpm=0;w.min=1500"
];
const FACES = "(function(){var a=defaultFaces();return Object.keys(a).map(function(k){return a[k]})})()";
// Quadrante con tutti i tipi di elemento, sovrapposti
const MIX = `{name:"m",items:[{t:"dial",x:88,y:88,r:85},{t:"time",x:88,y:60,s:40},{t:"time",fmt:"hh:MM A",x:4,y:90,a:-1,s:18,f:"lcd"},{t:"tile",k:"steps",l:"PASSI",x:0,y:104,w:58,bar:1},
  {t:"circle",k:"bpm",i:"heart",x:140,y:140,r:23,c:"#f00"},{t:"stat",k:"kcal",i:"flame",u:"kcal",x:60,y:120,s:22,c:"#ff0"},{t:"text",k:"dist",x:170,y:30,a:1,s:20},{t:"text",v:"ciao",x:88,y:30},
  {t:"line",x:0,y:60,x2:175,y2:62},{t:"rect",x:150,y:10,w:-40,h:30},{t:"battery",x:150,y:6},{t:"bt",x:20,y:20},{t:"status",x:60,y:40},{t:"date",fmt:"ddd dd mmm",x:172,y:160,a:1,s:18,b:1}]}`;

test("quadrante: aggiornato a pezzi è identico a ridisegnato da capo", () => {
  for (const h12 of [false, true]) {
    const s = simulate({ now: at(12) }), n = s.run(FACES + ".length") + 1, t0 = s.w.now;
    s.run(`cfg.h12=${h12};var FF=${FACES}.concat([${MIX}]),full=0,df0=drawFace;drawFace=function(f,d){full++;df0(f,d)}`);
    for (let i = 0; i < n; i++) {
      s.w.now = t0; s.w.steps = 6240; s.w.batt = 80; s.w.charging = false; s.run(`face=FF[${i}];lastBpm=0;drawClock()`);
      for (const c of CHANGES) {
        const st = {}, w = {}; new Function("s", "w", c.split(";").filter(x => /^[sw]\./.test(x)).join(";"))(st, w);
        if (w.min) s.w.now = t0 + w.min * MIN;
        if ("steps" in st) s.w.steps = st.steps; if ("batt" in st) s.w.batt = st.batt; if ("chg" in st) s.w.charging = !!st.chg;
        s.run(c.split(";").filter(x => !/^[sw]\./.test(x)).join(";") || "0");
        s.run("updateClock()"); const p = s.pixels(); s.run("drawClock()");
        assert.ok(p == s.pixels(), `quadrante ${i}, ${c}`);
      }
    }
  }
});
test("quadrante: ogni minuto si disegna solo ciò che cambia, le notifiche ridisegnano tutto", () => {
  const s = simulate({ now: at(12) });
  s.run("var full=0,items=0,df0=drawFace,di0=drawItem;drawFace=function(f,d){full++;df0(f,d)};drawItem=function(i,d){items++;di0(i,d)};face=defaultFaces().digitale;showClock()");
  s.run("full=items=0"); s.go(5 * MIN); assert.equal(s.run("full"), 0); assert.ok(s.run("items") <= 20, "elementi: " + s.run("items"));
  s.run("full=0;cfg.dnd=true"); gb(s, { t: "notify", id: 1, title: "a", body: "b" }); assert.equal(s.run("full"), 1);
});
test("firmware vero: quadrante aggiornato a pezzi identico, con ogni carattere", { timeout: 240000 }, t => withWatch(t, async e => {
  await e.eval(`(function(){global.FF=${FACES}.concat([${MIX}]);global.VS={m:0,st:6240,b:80};
    var D=Date;stepsToday=function(){return VS.st};E.getBattery=function(){return VS.b};
    itemNow=function(){return new D(2026,11,21,12,VS.m)};
    drawClock=eval("("+drawClock.toString().replace("new Date","itemNow()").replace("()()","()")+")");updateClock=eval("("+updateClock.toString().replace("new Date","itemNow()").replace("()()","()")+")");
    global.CMP=function(i){var bad=[];face=FF[i];VS={m:0,st:6240,b:80};lastBpm=0;mode="clock";drawClock();
      [[1],[2,6251,61],[9,9999,128],[10,12000,99],[59,12001,99,9],[60,12001,0,100],[721,0,0,55]].forEach(function(c){
        VS.m=c[0];if(c[1]!==undefined)VS.st=c[1];if(c[2]!==undefined)lastBpm=c[2];if(c[3])VS.b=c[3];
        updateClock();var a=E.CRC32(g.asImage("string"));drawClock();if(a!=E.CRC32(g.asImage("string")))bad.push(c[0])});return bad};return 1})()`);
  assert.equal(await e.eval("(face=FF[4],VS.m=7,mode='clock',drawClock(),onScreen.t[5])"), "07", "l'ora di prova");
  const n = await e.eval("FF.length");
  const packs = readdirSync(new URL("../assets/fonts", import.meta.url)).filter(f => f.endsWith(".bin")).map(f => new URL("../assets/fonts/" + f, import.meta.url));
  if (process.env.MWFONT) packs.push(process.env.MWFONT);             // un pacchetto in più, solo per provarlo qui
  for (const pack of [null, ...packs]) {
    if (pack) {
      const b = readFileSync(pack), sizes = [];
      for (let o = 0; o < b.length;) {
        const l = b[o], name = b.toString("latin1", o + 1, o + 1 + l), size = b.readUInt32LE(o + 1 + l), data = b.subarray(o + 5 + l, o + 5 + l + size);
        o += 5 + l + size;
        const m = name.match(/^mwfont\.(\d+)$/); if (m) sizes.push(+m[1]);
        for (let i = 0; i < data.length; i += 600) await e.eval(`require("Storage").write("${name}",atob("${data.subarray(i, i + 600).toString("base64")}"),${i},${data.length})`);
      }
      await e.eval(`(FONT={sizes:${JSON.stringify(sizes.sort((x, y) => x - y))}},FONTC={},1)`);
    }
    for (let i = 0; i < n; i++) assert.deepEqual(await e.eval(`CMP(${i})`), [], `quadrante ${i}, carattere ${pack || "di serie"}`);
  }
  // Quanti elementi si ridisegnano quando passa un minuto (su quelli di serie, analogico escluso: le lancette sono lo schermo)
  for (const [i, max] of [[0, 3], [2, 3], [3, 3], [4, 3], [5, 3]])
    assert.ok(await e.eval(`(function(){var n=0,d=drawItem;face=FF[${i}];VS.m=70;drawClock();drawItem=function(a,b){n++;d(a,b)};VS.m=71;updateClock();drawItem=d;return n})()`) <= max, "elementi ridisegnati, quadrante " + i);
}));
