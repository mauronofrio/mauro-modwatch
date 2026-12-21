// ---------------------------------------------------------------
//  ICONE DELLE APP NELLE NOTIFICHE (20x20)
//  Disegni semplificati per 8 colori. Un'app non in elenco riceve
//  un bollino con la sua iniziale. Per aggiungerne una basta una riga.
// ---------------------------------------------------------------
var APPS = [                 // [pezzo del nome, colore, disegno, lettera]
  ["whatsapp", "#0f0", "chat"],
  ["telegram", "#0ff", "plane"],
  ["messenger", "#f0f", "bubble"],
  ["signal", "#00f", "bubble"],
  ["messag", "#00f", "bubble"],
  ["sms", "#00f", "bubble"],
  ["gmail", "#f00", "mail"],
  ["outlook", "#00f", "mail"],
  ["mail", "#00f", "mail"],
  ["instagram", "#f0f", "camera"],
  ["facebook", "#00f", "badge", "f"],
  ["youtube", "#f00", "play"],
  ["spotify", "#0f0", "waves"],
  ["maps", "#f00", "pin"],
  ["calend", "#f00", "calendar"],
  ["agenda", "#f00", "calendar"],
  ["telefon", "#0f0", "phone"],
  ["phone", "#0f0", "phone"],
  ["dialer", "#0f0", "phone"],
  ["linkedin", "#00f", "badge", "in"],
  ["tiktok", "#fff", "badge", "T"],
  ["twitter", "#fff", "badge", "X"],
  ["discord", "#00f", "badge", "D"],
  ["teams", "#00f", "badge", "T"],
  ["slack", "#f0f", "badge", "S"],
  ["paypal", "#00f", "badge", "P"],
  ["amazon", "#ff0", "badge", "a"]
];
function handset(x, y) {
  g.fillCircle(x + 7, y + 6, 2).fillCircle(x + 13, y + 12, 2)
   .fillPoly([x + 5, y + 6, x + 7, y + 11, x + 13, y + 14, x + 12, y + 11, x + 9, y + 9, x + 8, y + 6]);
}
function box(x, y) { g.fillRect({ x: x, y: y, x2: x + 19, y2: y + 19, r: 5 }); }
// i = colore di contrasto, già scelto in base allo sfondo
var APPDRAW = {
  bubble: function (x, y, i) {
    g.fillRect({ x: x, y: y + 1, x2: x + 19, y2: y + 14, r: 5 }).fillPoly([x + 3, y + 13, x + 3, y + 19, x + 10, y + 13]);
    g.setColor(i).fillRect(x + 5, y + 7, x + 6, y + 8).fillRect(x + 9, y + 7, x + 10, y + 8).fillRect(x + 13, y + 7, x + 14, y + 8);
  },
  chat: function (x, y, i) {
    g.fillCircle(x + 10, y + 9, 9).fillPoly([x, y + 19, x + 2, y + 11, x + 9, y + 18]);
    g.setColor(i); handset(x, y);
  },
  phone: function (x, y, i) { box(x, y); g.setColor(i); handset(x, y + 1); },
  plane: function (x, y, i) {
    g.fillCircle(x + 10, y + 10, 9);
    g.setColor(i).fillPoly([x + 3, y + 10, x + 16, y + 5, x + 13, y + 16, x + 10, y + 13, x + 8, y + 15, x + 8, y + 12]);
  },
  mail: function (x, y, i) {
    g.fillRect({ x: x, y: y + 3, x2: x + 19, y2: y + 16, r: 2 });
    g.setColor(i).drawPoly([x + 1, y + 5, x + 10, y + 12, x + 18, y + 5]).drawPoly([x + 1, y + 6, x + 10, y + 13, x + 18, y + 6]);
  },
  camera: function (x, y, i) {
    box(x, y);
    g.setColor(i).drawCircle(x + 10, y + 10, 4).drawCircle(x + 10, y + 10, 5).fillRect(x + 14, y + 4, x + 15, y + 5);
  },
  play: function (x, y, i) {
    g.fillRect({ x: x, y: y + 3, x2: x + 19, y2: y + 16, r: 4 });
    g.setColor(i).fillPoly([x + 7, y + 6, x + 14, y + 10, x + 7, y + 14]);
  },
  waves: function (x, y, i) {
    g.fillCircle(x + 10, y + 10, 9);
    g.setColor(i);
    for (var k = 0; k < 3; k++) {
      var a = x + 4 + k, b = x + 15 - k, h = y + 7 + k * 3;
      g.drawPoly([a, h, x + 9, h - 1, b, h + 1]).drawPoly([a, h + 1, x + 9, h, b, h + 2]);
    }
  },
  pin: function (x, y, i) {
    g.fillCircle(x + 10, y + 7, 7).fillPoly([x + 4, y + 10, x + 16, y + 10, x + 10, y + 19]);
    g.setColor(i).fillCircle(x + 10, y + 7, 2);
  },
  calendar: function (x, y) {
    g.fillRect({ x: x, y: y + 1, x2: x + 19, y2: y + 19, r: 3 });
    g.setColor("#fff").fillRect(x + 1, y + 7, x + 18, y + 17);
    g.setColor("#000").setFont("6x8", 1).setFontAlign(0, 0).drawString(new Date().getDate(), x + 11, y + 13);
  },
  badge: function (x, y, i, t) {
    box(x, y);
    g.setColor(i).setFont("Vector", 15).setFontAlign(0, 0).drawString(t, x + 11, y + 11);
  }
};
// Il firmware 2v29 trova corrispondenze parziali a fine testo ("instagram".indexOf("messenger") = 8):
// si controlla che la parola ci stia tutta
function has(s, w) { var i = s.indexOf(w); return i >= 0 && i + w.length <= s.length; }
function appIcon(src, x, y) {
  var n = String(src || "").toLowerCase(), a;
  for (var k = 0; k < APPS.length && !a; k++) if (has(n, APPS[k][0])) a = APPS[k];
  if (!a) a = ["", accent(), "badge", (n[0] || "?").toUpperCase()];
  g.setColor(a[1]);
  APPDRAW[a[2]](x, y, a[1] == "#00f" || a[1] == "#f00" || a[1] == "#f0f" ? "#fff" : "#000", a[3]);
}
