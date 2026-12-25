// ---------------------------------------------------------------
//  IMPOSTAZIONI (menu e sottomenu)
//  Impostazioni > Quadrante | Aspetto | Schermo | Risparmio energetico | Moduli | Notifiche
//                 | Vibrazione | Ora e lingua | Sistema
// ---------------------------------------------------------------
var LEVELS = ["No", "Normale", "Forte"];
function yesNo(v) { return v ? "Sì" : "No"; }
function drawSettings() {
  pageTitle("gear", FG, "Impostazioni");
  drawGear(88, 86, 40, accent());
  g.setColor(FG).setFontAlign(0, 0);
  say(T("Tocca per aprire"), 88, 148, 16);
}
PAGES.settings = { draw: drawSettings, tap: function () { showMainMenu(); } };
function goSettings() { goTo("settings"); }

// Voce sì/no o a scelta legata a un campo di cfg
function opt(k, choices, then) {
  return { value: cfg[k], format: yesNo, choices: choices,
           onchange: function (v) { cfg[k] = v; save(); if (then) then(v); } };
}
// Impostazioni di sistema del Bangle (setting.json)
function sysGet(k, d) { var v = (require("Storage").readJSON("setting.json", 1) || {})[k]; return v === undefined ? d : v; }
function sysSet(k, v) {
  var s = require("Storage").readJSON("setting.json", 1) || {};
  s[k] = v;
  require("Storage").writeJSON("setting.json", s);
  if (k == "brightness") lightSys = undefined;
}

function showMainMenu() {
  showList({
    "": { title: "Impostazioni", icon: "gear", back: goSettings },
    "Quadrante": { sub: showFaceMenu },
    "Aspetto": { sub: showLookMenu },
    "Schermo": { sub: showScreenMenu },
    "Risparmio energetico": { sub: showEcoMenu },
    "Moduli": { sub: showModMenu },
    "Notifiche": { sub: showNotifMenu },
    "Vibrazione": { sub: showBuzzMenu },
    "Ora e lingua": { sub: showTimeMenu },
    "Sistema": { sub: showSystemMenu },
    "Info": { sub: showInfo }
  });
}

// Sull'orologio il quadrante si sceglie soltanto: si modifica dal telefono.
// Anteprima a schermo intero: swipe sinistra/destra cambia, tocco sceglie, tasto torna indietro.
// Il nome resta in basso per 2 s a ogni cambio, poi il quadrante si vede intero.
function showFaceMenu() {
  var fs = faceFiles(), i = Math.max(0, fs.indexOf(cfg.faceFile)), f, band;
  function draw(lbl) {
    if (band) clearTimeout(band);
    band = undefined;
    drawFace(f, new Date());
    if (!lbl) return;
    var cur = fs[i] == cfg.faceFile;
    var c = accent();
    g.setColor(c).fillRect(0, 140, 175, 175);
    g.setColor(c == "#00f" || c == "#f00" ? "#fff" : "#000").setFontAlign(0, 0);
    say((fs.length > 1 ? "< " : "") + f.name + (fs.length > 1 ? " >" : ""), 88, 152, 18, 170);
    var tip = cur ? T("In uso") : T("Tocca per scegliere");
    say(fs.length > 1 ? (i + 1) + "/" + fs.length + "  " + tip : tip, 88, 168, 12, 170);
    band = setTimeout(function () { band = undefined; if (mode == "faces") draw(); }, 2000);
  }
  function show(d) {
    i = (i + d + fs.length) % fs.length;
    f = require("Storage").readJSON(fs[i], 1);
    if (!f || !Array.isArray(f.items)) f = { name: fs[i].slice(7, -5), items: [] };
    f.name = f.name || fs[i].slice(7, -5);
    draw(1);
  }
  screen("faces", {
    awake: 30,
    btn: showMainMenu,
    close: function () { if (band) clearTimeout(band); band = undefined; },
    swipe: function (lr) { if (lr) { keepAwake(30); haptic("tick"); show(lr < 0 ? 1 : -1); } },
    touch: function (n, e) {
      if (!e) return;
      if (fs[i] == cfg.faceFile) return showClock();
      mwFaceChanged(fs[i]);
    }
  });
  show(0);
}

function showLookMenu() {
  showList({
    "": { title: "Aspetto", back: showMainMenu },
    "Colore": opt("accent", ACC.map(function (a) { return a[0]; })),
    "Tema": {
      value: cfg.dark ? 0 : 1, choices: ["Scuro", "Chiaro"],
      onchange: function (v) { cfg.dark = !v; save(); applyTheme(); }
    }
  });
}

