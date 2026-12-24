// ---------------------------------------------------------------
//  QUADRANTI PREDEFINITI (scritti nello Storage al primo avvio)
// ---------------------------------------------------------------
// Una funzione, non una variabile: così non occupano RAM dopo il primo avvio
function defaultFaces() { return {
  classico: { name: "Classico", items: [
    { t: "date", fmt: "ddd dd mmm", x: 4, y: 12, a: -1, s: 16, c: "acc" },
    { t: "battery", x: 150, y: 6, p: 1 },
    { t: "bt", x: 96, y: 4, c: "acc" },
    { t: "status", x: 112, y: 4, n: 2, c: "acc" },
    { t: "time", fmt: "HH:MM", x: 88, y: 64, s: 58 },
    { t: "line", x: 8, y: 104, x2: 168, y2: 104 },
    { t: "tile", k: "steps", l: "PASSI", x: 0, y: 104, w: 58, s: 18, c: "acc", bar: 1 },
    { t: "line", x: 58, y: 112, x2: 58, y2: 168 },
    { t: "tile", k: "bpm", l: "BATTITO", x: 59, y: 104, w: 58, s: 22, c: "#f00" },
    { t: "line", x: 117, y: 112, x2: 117, y2: 168 },
    { t: "tile", k: "dist", l: "KM", x: 118, y: 104, w: 58, s: 22 }
  ]},
  analogico: { name: "Analogico", items: [
    { t: "dial", x: 88, y: 88, r: 85, c: "acc" },
    { t: "date", fmt: "DDD", x: 88, y: 50, s: 12 },
    { t: "rect", x: 120, y: 79, w: 26, h: 18 },
    { t: "date", fmt: "dd", x: 133, y: 89, s: 14 },
    { t: "status", x: 28, y: 80, n: 2, c: "acc" },
    { t: "stat", k: "steps", i: "steps", x: 60, y: 114, s: 14, c: "acc" },
    { t: "battery", x: 78, y: 138 },
    { t: "hands", x: 88, y: 88, r: 70, c: "acc" }
  ]},
  anelli: { name: "Anelli", bg: "#000", fg: "#fff", items: [
    { t: "stat", k: "batt", i: "bolt", x: 4, y: 4, s: 14, c: "#ff0" },
    { t: "date", fmt: "dd DDD", x: 172, y: 12, a: 1, s: 14 },
    { t: "status", x: 68, y: 4, n: 2 },
    { t: "time", fmt: "HH:MM", x: 88, y: 56, s: 56 },
    { t: "rings", x: 44, y: 130, r: 34, w: 8,
      k: ["steps", "kcal", "dist"], c: ["#0ff", "#f0f", "#0f0"] },
    { t: "stat", k: "steps", i: "steps", x: 90, y: 96, s: 16, c: "#0ff" },
    { t: "stat", k: "kcal", i: "flame", u: "kcal", x: 90, y: 122, s: 16, c: "#f0f" },
    { t: "stat", k: "bpm", i: "heart", u: "bpm", x: 90, y: 148, s: 16, c: "#f00" }
  ]},
  cerchi: { name: "Cerchi", bg: "#000", fg: "#fff", items: [
    { t: "date", fmt: "dd/mo DDD", x: 6, y: 16, a: -1, s: 16 },
    { t: "status", x: 104, y: 8, n: 2 },
    { t: "battery", x: 146, y: 10 },
    { t: "time", fmt: "HH:MM", x: 88, y: 76, s: 60 },
    { t: "circle", k: "steps", i: "steps", x: 36, y: 140, r: 23, c: "#0f0", tc: "#000" },
    { t: "circle", k: "goal", l: "META", x: 88, y: 140, r: 23, c: "#f0f", tc: "#fff" },
    { t: "circle", k: "bpm", i: "heart", x: 140, y: 140, r: 23, c: "#f00", tc: "#fff" }
  ]},
  digitale: { name: "Digitale", bg: "#000", fg: "#fff", items: [
    { t: "stat", k: "kcal", i: "flame", x: 6, y: 12, s: 20, c: "#ff0" },
    { t: "stat", k: "steps", i: "steps", x: 6, y: 44, s: 20, c: "#0f0" },
    { t: "stat", k: "bpm", i: "heart", x: 6, y: 76, s: 20, c: "#f0f" },
    { t: "stat", k: "dist", i: "pin", u: "KM", x: 6, y: 108, s: 20, c: "#0ff" },
    { t: "time", fmt: "HH", x: 166, y: 41, a: 1, s: 68, f: "lcd" },
    { t: "time", fmt: "MM", x: 166, y: 111, a: 1, s: 68, f: "lcd" },
    { t: "status", x: 6, y: 127 },
    { t: "battery", x: 6, y: 150, w: 30 },
    { t: "bt", x: 44, y: 149 },
    { t: "date", fmt: "DDD dd/mo", x: 172, y: 162, a: 1, s: 20, b: 1 }
  ]},
  blu: { name: "Blu", bg: "#000", fg: "#fff", items: [
    { t: "stat", k: "kcal", i: "flame", x: 6, y: 12, s: 20, c: "#ff0" },
    { t: "stat", k: "steps", i: "steps", x: 6, y: 44, s: 20, c: "#0f0" },
    { t: "stat", k: "bpm", i: "heart", x: 6, y: 76, s: 20, c: "#f0f" },
    { t: "stat", k: "dist", i: "pin", u: "KM", x: 6, y: 108, s: 20, c: "#0ff" },
    { t: "time", fmt: "HH", x: 172, y: 42, a: 1, s: 68 },
    { t: "time", fmt: "MM", x: 172, y: 110, a: 1, s: 68 },
    { t: "status", x: 6, y: 127 },
    { t: "battery", x: 6, y: 152 },
    { t: "bt", x: 38, y: 148 },
    { t: "date", fmt: "DDD dd/mo", x: 172, y: 160, a: 1, s: 18 }
  ]}
}; }
