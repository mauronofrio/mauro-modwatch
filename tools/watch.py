"""Parla direttamente col Bangle.js via Bluetooth, senza l'IDE web.

  python tools/watch.py info                     stato dell'orologio
  python tools/watch.py backup                   copia tutti i file in backup/<data>/
  python tools/watch.py push [--no-run]          compila src/, installa ModWatch e lo avvia
  python tools/watch.py eval "E.getBattery()"    esegue un'espressione e stampa il risultato
  python tools/watch.py shot schermo.png         cattura lo schermo
  python tools/watch.py trust                    autorizza questo PC: altrimenti l'orologio accetta solo il telefono
  python tools/watch.py pair                     abbina questo PC con un codice (va fatto prima che il blocco sia attivo)
  python tools/watch.py log [secondi]            mostra console ed errori in diretta
  python tools/watch.py font <id>|<file.bin>|serie  mette un font sull'orologio (come l'app)
"""
import asyncio, base64, json, re, subprocess, sys, time, zlib
from pathlib import Path
from bleak import BleakClient, BleakScanner

ROOT = Path(__file__).resolve().parent.parent
RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e"
APP_FILE = "modwatch.app.js"
FILES = [APP_FILE, "modwatch.5.boot.js", "modwatch.icons", "modwatch.info"]
CHUNK = 768


class Watch:
    async def __aenter__(self):
        self.buf = bytearray()
        self.go = asyncio.Event()
        self.go.set()
        for attempt in range(3):           # il collegamento può cadere, per esempio se ci prova anche il telefono
            dev = await BleakScanner.find_device_by_filter(
                lambda d, a: (a.local_name or d.name or "").startswith("Bangle.js"), timeout=8)
            if not dev: continue
            self.client = BleakClient(dev, timeout=8)
            try:
                await self.client.connect()
                break
            except Exception:
                if attempt == 2: raise
        else:
            sys.exit("Orologio non trovato: è vicino? È già collegato all'IDE o al telefono?\n"
                     "Se si collega e cade subito, questo PC non è autorizzato: vedi README.")
        await self.client.start_notify(TX, self._rx)
        await asyncio.sleep(0.5)
        return self

    async def __aexit__(self, *_):
        await self.client.disconnect()

    def _rx(self, _, data):
        for b in data:
            if b == 0x13: self.go.clear()      # XOFF: l'orologio chiede di aspettare
            elif b == 0x11: self.go.set()      # XON
            else: self.buf.append(b)

    async def send(self, line):
        data = b"\x10" + line.encode("latin-1") + b"\n"     # \x10 = senza eco
        n = max(20, self.client.mtu_size - 3)
        for i in range(0, len(data), n):
            try: await asyncio.wait_for(self.go.wait(), 4)
            except (TimeoutError, asyncio.TimeoutError): self.go.set()     # XON perso: succede se l'orologio si è riavviato
            await self.client.write_gatt_char(RX, data[i:i + n], response=True)

    async def eval(self, expr, timeout=15):
        """Valuta un'espressione JS e restituisce il valore (via JSON)."""
        # La risposta porta la propria lunghezza: se un pacchetto si perde la si fa ripetere
        show = "print('<'+'<<'+__r.length+':'+__r+'>'+'>>')"
        cmd = ("(()=>{let r;try{r=JSON.stringify({v:(%s)})}catch(e){r=JSON.stringify({e:e.toString()})}"
               "global.__r=r})();" % expr) + show
        for _ in range(4):
            self.buf.clear()
            await self.send(cmd)
            end = time.time() + timeout
            while time.time() < end:
                m = re.search(rb"<<<(\d+):(.*?)>>>", self.buf, re.S)
                if m: break
                await asyncio.sleep(0.02)
            else:
                raise TimeoutError(f"Nessuna risposta a: {expr[:80]}\nRicevuto: {bytes(self.buf)[-300:]!r}")
            if len(m[2]) == int(m[1]):
                r = json.loads(m[2].decode("latin-1"), strict=False)
                if "e" in r: raise RuntimeError("Errore sull'orologio: " + r["e"])
                return r.get("v")
            cmd = show                      # solo la risposta: l'espressione non va eseguita due volte
        raise RuntimeError("Collegamento disturbato: avvicina l'orologio e riprova")

    async def read_file(self, name):
        q, out, size = json.dumps(name), b"", 0
        size = await self.eval(f"(require('Storage').read({q})||'').length")
        while len(out) < size:
            part = await self.eval(f"btoa(require('Storage').read({q},{len(out)},1536))")
            out += base64.b64decode(part)
        if size and await self.crc(name) & 0xffffffff != zlib.crc32(out):
            raise RuntimeError(f"{name}: lettura non riuscita, riprova")
        return out

    async def crc(self, name):
        return await self.eval(f"(d=>d===undefined?-1:E.CRC32(d))(require('Storage').read({json.dumps(name)}))")

    async def write_file(self, name, data):
        """Scrive un file e ne verifica il CRC. Restituisce False se era già identico."""
        want = zlib.crc32(data)
        if await self.crc(name) & 0xffffffff == want: return False
        q = json.dumps(name)
        for off in range(0, len(data), CHUNK):
            # Testo quasi in chiaro: più compatto del base64
            txt = "".join(c if 32 <= ord(c) < 127 and c not in '"\\' else "\\x%02x" % ord(c)
                          for c in data[off:off + CHUNK].decode("latin-1"))
            size = f",{len(data)}" if off == 0 else ""
            await self.send(f'require("Storage").write({q},"{txt}",{off}{size})')
        if await self.crc(name) & 0xffffffff != want:
            raise RuntimeError(f"{name}: verifica CRC fallita, riprova")
        return True


