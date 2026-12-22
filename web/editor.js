// Editor dei quadranti. I quadranti restano salvati nel browser anche senza orologio.
const $ = id => document.getElementById(id);
const COLORS = ["#fff", "#f00", "#0f0", "#00f", "#ff0", "#0ff", "#f0f", "#000"];
const COLOR_NAMES = ["Bianco", "Rosso", "Verde", "Blu", "Giallo", "Ciano", "Magenta", "Nero"];
const DATA = { steps: "Passi", kcal: "Calorie", dist: "Distanza", goal: "Percentuale obiettivo", bpm: "Battito", batt: "Batteria",
               temp: "Temperatura", alarm: "Prossima sveglia", notif: "Notifiche da leggere", timer: "Timer", last: "Ultimo allenamento" };
const ICON_NAMES = { "": "Nessuna", steps: "Passi", heart: "Cuore", flame: "Fiamma", pin: "Posizione", bolt: "Fulmine", cloud: "Nuvola", bell: "Campana",
                     goal: "Obiettivo", timer: "Clessidra", stopwatch: "Cronometro", list: "Elenco", card: "Carta", gear: "Ingranaggio", bt: "Bluetooth", moon: "Luna", note: "Musica", phone: "Telefono" };
const RING_DATA = { steps: "Passi", kcal: "Calorie", dist: "Distanza" };

// Campi modificabili: [chiave, etichetta, tipo, ...]
const SIZE = (a, b) => ["s", "Grandezza", "range", a, b];
const ALIGN = ["a", "Allineamento", "select", { "-1": "A sinistra", 0: "Al centro", 1: "A destra" }];
const COL = ["c", "Colore", "color"], TCOL = ["tc", "Colore del testo", "color"];
const KINDS = {
  time: { name: "Ora", make: { fmt: "HH:MM", s: 50 }, fields: [["fmt", "Formato", "select", { "HH:MM": "Ore e minuti", HH: "Solo ore", MM: "Solo minuti", "hh:MM A": "12 ore con AM/PM" }], SIZE(14, 100), ALIGN, COL] },
  date: { name: "Data", make: { fmt: "ddd dd mmm", s: 18 }, fields: [["fmt", "Formato", "select", { "ddd dd mmm": "Lun 21 Dic", "DDD dd/mo": "LUN 21/12", "dd/mo": "21/12", "dd DDD": "21 LUN", DDD: "LUN", dd: "21", mmm: "Dic" }], SIZE(10, 60), ALIGN, COL] },
  stat: { name: "Dato con icona", make: { k: "steps", i: "steps", s: 18, c: "#0ff" }, fields: [["k", "Dato", "select", DATA], ["i", "Icona", "select", ICON_NAMES], ["u", "Unità di misura", "text", 6], SIZE(10, 50), ["c", "Colore dell'icona", "color"], TCOL] },
  circle: { name: "Cerchio", make: { k: "bpm", i: "heart", r: 23, c: "#f00", tc: "#fff" }, fields: [["k", "Dato", "select", DATA], ["i", "Icona", "select", ICON_NAMES], ["l", "Etichetta", "text", 7], ["r", "Raggio", "range", 14, 60], ["c", "Colore del cerchio", "color"], TCOL] },
  tile: { name: "Riquadro", make: { k: "steps", l: "PASSI", w: 58, s: 18, c: "acc", bar: 1 }, corner: 1, fields: [["k", "Dato", "select", DATA], ["l", "Etichetta", "text", 10], ["w", "Larghezza", "range", 40, 120], SIZE(10, 40), COL, ["bar", "Barra verso l'obiettivo", "check"]] },
  rings: { name: "Anelli", make: { r: 34, w: 8, k: ["steps", "kcal", "dist"], c: ["#0ff", "#f0f", "#0f0"] }, fields: [["r", "Raggio", "range", 24, 86], ["w", "Spessore", "range", 3, 16],
    ...[0, 1, 2].flatMap(n => [["k." + n, "Anello " + (n + 1), "select", RING_DATA], ["c." + n, "Colore anello " + (n + 1), "color"]])] },
  text: { name: "Testo", make: { v: "Ciao", s: 18 }, fields: [["v", "Testo", "text", 24], SIZE(10, 60), ALIGN, COL] },
  battery: { name: "Batteria", make: {}, corner: 1, fields: [COL, ["w", "Larghezza", "range", 24, 44, 26], ["p", "Percentuale all'interno", "check", 1]] },
  status: { name: "Stati attivi", make: { n: 3 }, corner: 1, fields: [["n", "Quante icone al massimo", "range", 1, 3, 3], COL] },
  bt: { name: "Bluetooth", make: {}, corner: 1, fields: [COL] },
  dial: { name: "Tacche analogiche", make: { r: 85, c: "acc" }, fields: [["r", "Raggio", "range", 30, 87], COL] },
  hands: { name: "Lancette", make: { r: 70, c: "acc" }, fields: [["r", "Lunghezza", "range", 24, 87], COL] },
  line: { name: "Linea", make: { x: 30, y: 88, x2: 146, y2: 88 }, fields: [["x2", "Fine, orizzontale", "range", 0, 175], ["y2", "Fine, verticale", "range", 0, 175], COL] },
  rect: { name: "Rettangolo", make: { w: 50, h: 24 }, corner: 1, fields: [["w", "Larghezza", "range", 4, 175], ["h", "Altezza", "range", 4, 175], COL] }
};

