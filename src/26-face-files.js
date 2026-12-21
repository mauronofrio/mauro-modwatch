function installDefaults() {
  // Solo quelli mancanti: le modifiche fatte dal telefono non vanno mai sovrascritte
  var d = defaultFaces();
  for (var k in d)
    if (require("Storage").read("mwface." + k + ".json") === undefined)
      require("Storage").writeJSON("mwface." + k + ".json", d[k]);
}
function faceFiles() { return require("Storage").list(/^mwface\..*\.json$/); }
function faceName(f) { var o = require("Storage").readJSON(f, 1); return (o && o.name) || f; }

var FACES_VER = 2;   // aumentarlo quando si aggiungono quadranti predefiniti

function loadFace() {
  if ((cfg.facesVer || 0) < FACES_VER) { installDefaults(); cfg.facesVer = FACES_VER; save(); }
  var files = faceFiles();
  if (!files.length) { installDefaults(); files = faceFiles(); }
  if (files.indexOf(cfg.faceFile) < 0) cfg.faceFile = files[0];
  face = require("Storage").readJSON(cfg.faceFile, 1) || {};
  if (!Array.isArray(face.items)) face = { name: "?", items: [{ t: "time", x: 88, y: 88, s: 60 }] };
}