async def info(w, *_):
    for label, e in [("Firmware", "process.version"), ("Batteria", "E.getBattery()+'%'"),
                     ("Data", "new Date().toString()"), ("App", "global.__FILE__||'(nessuna)'"),
                     ("RAM", "process.memory(false).free+' blocchi liberi su '+process.memory(false).total"),
                     ("Flash libera", "require('Storage').getStats().freeBytes"),
                     ("Ultimo errore", "E.getErrorFlags()")]:
        print(f"{label}: {await w.eval(e)}")


async def backup(w, *_):
    out = ROOT / "backup" / time.strftime("%Y%m%d-%H%M%S")
    out.mkdir(parents=True)
    names = await w.eval("require('Storage').list()")
    index = {}
    for i, name in enumerate(names):
        data = await w.read_file(name)
        fn = f"{i:03d}_" + re.sub(r"[^\w.\-]", "_", name)
        (out / fn).write_bytes(data)
        index[fn] = name
    (out / "index.json").write_text(json.dumps(index, indent=1), encoding="utf-8")
    print(f"{len(names)} file salvati in {out}")


async def push(w, *args):
    subprocess.run(["node", "tools/build.mjs"], cwd=ROOT, check=True)
    t = time.time()
    # Si ferma l'app prima di riscriverla: il codice viene eseguito direttamente dalla flash
    await w.send("reset()")
    await asyncio.sleep(1.5)
    await w.eval(f"(setTime({time.time():.3f}),1)")
    done = [f for f in FILES if await w.write_file(f, (ROOT / "build" / f).read_bytes())]
    if done:
        # Rigenera .boot0 adesso: farlo durante l'avvio darebbe un falso errore di sintassi
        # Timer e gestori di chiusura del vecchio .boot0 punterebbero a codice appena riscritto: via prima
        await w.send("E.removeAllListeners('kill');clearInterval();clearTimeout();eval(require('Storage').read('bootupdate.js'))")
        await asyncio.sleep(1)
        await w.eval("1", timeout=30)
    print(f"Inviati {', '.join(done) or 'nessun file (tutti uguali)'} in {time.time() - t:.1f} s")
    w.buf.clear()
    await w.send("load()" if "--no-run" in args else f"load('{APP_FILE}')")
    await asyncio.sleep(3)
    txt = bytes(w.buf).decode("latin-1")
    if re.search(r"Uncaught|Error", txt): sys.exit("ERRORE all'avvio:\n" + txt)
    print("In esecuzione:", await w.eval("global.__FILE__||'(nessuna)'"))


async def font(w, fid="serie", *_):
    """Come l'app: toglie il font attuale, scrive i file del pacchetto (mwfont.json per ultimo) e ricarica."""
    t = time.time()
    await w.eval("global.mwFast&&mwFast()")
    await w.eval("(require('Storage').list(/^mwfont\\./).forEach(f=>require('Storage').erase(f)),1)", timeout=30)
    files = {}
    if fid != "serie":
        src = Path(fid) if fid.endswith(".bin") else ROOT / "assets" / "fonts" / f"{fid}.bin"
        pack, o = src.read_bytes(), 0
        while o < len(pack):
            n = pack[o]; name = pack[o + 1:o + 1 + n].decode("latin-1")
            size = int.from_bytes(pack[o + 1 + n:o + 5 + n], "little")
            files[name] = pack[o + 5 + n:o + 5 + n + size]; o += 5 + n + size
    if any(not re.fullmatch(r"mwfont\.(json|\d{1,3}w?)", n) for n in files):
        sys.exit("Pacchetto non valido: contiene file che non sono di un font")
    for name in sorted(files, key=lambda k: k == "mwfont.json"):
        data, q = files[name], json.dumps(name)
        for off in range(0, len(data), CHUNK):
            b64 = base64.b64encode(data[off:off + CHUNK]).decode()
            size = f",{len(data)}" if off == 0 else ""
            await w.send(f'require("Storage").write({q},atob("{b64}"),{off}{size})')
        if await w.crc(name) & 0xffffffff != zlib.crc32(data):
            sys.exit(f"{name}: verifica CRC fallita, riprova")
    print(f"{len(files)} file in {time.time() - t:.1f} s")
    await w.send(f"load('{APP_FILE}')")