// --- Stato -----------------------------------------------------
const clone = o => JSON.parse(JSON.stringify(o));
const fileOf = id => "mwface." + id + ".json", idOf = f => f.slice(7, -5);
let store;                                   // { id: { face, sent } }  sent: identico a quello sull'orologio
try { store = JSON.parse(localStorage.getItem("modwatch.faces")); } catch (e) { /* salvataggio illeggibile: si riparte dai predefiniti */ }
if (!store || !Object.keys(store).length) {
  store = {};
  const d = defaultFaces();
  for (const k in d) store[k] = { face: d[k] };
}
let cur = store.blu ? "blu" : Object.keys(store)[0], sel = -1;
const face = () => store[cur].face, item = () => face().items[sel];
const saveLocal = () => localStorage.setItem("modwatch.faces", JSON.stringify(store));
function changed() { store[cur].sent = false; saveLocal(); draw(); }

let msgTimer;
function say(t) { $("msg").textContent = t; clearTimeout(msgTimer); msgTimer = setTimeout(() => $("msg").textContent = "", 5000); }

// --- Disegno ---------------------------------------------------
const NOW = new Date(2026, 11, 21, 10, 9);
function render(f, canvas) { drawFace(f, NOW); g.paint(canvas); }
function draw() {
  render(face(), $("screen"));
  const b = item() && bounds(item());
  if (b) {
    const ctx = $("screen").getContext("2d");
    ctx.strokeStyle = "#8af"; ctx.setLineDash([3, 2]);
    ctx.strokeRect(b.x1 - 1.5, b.y1 - 1.5, b.x2 - b.x1 + 4, b.y2 - b.y1 + 4);
  }
}
// Ingombro reale di un elemento: lo si disegna da solo e si guarda quali punti tocca
function bounds(it) {
  const keep = g;
  g = new Screen(); g.buf.fill(255); FG = face().fg || "#fff"; BG = "#000";
  let r = null;
  try { drawItem(it, NOW); } catch (e) { /* elemento incompleto */ }
  g.buf.forEach((v, i) => {
    if (v == 255) return;
    const x = i % 176, y = i / 176 | 0;
    if (!r) r = { x1: x, y1: y, x2: x, y2: y };
    r.x1 = Math.min(r.x1, x); r.x2 = Math.max(r.x2, x); r.y2 = y;
  });
  g = keep;
  return r;
}

