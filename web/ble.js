// Collegamento diretto telefono -> orologio con Web Bluetooth (Chrome su Android, Chrome/Edge su PC).

const NUS = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

// Stringa JS sicura per l'orologio: solo ASCII, il resto come \xNN
function watchString(s) {
  return '"' + [...s].map(c => {
    const n = c.codePointAt(0);
    if (n > 255) return "?";
    return n >= 32 && n < 127 && c != '"' && c != "\\" ? c : "\\x" + n.toString(16).padStart(2, "0");
  }).join("") + '"';
}
// Comandi per scrivere un file, a pezzi
function writeCommands(name, text) {
  // Prima i caratteri che l'orologio non ha (emoji, oltre il latin-1) diventano "?": così lunghezza e pezzi tornano
  text = [...text].map(c => c.codePointAt(0) > 255 ? "?" : c).join("");
  const out = [];
  for (let i = 0; i < text.length; i += 400)
    out.push(`require("Storage").write(${watchString(name)},${watchString(text.slice(i, i + 400))},${i}${i ? "" : "," + text.length})`);
  return out;
}

class WatchLink {
  constructor(onChange) { this.onChange = onChange; this.connected = false; this.queue = Promise.resolve(); }

  async connect() {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: "Bangle.js" }], optionalServices: [NUS] });
    dev.addEventListener("gattserverdisconnected", () => { this.connected = false; this.onChange(); });
    const srv = await (await dev.gatt.connect()).getPrimaryService(NUS);
    this.rx = await srv.getCharacteristic(NUS_RX);
    const tx = await srv.getCharacteristic(NUS_TX);
    this.text = "";
    this.paused = false;
    tx.addEventListener("characteristicvaluechanged", e => {
      for (const b of new Uint8Array(e.target.value.buffer)) {
        if (b == 19) this.paused = true;           // l'orologio chiede di aspettare
        else if (b == 17) this.paused = false;
        else this.text += String.fromCharCode(b);
      }
    });
    await tx.startNotifications();
    this.dev = dev;
    this.connected = true;
    this.onChange();
  }
  disconnect() { this.dev.gatt.disconnect(); }

  async raw(line) {
    const data = new Uint8Array([16, ...[...line].map(c => c.charCodeAt(0)), 10]);
    for (let i = 0; i < data.length; i += 20) {
      for (let n = 0; this.paused && n < 500; n++) await new Promise(r => setTimeout(r, 10));
      await this.rx.writeValueWithResponse(data.slice(i, i + 20));
    }
  }
  // Un comando alla volta: le risposte non si mescolano
  eval(expr) {
    const run = async () => {
      this.text = "";
      await this.raw(`print("<"+"<<"+(()=>{try{return JSON.stringify({v:(${expr})})}catch(e){return JSON.stringify({e:e.toString()})}})()+">"+">>")`);
      for (let n = 0; n < 800; n++) {
        const m = this.text.match(/<<<([^]*?)>>>/);
        if (m) {
          const r = JSON.parse(m[1]);
          if ("e" in r) throw new Error("L'orologio ha risposto: " + r.e);
          return r.v;
        }
        if (!this.connected) throw new Error("L'orologio si è scollegato. Ricollegalo e riprova.");
        await new Promise(r => setTimeout(r, 10));
      }
      throw new Error("L'orologio non risponde. Avvicinalo e riprova.");
    };
    const p = this.queue.then(run);
    this.queue = p.catch(() => {});
    return p;
  }

  async writeFile(name, text) {
    await this.eval("global.mwFast&&mwFast()");         // Bluetooth veloce per il trasferimento (vedi src/35-phone.js)
    for (const c of writeCommands(name, text))
      if (!await this.eval(c)) throw new Error("Memoria dell'orologio piena.");
    const back = await this.eval(`require("Storage").read(${watchString(name)})`);
    if (back != [...text].map(c => c.charCodeAt(0) > 255 ? "?" : c).join("")) throw new Error("Invio incompleto. Riprova.");
  }
  // Tutti i quadranti presenti sull'orologio: { "mwface.blu.json": {...} }
  async readFaces() {
    const out = {};
    for (const f of await this.eval(`require("Storage").list(/^mwface\\..*\\.json$/)`))
      out[f] = await this.eval(`require("Storage").readJSON(${watchString(f)},1)`);
    return out;
  }
  // true se ModWatch è aperto e l'ha mostrato subito
  async sendFace(file, face) {
    await this.writeFile(file, JSON.stringify(face));
    return this.eval(`global.mwFaceChanged?(mwFaceChanged(${watchString(file)}),true):false`);
  }
  async deleteFace(file) {
    await this.eval(`(require("Storage").erase(${watchString(file)}),1)`);
    return this.eval(`global.mwFaceChanged?(mwFaceChanged(),true):false`);
  }
  async setLanguage(pack) {
    if (pack) await this.writeFile("mwlang.json", JSON.stringify(pack));
    else await this.eval(`(require("Storage").erase("mwlang.json"),1)`);
    return this.eval(`global.mwReload?(setTimeout(mwReload,200),true):false`);
  }
}

// Dentro l'app Mauro ModWatch per Android: il collegamento è quello dell'app (window.ModWatchApp),
// che chiede all'orologio e risponde con window.__mwReply(id, json, errore). Niente Web Bluetooth.
if (typeof window != "undefined" && window.ModWatchApp) {
  const calls = {};
  let next = 1;
  window.__mwReply = (id, json, err) => {
    const c = calls[id];
    delete calls[id];
    if (!c) return;
    if (err) return c.no(new Error(err));
    const r = JSON.parse(json);
    if (r && "e" in r) c.no(new Error("L'orologio ha risposto: " + r.e));
    else c.ok(r ? r.v : undefined);
  };
  WatchLink.prototype.connect = async function () { this.connected = true; this.onChange(); };
  WatchLink.prototype.disconnect = function () {};
  WatchLink.prototype.eval = function (expr) {
    return new Promise((ok, no) => {
      const id = next++;
      calls[id] = { ok, no };
      window.ModWatchApp.ask(id, expr);
    });
  };
}
