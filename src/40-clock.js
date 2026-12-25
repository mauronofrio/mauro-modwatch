// ---------------------------------------------------------------
//  QUADRANTE
// ---------------------------------------------------------------
function drawClock() {
  if (mode != "clock" || !face) return;
  var d = new Date();
  drawFace(face, d);
  drawDot();
  onScreen = { f: face, u: !unreadCount(), t: face.items.map(function (it) { return itemState(it, d); }) };
}
function drawDot() { if (unreadCount()) g.setColor(accent()).fillCircle(88, 4, 3); }   // notifiche da leggere

// Aggiorna il quadrante già sullo schermo ridisegnando solo le zone cambiate: ogni minuto è quasi sempre
// solo l'ora, e disegnare tutto costerebbe di più. Il risultato è identico, punto per punto, a drawClock().
var onScreen;                              // ciò che c'è sullo schermo: quadrante, notifiche lette, stato e rettangolo (b) di ogni elemento
function updateClock() {
  if (mode != "clock" || !face) return;
  var ok;
  try { ok = onScreen && onScreen.f === face && onScreen.u == !unreadCount() && drawChanges(new Date()); } catch (e) { print("Quadrante:", e); }
  if (!ok) drawClock();
}
// Ciò da cui dipende l'aspetto di un elemento, come testo
function itemState(it, d) {
  var t = it.t, k = it.k;
  if (typeof k == "string" && !modOn(k)) return "";
  if (t == "time") return fmtTime(it.fmt || "HH:MM", d);
  if (t == "date") return fmtDate(it.fmt || "dd/mo", d);
  if (t == "tile") return val(k) + "|" + (it.bar ? Math.round((it.w - 18) * pct(k)) : "");
  if (t == "rings") return k.map(pct).join();
  if (t == "battery") return E.getBattery() + "|" + Bangle.isCharging();
  if (t == "bt") return String(btState());
  if (t == "status") return activeStates().join();
  if (t == "hands") return d.getHours() + ":" + d.getMinutes();
  return k ? val(k) : String(it.v);
}
// Il rettangolo [x1, y1, x2, y2] che contiene un elemento con quello stato (abbondante), o undefined se non si sa
function itemBox(it, s) {
  var t = it.t, x = it.x, y = it.y, h, w;
  // Larghezza col carattere in uso; h diventa l'altezza vera (un font può non avere una grandezza così piccola)
  function text(size) { g.setFontMW(size); h = Math.max(size, g.getFontHeight ? g.getFontHeight() : 0); return g.stringWidth(s); }
  if (t == "time" || t == "date" || t == "text") {
    h = it.s || (t == "time" ? 40 : t == "date" ? 16 : 14);
    w = text(h);
    if (t == "time" && it.f == "lcd") { w = lcdWidth(s, it.s || 40); if (!/[AP]M/.test(s)) h = (it.s || 40) * 0.92; }
    x -= it.a < 0 ? 0 : it.a > 0 ? w : w / 2;
    return [x - 2, y - h / 2 - 1, x + w + 1, y + h / 2 + 1];
  }
  if (t == "stat") {
    w = (it.i ? 20 : 0) + text(it.s || 18) + (it.u ? 3 + it.u.length * 6 : 1);
    return [x - 1, y + Math.min(-1, 7 - h / 2), x + w, y + Math.max(18, 9 + h / 2)];
  }
  if (t == "tile") {
    s = s.split("|")[0];
    w = Math.max(it.w / 2, text(it.s || 22) / 2 + 2, it.l ? it.l.length * 3 + 2 : 0);
    x += it.w / 2;
    return [x - w, y + Math.min(10, 39 - h / 2), x + w, y + Math.max(62, 41 + h / 2)];
  }
  if (t == "circle") {
    w = Math.max(it.r + 1, text(14) / 2 + 2, it.l ? it.l.length * 3 + 2 : 0);
    h = Math.max(it.r + 1, 8 + h / 2);
    return [x - w, y - h, x + w, y + h];
  }
  if (t == "rings" || t == "dial" || t == "hands") { w = (it.r || 70) + 6; return [x - w, y - w, x + w, y + w]; }
  if (t == "battery") { w = Math.max(it.w || 26, 24); x = Math.min(x, 173 - w); return [x - 1, y - 1, x + w + 4, y + 16]; }
  if (t == "bt") return [x - 1, y - 1, x + 18, y + 18];
  if (t == "status") return [x - 1, y - 1, x + 18 * (it.n || 3) + 1, y + 18];
  if (t == "line") return [Math.min(x, it.x2), Math.min(y, it.y2), Math.max(x, it.x2), Math.max(y, it.y2)];
  if (t == "rect") return [Math.min(x, x + it.w), Math.min(y, y + it.h), Math.max(x, x + it.w), Math.max(y, y + it.h)];
}
// Vero se due rettangoli si toccano
function touching(a, b) { return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1]; }
function around(a, b) { return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }
// Ridisegna le zone degli elementi cambiati, con tutto ciò che le attraversa. Falso: conviene ridisegnare tutto
function drawChanges(d) {
  var it = face.items, old = onScreen.t, now = it.map(function (e) { return itemState(e, d); }), zones = [], todo = [], area = 0, boxes = onScreen.b, i, j, z, n;
  for (i = 0; i < it.length; i++) if (now[i] !== old[i]) {
    z = boxes ? boxes[i] : itemBox(it[i], old[i]);
    n = itemBox(it[i], now[i]);
    if (!z || !n) return false;
    todo.push([i, around(z, n), n]);
    area += (n[2] - n[0]) * (n[3] - n[1]);
  }
  if (area > 15000) return false;                       // metà schermo
  // Misurare i testi è lento: i rettangoli si tengono, e si rifanno solo quelli degli elementi cambiati
  if (todo.length && !boxes) boxes = onScreen.b = it.map(function (e, i) { return now[i] === old[i] ? itemBox(e, now[i]) : 0; });
  todo.forEach(function (c) { boxes[c[0]] = c[2]; });
  area = 0;
  for (i = 0; i < todo.length; i++) {
    z = todo[i][1];
    // Il firmware perde qualche punto dei testi tagliati a metà: quelli che toccano la zona ci entrano interi
    do {
      n = 0;
      for (j = 0; j < it.length; j++) {
        if (!boxes[j]) return false;
        if (["line", "rect", "dial", "rings", "hands"].indexOf(it[j].t) >= 0 || !touching(z, boxes[j])) continue;
        if (boxes[j][0] < z[0] || boxes[j][1] < z[1] || boxes[j][2] > z[2] || boxes[j][3] > z[3]) { z = around(z, boxes[j]); n = 1; }
      }
    } while (n);
    z = [Math.max(0, Math.floor(z[0])), Math.max(0, Math.floor(z[1])), Math.min(175, Math.ceil(z[2])), Math.min(175, Math.ceil(z[3]))];
    if (z[0] > z[2] || z[1] > z[3]) continue;           // fuori dallo schermo
    area += (z[2] - z[0]) * (z[3] - z[1]);
    zones.push(z);
  }
  if (area > 15000) return false;
  onScreen.t = now;
  if (!zones.length) return true;
  FG = face.fg || "#fff"; BG = "#000";
  zones.forEach(function (z) {
    g.reset().setBgColor(BG).setClipRect(z[0], z[1], z[2], z[3]).clearRect(z[0], z[1], z[2], z[3]);
    it.forEach(function (e, i) { if (touching(z, boxes[i])) try { drawItem(e, d); } catch (x) { print("Quadrante:", x); } });
  });
  g.setClipRect(0, 0, 175, 175);
  drawDot();
  return true;
}