// Dal 5 al 100%: lo schermo mostra subito il valore che si sta scegliendo
function lightOpt() {
  return { value: Math.max(5, Math.round(sysGet("brightness", 1) * 20) * 5), min: 5, max: 100, step: 5, live: tryLight,
           format: function (v) { return v + "%"; },
           onchange: function (v) { sysSet("brightness", v / 100); applyLight(); } };
}
function showScreenMenu() {
  var to = [5, 10, 20, 30, 60], o = sysGet("options", {});
  function near(a, v) { var i = 0; while (i < a.length - 1 && a[i] < v) i++; return i; }
  showList({
    "": { title: "Schermo", back: showMainMenu },
    "Luminosità": lightOpt(),
    "Luce accesa": {
      value: near(to, sysGet("timeout", 10)), choices: ["5 s", "10 s", "20 s", "30 s", "60 s"],
      onchange: function (v) { sysSet("timeout", to[v]); applyTimeout(); }
    },
    "Accendi al polso": {
      value: !!o.wakeOnTwist, format: yesNo,
      onchange: function (v) { o.wakeOnTwist = v; sysSet("options", o); Bangle.setOptions({ wakeOnTwist: v }); }
    }
  });
}
// Un interruttore per tutto e, sotto, che cosa comprende
function showEcoMenu() {
  showList({
    "": { title: "Risparmio energetico", back: showMainMenu },
    "Attivo": opt("eco", undefined, applyEco),
    "Luce per 5 secondi": opt("ecoLight", undefined, applyEco),
    "Luce dimezzata": opt("ecoDim", undefined, applyEco),
    "Notifiche senza luce": opt("ecoNotif"),
    "Solo satelliti GPS": opt("ecoGps"),
    "Bluetooth più lento": opt("ecoBt", undefined, applyEco)
  });
}

function showModMenu() {
  showList({
    "": { title: "Moduli", back: showMainMenu },
    "Passi": { sub: showStepsMenu },
    "Cardio": { sub: showHeartMenu },
    "Sonno": opt("sleep"),
    "Promemoria": { sub: showRemindMenu },
    "Allenamento GPS": opt("sport"),
    "Meteo": opt("meteo"),
    "Timer sul quadrante": opt("timer"),
    "Dati al telefono": opt("sync", undefined, function (v) { if (!v) PHONE.act({}); })
  });
}
function showRemindMenu() {
  showList({
    "": { title: "Promemoria", back: showModMenu },
    "Obiettivo passi": opt("goalNote"),
    "Un'ora da fermo": opt("move")
  });
}
function showStepsMenu() {
  showList({
    "": { title: "Passi", back: showModMenu },
    "Attivo": opt("passi"),
    "Obiettivo": { value: cfg.goal, min: 1000, max: 30000, step: 500, format: fmtNum,
                   onchange: function (v) { cfg.goal = v; save(); } },
    "Lunghezza passo": { value: Math.round(cfg.stride * 100), min: 40, max: 120, step: 1,
                         format: function (v) { return v + " cm"; },
                         onchange: function (v) { cfg.stride = v / 100; save(); } }
  });
}
function showHeartMenu() {
  var every = [5, 10, 20, 30, 60];
  showList({
    "": { title: "Cardio", back: showModMenu },
    "Attivo": opt("cardio", undefined, applyCardio),
    "Misura ogni": {
      value: Math.max(0, every.indexOf(cfg.hrEvery)), choices: every.map(function (v) { return v + " min"; }),
      onchange: function (v) { cfg.hrEvery = every[v]; save(); applyCardio(); }
    }
  });
}

function showNotifMenu() {
  var keep = [5, 10, 20, 30];
  showList({
    "": { title: "Notifiche", back: showMainMenu },
    "Non disturbare": { sub: showDndMenu },
    "Vibra all'arrivo": opt("notifBuzz"),
    "Accendi lo schermo": opt("notifLight"),
    "Lette sul telefono": { sub: function () {
      showChoice("Lette sul telefono", {
        value: cfg.notifSync, choices: ["Ignora", "Segna come lette", "Rimuovi"],
        onchange: function (v) { cfg.notifSync = v; save(); }
      });
    } },
    "Da conservare": {
      value: Math.max(0, keep.indexOf(cfg.notifMax)), choices: keep.map(String),
      onchange: function (v) { cfg.notifMax = keep[v]; save(); writeMsgs(readMsgs()); }
    },
    "Cancella tutte": function () { clearMsgs(showNotifMenu); }
  });
}

