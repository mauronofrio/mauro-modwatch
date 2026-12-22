// Sul firmware vero: impostazioni e ciò che arriva dal telefono (vedi firmware.test.mjs)
import { test } from "node:test";
import { withWatch, visit } from "./fw.mjs";
const J = JSON.stringify;

test("firmware vero: impostazioni, notifiche, chiamate e musica", { timeout: 120000 }, t => withWatch(t, e => visit(e, [
  "showMainMenu()", "showFaceMenu()", "showLookMenu()", "showScreenMenu()", "showModMenu()", "showRemindMenu()",
  "showStepsMenu()", "showHeartMenu()", "showNotifMenu()", "showDndMenu()", "showBuzzMenu()", "showTimeMenu()",
  "showSystemMenu()", "showInfo()", "showNewPhone(showClock)", "mwPass('123456')",
  `GB(${J({ t: "notify", id: 1, src: "WhatsApp", title: "Giulia", body: "Ci vediamo alle otto?" })})`, "showNotifs()",
  "showMsg(readMsgs()[0],showNotifs)", `GB(${J({ t: "call", cmd: "incoming", name: "Mario Rossi", number: "+39 333 1234567" })})`,
  `GB(${J({ t: "call", cmd: "end" })})`, `GB(${J({ t: "musicinfo", track: "Il cielo in una stanza", artist: "Gino Paoli" })})`,
  "showClock()"
])));
