// ---------------------------------------------------------------
//  ICONE DELLE APP NELLE NOTIFICHE (28x28)
//  I disegni sono nel file "modwatch.icons" (298 byte ciascuno), letti uno alla
//  volta: non occupano RAM. Li genera tools/icons.mjs.
//  Un'app non in elenco riceve un bollino con la sua iniziale.
// ---------------------------------------------------------------
// Il firmware 2v29 trova corrispondenze parziali a fine testo ("instagram".indexOf("messenger") = 8):
// si controlla che la parola ci stia tutta
function has(s, w) { var i = s.indexOf(w); return i >= 0 && i + w.length <= s.length; }
var APPS = [               // [pezzo del nome, icona] oppure [pezzo del nome, colore, lettere]
  ["whatsapp", "whatsapp"], ["telegram", "telegram"], ["plus messenger", "telegram"], ["nekogram", "telegram"],
  ["nagram", "telegram"], ["exteragram", "telegram"], ["cherrygram", "telegram"], ["forkgram", "telegram"], ["ayugram", "telegram"], ["messenger", "messenger"], ["signal", "signal"],
  ["messag", "sms"], ["sms", "sms"],
  ["gmail", "gmail"], ["outlook", "mail"], ["mail", "mail"],
  ["instagram", "instagram"], ["threads", "threads"], ["facebook", "facebook"], ["tiktok", "tiktok"], ["twitter", "x"],
  ["reddit", "reddit"], ["snapchat", "snapchat"], ["discord", "discord"], ["twitch", "twitch"],
  ["youtube", "youtube"], ["netflix", "netflix"], ["spotify", "spotify"],
  ["maps", "maps"], ["paypal", "paypal"],
  ["calend", "calendar"], ["agenda", "calendar"],
  ["telefon", "phone"], ["phone", "phone"], ["dialer", "phone"], ["chiamat", "phone"],
  ["linkedin", "#00f", "in"], ["teams", "#00f", "T"], ["slack", "#f0f", "S"], ["amazon", "#ff0", "a"]
];
var appMemo = {};            // app già cercate: di solito sono sempre le stesse
function findApp(src) { return appMemo[src] || (appMemo[src] = searchApp(src)); }
function searchApp(src) {
  var n = String(src || "").toLowerCase();
  if (n == "x") return ["", "x"];
  for (var k = 0; k < APPS.length; k++) if (has(n, APPS[k][0])) return APPS[k];
  return ["", accent(), (n[0] || "?").toUpperCase()];
}
function iconImage(name) { return require("Storage").read("modwatch.icons", "__ICONS__".split(" ").indexOf(name) * 298, 298); }
// memo: oggetto in cui ricordare icona e disegno, per non ricalcolarli mentre si scorre
function appIcon(src, x, y, memo) {
  memo = memo || {};
  var a = memo.ico || (memo.ico = findApp(src));
  if (!a[2]) {
    g.drawImage(memo.img || (memo.img = iconImage(a[1])), x, y);
    if (a[1] == "calendar")
      g.setColor("#000").setFont("Vector", 16).setFontAlign(0, 0).drawString(new Date().getDate(), x + 15, y + 19);
    return;
  }
  g.setColor(a[1]).fillRect({ x: x, y: y, x2: x + 27, y2: y + 27, r: 6 });
  g.setColor(a[1] == "#00f" || a[1] == "#f00" || a[1] == "#f0f" ? "#fff" : "#000")
   .setFont("Vector", 20).setFontAlign(0, 0).drawString(a[2], x + 15, y + 15);
}
