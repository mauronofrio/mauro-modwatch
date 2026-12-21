{let c=require("Storage").readJSON("modwatch.json",1)||{};if(c.tz!="phone")E.setDST(60,60,4,0,2,0,120,4,0,9,0,180)}
{
  // Un solo telefono: vedi 78-devices.js. Chi cambia indirizzo di continuo si riconosce solo se abbinato
  let S = require("Storage"), F = "modwatch.trust.json", tried = 0;
  let id = a => a.endsWith("resolvable") && NRF.resolveAddress(a) || a;
  let check = a => {
    let t = S.readJSON(F, 1) || {}, i = id(a);
    let adopt = i => { if (i.endsWith("resolvable")) return; t.own = i; S.writeJSON(F, t); };
    if (i == t.own || t.dev && t.dev.includes(i)) return;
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
  NRF.on("connect", check);
  let s = NRF.getSecurityStatus();
  if (s.connected && s.connected_addr) check(s.connected_addr);
}