var dayTag;
function queueClock() {
  if (clockTimer) clearTimeout(clockTimer);
  clockTimer = setTimeout(function () {
    clockTimer = undefined;
    // Il prossimo minuto prima di tutto: un errore qui sotto non deve fermare l'ora
    queueClock();
    // Giorno nuovo o cambio dell'ora legale: lo scheduler va ricalcolato
    var n = new Date(), tag = n.getDate() + "/" + n.getTimezoneOffset();
    if (dayTag && tag != dayTag) syncSched();
    dayTag = tag;
    updateClock();
    drawPage();
    checkGoal();
  }, 60000 - (Date.now() % 60000));
}

function showClock() {
  LO = {};
  page = 0;
  appFrom = undefined;
  screen("clock", {
    stay: 1,
    btn: drawClock,
    swipe: function (lr, ud) {
      if (lr < 0) goPage(1);              // sinistra: pagine
      else if (ud < 0) showNotifs();      // su: notifiche
      else if (ud > 0) showQuick();       // giù: funzioni rapide
    }
  });
  drawClock();
}

// Chiamata dal telefono dopo aver scritto un quadrante: lo sceglie e lo mostra
function mwFaceChanged(file) {
  if (file) cfg.faceFile = file;
  loadFace();
  save();
  haptic("ok");
  if (!sport && !UI.busy) showClock();
}
function mwReload() { load(APPFILE); }