// --- Trascinamento sull'anteprima -------------------------------
function move(it, dx, dy) {
  it.x = Math.max(-20, Math.min(195, it.x + dx)); it.y = Math.max(-20, Math.min(195, it.y + dy));
  if (it.t == "line") { it.x2 += dx; it.y2 += dy; }
}
let drag = null;
const at = e => { const r = $("screen").getBoundingClientRect(); return { x: (e.clientX - r.left) * 176 / r.width, y: (e.clientY - r.top) * 176 / r.height }; };
$("screen").addEventListener("pointerdown", e => {
  const p = at(e);
  // L'elemento più piccolo sotto il dito: così un dato dentro un cerchio resta raggiungibile
  let best = -1, area = 1e9;
  face().items.forEach((it, i) => {
    const b = bounds(it);
    if (!b || p.x < b.x1 - 5 || p.x > b.x2 + 5 || p.y < b.y1 - 5 || p.y > b.y2 + 5) return;
    const a = (b.x2 - b.x1 + 1) * (b.y2 - b.y1 + 1);
    if (a <= area) { area = a; best = i; }
  });
  select(best);
  if (best >= 0) { drag = p; $("screen").setPointerCapture(e.pointerId); if ($("p-edit").hidden) tab("edit"); }
});
$("screen").addEventListener("pointermove", e => {
  if (!drag) return;
  const p = at(e), dx = Math.round(p.x - drag.x), dy = Math.round(p.y - drag.y);
  if (!dx && !dy) return;
  move(item(), dx, dy);
  drag.x += dx; drag.y += dy;
  changed();
});
for (const ev of ["pointerup", "pointercancel"]) $("screen").addEventListener(ev, () => { if (drag) { drag = null; showFields(); } });
$("screen").addEventListener("keydown", e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d || !item()) return;
  e.preventDefault(); move(item(), ...d); changed();
});

// --- Schede ----------------------------------------------------
function tab(n) {
  for (const k of ["faces", "edit", "lang"]) { $("p-" + k).hidden = k != n; $("t-" + k).setAttribute("aria-selected", k == n); }
  $("send").textContent = n == "lang" ? "Usa questa lingua sull'orologio" : "Invia all'orologio";
  if (n == "faces") showFaces();
  if (n == "edit") showEdit();
}
for (const k of ["faces", "edit", "lang"]) $("t-" + k).onclick = () => tab(k);

// --- Quadranti -------------------------------------------------
function showFaces() {
  $("faces").replaceChildren(...Object.keys(store).map(id => {
    const li = document.createElement("li"), b = document.createElement("button"), c = document.createElement("canvas");
    c.width = c.height = 176; render(store[id].face, c);
    const n = document.createElement("b"), s = document.createElement("small");
    n.textContent = store[id].face.name || id;
    s.textContent = store[id].sent ? "Sull'orologio" : "";
    b.setAttribute("aria-pressed", id == cur);
    b.append(c, n, s); li.append(b);
    b.onclick = () => { cur = id; sel = -1; showFaces(); draw(); };
    return li;
  }));
}
function newId(name) {
  const base = name.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "quadrante";
  let id = base;
  for (let n = 2; store[id]; n++) id = base + n;
  return id;
}
function addFace(f) { const id = newId(f.name || ""); store[id] = { face: f }; cur = id; sel = -1; saveLocal(); showFaces(); draw(); }
$("copy").onclick = () => { const f = clone(face()); f.name = ((f.name || "Quadrante").slice(0, 14) + " 2"); addFace(f); say("Copia creata. Aprila in Modifica."); };
$("del").onclick = async () => {
  if (Object.keys(store).length < 2) return say("Serve almeno un quadrante.");
  const id = cur, name = face().name;
  if ($("del").dataset.sure != id) { $("del").dataset.sure = id; $("del").textContent = "Elimina " + name + "?"; setTimeout(() => { $("del").dataset.sure = ""; $("del").textContent = "Elimina"; }, 4000); return; }
  await busy($("del"), async () => {
    if (link.connected) await link.deleteFace(fileOf(id));
    delete store[id]; cur = Object.keys(store)[0]; sel = -1;
    saveLocal(); showFaces(); draw();
    say(name + (link.connected ? " eliminato anche dall'orologio." : " eliminato da qui."));
  });
};
$("export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(face(), null, 1)], { type: "application/json" }));
  a.download = cur + ".json"; a.click(); URL.revokeObjectURL(a.href);
};
$("import").onclick = () => $("file").click();
$("file").onchange = async () => {
  const f = $("file").files[0]; $("file").value = "";
  try {
    const o = JSON.parse(await f.text());
    if (!Array.isArray(o.items) || !o.items.every(i => KINDS[i.t])) throw 0;
    addFace(o);
  } catch (e) { say("Questo file non è un quadrante di ModWatch."); }
};

