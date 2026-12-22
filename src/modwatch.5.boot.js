{let c=require("Storage").readJSON("modwatch.json",1)||{};if(c.tz!="phone")E.setDST(60,60,4,0,2,0,120,4,0,9,0,180)}
{
  // Un solo telefono: vedi 78-devices.js. Chi cambia indirizzo di continuo si riconosce solo se abbinato
  let S = require("Storage"), F = "modwatch.trust.json", tried = 0;
  let id = a => a.endsWith("resolvable") && NRF.resolveAddress(a) || a;
  let check = a => {
    let t = S.readJSON(F, 1) || {}, i = id(a);
    let adopt = i => { if (i.endsWith("resolvable")) return; t.own = i; S.writeJSON(F, t); };
    // Telefono o PC conosciuti ma non ancora abbinati: è l'orologio a chiedere l'abbinamento (e il codice),
    // altrimenti alcuni telefoni restano fermi ad aspettare
    if (i == t.own || t.dev && t.dev.includes(i)) return setTimeout(() => {
      let s = NRF.getSecurityStatus();
      if (s.connected && !s.encrypted) { let p = NRF.startBonding(); if (p) p.catch(() => {}); }
    }, 3000);
    if (t.own) { NRF.disconnect(); if (global.mwNew) mwNew(); return; }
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
    if (global.mwPass) return mwPass(k);
    shown = 1; Bangle.buzz(); E.showMessage(k.substr(0, 3) + " " + k.substr(3), "Bluetooth");
  });
  NRF.on("security", () => {
    let s = NRF.getSecurityStatus();
    if (s.encrypted && !s.mitm_protected) return NRF.disconnect();
    if (!s.mitm_protected) return;
    if (global.mwPassDone) mwPassDone();
    else if (shown) { shown = 0; load(); }
  });
  NRF.on("connect", check);
  let s = NRF.getSecurityStatus();
  if (s.connected && s.connected_addr) check(s.connected_addr);
}
