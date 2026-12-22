{let c=require("Storage").readJSON("modwatch.json",1)||{};if(c.tz!="phone")E.setDST(60,60,4,0,2,0,120,4,0,9,0,180)}
{
  // Un solo telefono: vedi 78-devices.js. Chi cambia indirizzo di continuo si riconosce solo se abbinato
  let S = require("Storage"), F = "modwatch.trust.json", tried = 0;
  let id = a => a.endsWith("resolvable") && NRF.resolveAddress(a) || a;
  // Registro dei collegamenti, solo in memoria (global.mwBle, ultimi 30): per capire chi si collega e perché cade
  let log = e => { let l = global.mwBle || (global.mwBle = []); l.push(new Date().toISOString().substr(11, 8) + " " + e); if (l.length > 30) l.shift(); };
  let check = a => {
    let t = S.readJSON(F, 1) || {}, i = id(a);
    log("collegato " + a + (i != a ? " = " + i : ""));
    let adopt = i => { if (i.endsWith("resolvable")) return; t.own = i; S.writeJSON(F, t); };
    // Telefono o PC conosciuti ma non ancora abbinati: è l'orologio a chiedere l'abbinamento (e il codice),
    // altrimenti alcuni telefoni restano fermi ad aspettare
    if (i == t.own || t.dev && t.dev.includes(i)) return log("conosciuto"), setTimeout(() => {
      let s = NRF.getSecurityStatus();
      if (s.connected && !s.encrypted) { log("chiede abbinamento"); let p = NRF.startBonding(); if (p) p.catch(() => {}); }
    }, 3000);
    if (t.own) { log("sconosciuto: fuori"); NRF.disconnect(); if (global.mwNew) mwNew(); return; }
    adopt(i);
    if (t.own || Date.now() - tried < 600000) return;
    tried = Date.now();
    setTimeout(() => {
      if (!NRF.getSecurityStatus().connected) return;
      let p = NRF.startBonding();
      if (p) p.then(() => setTimeout(() => adopt(id(a)), 1000)).catch(() => {});
    }, 3000);
  };
  // Codice di abbinamento: chi non è abbinato con il codice mostrato sull'orologio non può mandare comandi.
  // Un abbinamento senza codice ("just works") viene rifiutato. Per uscirne: riavvio tenendo premuto il tasto.
  NRF.setSecurity({ display: 1, mitm: 1, bond: 1, encryptUart: 1 });
  let shown;
  NRF.on("passkey", k => {
    Bangle.setLocked(0); Bangle.setLCDPower(1);
    log("codice mostrato");
    if (global.mwPass) return mwPass(k);
    shown = 1; Bangle.buzz(); E.showMessage(k.substr(0, 3) + " " + k.substr(3), "Bluetooth");
  });
  NRF.on("security", () => {
    let s = NRF.getSecurityStatus();
    log("sicurezza " + (s.mitm_protected ? "con codice" : s.encrypted ? "senza codice: fuori" : "nessuna"));
    if (s.encrypted && !s.mitm_protected) return NRF.disconnect();
    if (!s.mitm_protected) return;
    if (global.mwPassDone) mwPassDone();
    else if (shown) { shown = 0; load(); }
  });
  NRF.on("connect", check);
  // Dopo una disconnessione l'orologio si annuncia più spesso per 5 minuti (100 ms invece di 375):
  // il telefono che lo cerca lo ritrova prima. Poi torna al ritmo normale, che consuma meno
  let slow;
  NRF.on("disconnect", r => {
    log("scollegato " + r);
    NRF.setAdvertising({}, { interval: 100 });
    if (slow) clearTimeout(slow);
    slow = setTimeout(() => { slow = 0; NRF.setAdvertising({}, { interval: 375 }); }, 300000);
  });
  let s = NRF.getSecurityStatus();
  if (s.connected && s.connected_addr) check(s.connected_addr);
}
{
  // Batteria stabile: la percentuale del Bangle viene dalla tensione e balla di 1-3 punti a ogni lettura.
  // Media di una lettura al minuto; fuori carica non risale (se non di 3 punti); vale per tutti, telefono compreso.
  let S = require("Storage"), F = "modwatch.batt.json", raw = E.getBattery, o = S.readJSON(F, 1) || {}, avg, shown, n = 0;
  let read = () => {
    let r = raw();
    if (Bangle.isCharging()) { avg = shown = r; n = 0; return; }
    avg = avg === undefined ? r : avg * 0.75 + r * 0.25;
    let v = Math.round(avg);
    if (shown === undefined || n++ < 5 || v < shown || v >= shown + 3) shown = v;
  };
  if (o.v != undefined && Date.now() - o.t < 3600000 && !Bangle.isCharging()) { avg = shown = o.v; n = 5; }
  read();
  setInterval(read, 60000);
  E.getBattery = () => shown;
  Bangle.on("charging", c => { if (!c) avg = shown = undefined; n = 0; read(); });
  E.on("kill", () => { if (shown != o.v) S.writeJSON(F, { v: shown, t: Date.now() }); });
}