// --- Modifica --------------------------------------------------
$("add").append(new Option("Aggiungi un elemento", ""), ...Object.entries(KINDS).map(([k, v]) => new Option(v.name, k)));
$("add").onchange = () => {
  const t = $("add").value; $("add").value = "";
  if (!t) return;
  face().items.push(Object.assign({ t, x: KINDS[t].corner ? 60 : 88, y: KINDS[t].corner ? 70 : 88 }, clone(KINDS[t].make)));
  select(face().items.length - 1); changed();
};
$("name").oninput = () => { face().name = $("name").value; changed(); };
function label(it) { const k = typeof it.k == "string" && DATA[it.k]; return k || (it.t == "text" ? it.v : KINDS[it.t] ? KINDS[it.t].name : it.t); }
function showEdit() {
  $("name").value = face().name || "";
  $("items").replaceChildren(...face().items.map((it, i) => {
    const b = document.createElement("button");
    b.textContent = label(it); b.setAttribute("aria-pressed", i == sel);
    b.onclick = () => select(i == sel ? -1 : i);
    return b;
  }));
  showFields();
}
function select(i) { sel = i; if (!$("p-edit").hidden) showEdit(); draw(); }

function field(name, control, group) {
  const l = document.createElement(group ? "div" : "label"), s = document.createElement("span");
  l.className = "field"; s.textContent = name;
  if (group) { l.setAttribute("role", "group"); l.setAttribute("aria-label", name); }
  l.append(s, control); return l;
}
function showFields() {
  const it = item();
  $("itemActions").hidden = !it;
  if (!it) return $("fields").replaceChildren();
  const out = [], nudge = document.createElement("div");
  nudge.className = "nudge";
  for (const [t, n, dx, dy] of [["←", "Sinistra", -1, 0], ["→", "Destra", 1, 0], ["↑", "Su", 0, -1], ["↓", "Giù", 0, 1]]) {
    const b = document.createElement("button");
    b.textContent = t; b.setAttribute("aria-label", n);
    b.onclick = () => { move(it, dx, dy); changed(); };
    nudge.append(b);
  }
  out.push(field("Posizione (o trascina sull'anteprima)", nudge, true));
  for (const [key, name, type, a, b, def] of KINDS[it.t] ? KINDS[it.t].fields : []) {
    const [k, n] = key.split("."), get = () => n === undefined ? it[k] : it[k][n];
    const set = v => { if (n !== undefined) it[k][n] = v; else if (v === "" || v === undefined) delete it[k]; else it[k] = v; changed(); };
    let c;
    if (type == "select") {
      c = document.createElement("select");
      for (const o in a) c.append(new Option(a[o], o));
      // l'ordine numerico delle chiavi non conta: si sceglie per valore
      if (!(String(get() === undefined ? (k == "a" ? 0 : "") : get()) in a)) c.append(new Option(get(), get()));
      c.value = get() === undefined ? (k == "a" ? "0" : "") : get();
      c.onchange = () => { set(k == "a" ? +c.value : c.value); if (k == "k") showEdit(); };
    } else if (type == "range") {
      c = document.createElement("input"); c.type = "range"; c.min = a; c.max = b; c.value = get() === undefined ? def || a : get();
      c.oninput = () => set(+c.value);
    } else if (type == "text") {
      c = document.createElement("input"); c.type = "text"; c.maxLength = a; c.value = get() || "";
      c.oninput = () => set(c.value);
    } else if (type == "check") {
      c = document.createElement("select"); c.append(new Option("Sì", "1"), new Option("No", "")); c.value = (get() === undefined ? a : get()) ? "1" : "";
      c.onchange = () => set(c.value ? 1 : a ? 0 : undefined);   // a: 1 se di serie è acceso
    } else {
      c = document.createElement("div"); c.className = "chips";
      const now = get() === undefined || get() == "fg" ? (k == "tc" && it.t == "circle" ? "#fff" : face().fg || "#fff") : get();
      for (const v of [...COLORS, "acc"]) {
        const b = document.createElement("button");
        b.style.background = v == "acc" ? previewAccent : v;
        if (v == "acc") b.textContent = "Tema";
        b.setAttribute("aria-label", v == "acc" ? "Colore scelto sull'orologio" : COLOR_NAMES[COLORS.indexOf(v)]);
        b.setAttribute("aria-pressed", v == now);
        b.onclick = () => { set(v); showFields(); };
        c.append(b);
      }
    }
    out.push(field(name, c, type == "color"));
  }
  $("fields").replaceChildren(...out);
}
$("rm").onclick = () => { face().items.splice(sel, 1); select(-1); changed(); };
$("front").onclick = () => { const it = face().items.splice(sel, 1)[0]; face().items.push(it); select(face().items.length - 1); changed(); };

