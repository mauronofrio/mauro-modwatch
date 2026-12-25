import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.mjs";

test("quando il telefono dice che il lettore è chiuso, il titolo sparisce", () => {
  const s = simulate();
  s.run('PHONE.musicinfo({track:"Brano",artist:"Autore"});PHONE.musicstate({state:"play"})');
  assert.equal(s.run("music.track"), "Brano");
  s.run('PHONE.musicinfo({track:"",artist:""});PHONE.musicstate({state:"pause"})');
  assert.equal(s.run('music.track||T("Nessun brano")'), "Nessun brano");
  assert.equal(s.run("music.play"), false);
});