async def trust(w, *_):
    n = await w.eval("(()=>{let S=require('Storage'),f='modwatch.trust.json',t=S.readJSON(f,1)||{},a=NRF.getSecurityStatus().connected_addr;"
                     "t.dev=(t.dev||[]).filter(x=>x!=a).concat(a);S.writeJSON(f,t);return t.dev.length})()")
    print(f"Questo PC è autorizzato ({n} in tutto)")


async def pair(w, *_):
    """Abbina questo PC con un codice (serve una volta, finché l'orologio accetta ancora collegamenti non abbinati).
    Il codice lo sceglie il PC e lo comunica all'orologio sul collegamento già aperto."""
    import secrets
    from winrt.windows.devices.enumeration import DeviceInformation, DevicePairingKinds, DevicePairingResultStatus
    st = await w.eval("NRF.getSecurityStatus()")
    if st.get("bonded"): return print("Questo PC è già abbinato")
    pin = f"{secrets.randbelow(10**6):06d}"
    # Come il codice di avvio (abbinamento salvato e UART cifrata), ma con il codice scelto dal PC
    await w.eval(f"NRF.setSecurity({{passkey:'{pin}',mitm:1,display:1,bond:1,encryptUart:1}})")
    info = await DeviceInformation.create_from_id_async(w.client._backend._requester.device_information.id)
    custom = info.pairing.custom
    kinds = DevicePairingKinds.CONFIRM_ONLY | DevicePairingKinds.PROVIDE_PIN | DevicePairingKinds.CONFIRM_PIN_MATCH
    tok = custom.add_pairing_requested(lambda _, a: a.accept(pin) if a.pairing_kind == DevicePairingKinds.PROVIDE_PIN else a.accept())
    try: res = await custom.pair_async(kinds)
    finally: custom.remove_pairing_requested(tok)
    if res.status not in (DevicePairingResultStatus.PAIRED, DevicePairingResultStatus.ALREADY_PAIRED):
        sys.exit(f"Abbinamento non riuscito: {res.status.name}")
    await asyncio.sleep(1)
    print("Abbinato:", json.dumps(await w.eval("NRF.getSecurityStatus()")))


async def evaluate(w, expr, *_):
    print(json.dumps(await w.eval(expr), ensure_ascii=False, indent=1))


async def shot(w, path="schermo.png", *_):
    import struct
    n = await w.eval("(global.__s=g.asImage('string')).length")
    raw = b""
    while len(raw) < n:
        raw += base64.b64decode(await w.eval(f"btoa(__s.substr({len(raw)},1536))"))
    await w.eval("delete global.__s")
    W, H, B, raw = raw[0], raw[1], raw[2], raw[3:]
    if B != 3: sys.exit(f"Formato schermo inatteso: {B} bpp")
    bits = int.from_bytes(raw, "big")
    total = len(raw) * 8
    k, rows = 2, b""
    for y in range(H):
        row = b""
        for x in range(W):
            p = bits >> (total - (y * W + x + 1) * B) & ((1 << B) - 1)
            row += bytes([255 * (p >> 2 & 1), 255 * (p >> 1 & 1), 255 * (p & 1)]) * k
        rows += (b"\0" + row) * k
    ch = lambda t, b: struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b))
    Path(path).write_bytes(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", W * k, H * k, 8, 2, 0, 0, 0))
                           + ch(b"IDAT", zlib.compress(rows)) + ch(b"IEND", b""))
    print("Salvato", path)


async def log(w, secs="30", *_):
    end = time.time() + float(secs)
    while time.time() < end:
        if w.buf:
            print(bytes(w.buf).decode("latin-1"), end="", flush=True)
            w.buf.clear()
        await asyncio.sleep(0.1)


CMDS = {"info": info, "pair": pair, "backup": backup, "push": push, "trust": trust, "eval": evaluate, "shot": shot, "log": log, "font": font}


async def main():
    if len(sys.argv) < 2 or sys.argv[1] not in CMDS: sys.exit(__doc__)
    async with Watch() as w:
        await CMDS[sys.argv[1]](w, *sys.argv[2:])

if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"): sys.stdout.reconfigure(encoding="utf-8")
    asyncio.run(main())