// --- Lingua ----------------------------------------------------
let lang = "it";
$("langs").replaceChildren(...LANGS.map(([id, name]) => {
  const l = document.createElement("label"), r = document.createElement("input");
  r.type = "radio"; r.name = "lang"; r.value = id; r.checked = id == lang; r.onchange = () => lang = id;
  l.append(r, name); return l;
}));

// --- Orologio --------------------------------------------------
const link = new WatchLink(() => {
  $("link").textContent = link.connected ? "Collegato" : "Collega l'orologio";
  $("link").classList.toggle("on", link.connected);
});
async function busy(btn, fn) {
  btn.disabled = true;
  try { await fn(); }
  catch (e) {
    if (e.name == "NotFoundError") say("Nessun orologio scelto. Se non compare, scollegalo dalle altre app.");
    else say(e.message || String(e));
  }
  finally { btn.disabled = false; }
}
async function connect() {
  if (!navigator.bluetooth && !window.ModWatchApp) throw new Error("Questo browser non può usare il Bluetooth. Apri la pagina con Chrome su Android o su PC.");
  await link.connect();
  say("Collegato. Leggo i quadranti dell'orologio...");
  const ac = await link.eval("global.cfg&&global.ACC?ACC[cfg.accent][1]:null");
  if (ac) previewAccent = ac;
  const id = await link.eval("(require('Storage').readJSON('mwlang.json',1)||{}).id||'it'");
  const radio = document.querySelector(`input[name=lang][value="${CSS.escape(id)}"]`);
  if (radio) { radio.checked = true; lang = id; }
  mergeWatchFaces(await link.readFaces());
  saveLocal(); showFaces(); draw();
  say("Orologio collegato.");
}
// Le modifiche fatte qui e non ancora inviate non vengono sovrascritte
function mergeWatchFaces(files) {
  for (const id in store) if (!files[fileOf(id)]) store[id].sent = false;
  for (const f in files) {
    const id = idOf(f), mine = store[id], same = mine && JSON.stringify(mine.face) == JSON.stringify(files[f]);
    if (!files[f] || !Array.isArray(files[f].items)) continue;
    if (!mine || mine.sent || same) store[id] = { face: files[f], sent: true };
  }
}
$("link").onclick = () => link.connected ? link.disconnect() : busy($("link"), connect);
$("send").onclick = () => busy($("send"), async () => {
  if (!link.connected) await connect();
  if (!$("p-lang").hidden) {
    say("Invio la lingua...");
    const live = await link.setLanguage(languagePack(lang));
    return say(live ? "Lingua cambiata." : "Lingua salvata. Apri ModWatch sull'orologio per vederla.");
  }
  say("Invio " + face().name + "...");
  const live = await link.sendFace(fileOf(cur), face());
  store[cur].sent = true; saveLocal(); showFaces();
  say(live ? face().name + " è sull'orologio." : face().name + " salvato. Apri ModWatch sull'orologio per vederlo.");
});

// --- Avvio -----------------------------------------------------
(function logo() {
  g.setBgColor("#000").clear().setColor("#fff").setFont("Vector", 26).setFontAlign(-1, -1).drawString("ModWatch", 0, 0);
  const c = $("logo"), ctx = c.getContext("2d");
  c.width = g.stringWidth("ModWatch");
  ctx.fillStyle = "#14231f";
  for (let y = 0; y < 26; y++) for (let x = 0; x < c.width; x++) if (g.buf[y * 176 + x]) ctx.fillRect(x, y, 1, 1);
})();
tab("faces");
draw();
// Dentro l'app Android il collegamento c'è già: si leggono subito quadranti e lingua dell'orologio
if (typeof window != "undefined" && window.ModWatchApp) busy($("link"), connect);
