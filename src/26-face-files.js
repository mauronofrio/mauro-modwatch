// Da quale versione esiste ogni quadrante predefinito (chi manca c'è da sempre):
// un aggiornamento aggiunge solo quelli nuovi, senza riportare quelli eliminati.
var FACES_VER = 6, FACES_NEW = { digitale: 4 };
function installDefaults(old) {
  var d = defaultFaces(), S = require("Storage");
  for (var k in d) {
    var f = "mwface." + k + ".json", o = S.readJSON(f, 1);
    if (!o) { if ((FACES_NEW[k] || 1) > old) S.writeJSON(f, d[k]); continue; }
    // 3: icone degli stati attivi, aggiunte senza toccare le modifiche fatte dal telefono
    if (old < 3 && o.items && !o.items.some(function (x) { return x.t == "status"; })) {
      o.items.push(d[k].items.filter(function (x) { return x.t == "status"; })[0]);
      S.writeJSON(f, o);
    }
    // 5: su Digitale l'orario si allontana dal bordo destro, come sul Bip (se il telefono non l'ha spostato)
    if (old < 5 && k == "digitale" && o.items) {
      o.items.forEach(function (x) { if (x.t == "time" && x.f == "lcd" && x.x == 172) x.x = 166; });
      S.writeJSON(f, o);
    }
    // 6: su Digitale la data in grassetto e un po' più grande, come sul Bip (se il telefono non l'ha cambiata)
    if (old < 6 && k == "digitale" && o.items) {
      o.items.forEach(function (x) { if (x.t == "date" && x.s == 18 && !x.b) { x.s = 20; x.b = 1; } });
      S.writeJSON(f, o);
    }
  }
}
function faceFiles() { return require("Storage").list(/^mwface\..*\.json$/); }

function loadFace() {
  if ((cfg.facesVer || 0) < FACES_VER) { installDefaults(cfg.facesVer || 0); cfg.facesVer = FACES_VER; save(); }
  var files = faceFiles();
  if (!files.length) { installDefaults(0); files = faceFiles(); }
  if (files.indexOf(cfg.faceFile) < 0) cfg.faceFile = files[0];
  face = require("Storage").readJSON(cfg.faceFile, 1) || {};
  if (!Array.isArray(face.items)) face = { name: "?", items: [{ t: "time", x: 88, y: 88, s: 60 }] };
}

