// Configurazione, stato e testi. I file di src/ vengono uniti in ordine da tools/build.mjs.
var VERSION = "__VERSION__", NAME = "Mauro ModWatch";
var APP = "modwatch", APPFILE = "modwatch.app.js";
var FILE = "modwatch.json";
var LOGFILE = "modwatch.log.json";       // ultimi 20 allenamenti
var MSGFILE = "modwatch.msgs.json";      // ultime notifiche (quante: cfg.notifMax)
var WFILE = "modwatch.weather.json";     // ultimo meteo ricevuto dal telefono
var STFILE = "modwatch.state.json";      // timer, cronometro, allenamento: sopravvivono al riavvio
var KCAL_PER_STEP = 0.04;                // stima grossolana, solo indicativa

// Valori di partenza. Una funzione, così non occupano RAM
function defaults() { return {
  passi: true, goal: 8000, stride: 0.75, kcalGoal: 350, distGoal: 5,
  cardio: false, hrEvery: 10,
  timer: false, timerMin: 5,
  sport: false,
  faceFile: "mwface.blu.json", accent: 3, dark: true,
  dnd: false, notifBuzz: true, notifLight: true, notifMax: 10,
  notifSync: 1,         // notifica letta o chiusa sul telefono: 0 ignora, 1 segna come letta, 2 rimuovi
  meteo: true,
  h12: false,           // formato 12 ore
  tz: "it",             // "it": Italia con ora legale automatica, "phone": lo decide il telefono
  payPin: "0000",       // codice provvisorio: lo imposta il telefono
  payLocked: false,     // true dopo 3 codici errati
  btnBuzz: 1,           // vibrazione del tasto: 0 no, 1 normale, 2 forte
  actBuzz: 1,           // vibrazione delle azioni (avvio timer ecc.): 0 no, 1 normale, 2 forte
  dndAuto: false, dndA: 23, dndB: 7,     // non disturbare a orari
  sleep: true,          // pagina Sonno
  goalNote: true, move: false,           // promemoria: obiettivo raggiunto, un'ora senza muoversi
  sync: true,           // invia salute e allenamenti al telefono
  dayLight: 0.3,        // luminosità massima di giorno (8-18); 1: sempre quella impostata
  alarms: [],
  replies: ["Ok", "Arrivo", "Ti chiamo dopo", "Sì", "No", "Grazie"]   // risposte rapide ai messaggi (dall'app)
}; }
// Nel file si salva solo ciò che è diverso dai valori di partenza (vedi save):
// così, se un aggiornamento cambia un valore di partenza, arriva anche a chi ha già l'app.
var CFGV = 2;                            // versione del formato: aumentarla insieme a un passo in migrate()
function migrate(c) {
  if ((c.v || 1) < 2) {                  // 2: i giorni si ricordano con la data intera, non col solo numero
    c.goalDay = undefined;
    c.alarms.forEach(function (a) { a.last = 0; });
  }
  c.v = CFGV;
  return c;
}
var cfg = migrate(Object.assign(defaults(), require("Storage").readJSON(FILE, 1) || {}));

// --- Lingua: l'italiano è nel codice, le altre arrivano dal telefono in mwlang.json ---
var LANG = require("Storage").readJSON("mwlang.json", 1) || {};
var LS = LANG.s || {};
function T(s) { return LS[s] || s; }
var GIORNI = LANG.days || ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
var MESI = LANG.months || ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu",
                           "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];

var ACC = [["Blu", "#00f"], ["Rosso", "#f00"], ["Verde", "#0f0"],
           ["Ciano", "#0ff"], ["Magenta", "#f0f"], ["Giallo", "#ff0"]];
var ACT = ["Corsa", "Camminata", "Bici"];

var mode = "clock";          // la cambia solo screen() in 28-screen.js
var lastBpm = 0;
var clockTimer, hrmTimer, hrmStop, sportTimer;
var sport = null;
var lastKm = "--";
var face = null, FG, BG;