function showDndMenu() {
  function hour(k) {
    return { value: cfg[k], min: 0, max: 23, wrap: true, format: function (v) { return clk(new Date(2000, 0, 1, v, 0)); },
             onchange: function (v) { cfg[k] = v; save(); } };
  }
  showList({
    "": { title: "Non disturbare", back: showNotifMenu },
    "Sempre": opt("dnd"),
    "A orari": opt("dndAuto"),
    "Dalle": hour("dndA"),
    "Alle": hour("dndB")
  });
}

function showBuzzMenu() {
  showList({
    "": { title: "Vibrazione", back: showMainMenu },
    "Tasto": opt("btnBuzz", LEVELS, btnFeedback),
    "Azioni": opt("actBuzz", LEVELS, function () { haptic("start"); })
  });
}

function showTimeMenu() {
  showList({
    "": { title: "Ora e lingua", back: showMainMenu },
    "Formato": {
      value: cfg.h12 ? 1 : 0, choices: ["24 ore", "12 ore"],
      onchange: function (v) { cfg.h12 = !!v; save(); sysSet("12hour", !!v); }
    },
    "Fuso orario": {
      value: cfg.tz == "it" ? 0 : 1, choices: ["Italia", "Dal telefono"],
      onchange: function (v) { cfg.tz = v ? "phone" : "it"; save(); mwReload(); }
    },
    "Lingua": function () {
      E.showAlert((LANG.name || "Italiano") + "\n\n" + T("Si cambia dal telefono"), T("Lingua")).then(showTimeMenu);
    }
  });
}

function showSystemMenu() {
  showList({
    "": { title: "Sistema", back: showMainMenu },
    "Energia": function () { showEnergy(showSystemMenu); },
    "Avvio automatico": {
      value: sysGet("clock") == APPFILE, format: yesNo,
      onchange: function (v) {
        if (v) { cfg.prevClock = sysGet("clock"); save(); }
        // Se non c'era un orologio prima, quello di serie del firmware
        sysSet("clock", v ? APPFILE : cfg.prevClock && cfg.prevClock != APPFILE ? cfg.prevClock : require("Storage").list(/\.clock\.js$|clock\.app\.js$/).filter(function (f) { return f != APPFILE; })[0]);
        sysSet("clockHasWidgets", !v);
      }
    },
    "Telefono": { sub: showPhoneMenu },
    "Cambia telefono": { sub: function () { showNewPhone(showSystemMenu); } },
    "App del Bangle": function () { Bangle.showLauncher(); },
    "Riavvia": function () { load(); }
  });
}

// Info: nome e versione in grande, sotto lo stato dell'orologio. Swipe a destra: Impostazioni
function showInfo() {
  openApp(function () {
    var S = require("Storage"), own = (S.readJSON(TRFILE, 1) || {}).own;
    appHead("gear", "Info");
    g.setColor(accent()).setFontAlign(0, 0);
    say(NAME, 88, LY0 + 14, 22);
    g.setColor(FG);
    say(T("Versione") + " " + VERSION, 88, LY0 + 36, 16);
    [["Firmware", process.version],
     [T("Memoria"), Math.round(process.memory(false).free * 14 / 1024) + " KB"],
     [T("Spazio"), Math.round(S.getStats().freeBytes / 1024) + " KB"],
     [T("Batteria"), E.getBattery() + "%"],
     [T("Telefono"), own ? T("Abbinato") : T("Nessuno")]
    ].forEach(function (r, i) {
      var y = LY0 + 60 + i * 18;
      g.setFontMW(14).setFontAlign(-1, 0).setColor(FG).drawString(fit(r[0], 80), 12, y);
      g.setFontAlign(1, 0).setColor(accent()).drawString(fit(r[1], 80), 164, y);
    });
  }, function () {}, 0, showMainMenu);
}

function showEnergy(then) {
  var on = [];
  if (cfg.cardio) on.push(T("cardio ogni") + " " + cfg.hrEvery + "'");
  if (timerEnd) on.push(T("timer attivo"));
  if (sw.run) on.push(T("cronometro attivo"));
  if (sport) on.push("GPS");
  E.showAlert(
    T("Batteria") + " " + E.getBattery() + "%" + (Bangle.isCharging() ? " (" + T("in carica") + ")" : "") + "\n\n" +
    T("In uso:") + "\n" + (on.length ? on.join("\n") : T("niente")),
    T("Energia")
  ).then(then || showClock);
}
