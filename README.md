# ModWatch

Orologio modulare per Bangle.js 2, in stile Amazfit Bip: quadranti, notifiche, timer, sveglie, cardio, allenamento GPS.

| Cartella | Contenuto |
| --- | --- |
| `src/` | L'app dell'orologio, un file per modulo, uniti in ordine numerico |
| `web/` | Editor di quadranti e lingue: si collega all'orologio via Bluetooth |
| `assets/` | Icone delle app, generate da `tools/icons.mjs` |
| `tools/` | Compilazione e invio all'orologio |
| `tests/` | Controlli automatici su traduzioni, quadranti e invio |

## Preparazione

```
npm install
python -m venv .venv
.venv/Scripts/python -m pip install -r tools/requirements.txt
```

## Uso

```
.venv/Scripts/python tools/watch.py push             compila, installa e avvia
.venv/Scripts/python tools/watch.py shot foto.png    cattura lo schermo
.venv/Scripts/python tools/watch.py trust            autorizza questo PC (da fare prima di abbinare il telefono)
.venv/Scripts/python tools/watch.py pair             abbina questo PC con un codice (prima di attivare il blocco)
.venv/Scripts/python tools/watch.py log 60           errori in diretta
.venv/Scripts/python tools/watch.py backup           copia i file dell'orologio
npm run emu                                          orologio virtuale su http://localhost:8090
node tools/emu.mjs push | eval | shot | tap | swipe  come watch.py, ma sull'orologio virtuale
npm test                                             controlli automatici
npm run editor                                       editor su http://localhost:8080
```

L'orologio accetta un solo collegamento Bluetooth alla volta. L'editor funziona con Chrome su Android e su PC; Safari su iPhone non ha il Web Bluetooth.

Sull'orologio servono le app **Scheduler** (sveglie e timer) e **Health** (storico e sonno), già presenti di serie.

`web/engine.js` è generato da `src/`: l'anteprima dell'editor usa lo stesso codice di disegno dell'orologio.

## Com'è organizzata l'app

- **Schermate**: si cambiano solo con `screen(nome, opzioni)` in `src/28-screen.js`. `close` spegne ciò che la schermata ha acceso, `stay` la lascia quando lo schermo si blocca, `busy` impedisce di interromperla, `awake` la tiene sbloccata per un certo tempo.
- **Pagine**: ogni modulo registra la sua in `PAGES` (`src/29-pages.js`).
- **Messaggi del telefono**: ogni modulo registra i suoi in `PHONE` (`src/35-phone.js`).
- **Impostazioni**: i valori di partenza sono in `defaults()` (`src/00-config.js`). Si salvano solo quelli cambiati; se cambia il formato si aumenta `CFGV` e si aggiunge un passo in `migrate()`.
- **Quadranti predefiniti**: per aggiungerne uno si aumenta `FACES_VER` e lo si elenca in `FACES_NEW` (`src/26-face-files.js`).

## Orologio virtuale

`npm run emu` fa girare sul PC il firmware vero del Bangle.js 2: è l'emulatore dell'IDE Espruino (Apache 2.0, [EspruinoWebIDE](https://github.com/espruino/EspruinoWebIDE)), scaricato al primo avvio in `tools/emu/` alla versione fissata in `tools/emu.mjs` e verificato con SHA-256. Parte da una copia dell'ultimo backup dell'orologio vero (senza i dati di salute), o dalle app di fabbrica se non ce ne sono, e ricorda il suo stato in `build/emu-flash.bin` (`serve --pulito` per ripartire da zero).

La pagina mostra lo schermo dal vivo: clic per toccare, trascinare per gli swipe, il tasto è sul lato destro; i pulsanti accanto fingono notifiche, chiamate e musica dal telefono. Non ha il Bluetooth: un piccolo file di avvio, installato solo lì, sostituisce le funzioni che mancano e tiene la batteria all'80%.

`tests/firmware*.test.mjs` usano lo stesso emulatore: installano ModWatch su un orologio di fabbrica e aprono ogni pagina, app e menu, controllando che non compaiano errori.

## Un solo telefono

Il primo telefono che si collega diventa il proprietario. Gli altri dispositivi vengono scollegati subito e, se ModWatch è aperto, l'orologio chiede cosa fare: per accettarne uno nuovo si cancellano prima tutti i dati (impostazioni, notifiche, salute, tracciati, quadranti). Lo stesso si avvia da Impostazioni → Sistema → Cambia telefono.

I telefoni che cambiano indirizzo Bluetooth si riconoscono solo dopo l'abbinamento, che l'orologio richiede al primo collegamento: finché non lo si accetta, l'orologio resta aperto a chiunque. I computer autorizzati con `trust` restano validi anche dopo il cambio di telefono.

### Codice di abbinamento

L'orologio accetta comandi solo da chi si è abbinato con il codice a 6 cifre che compare sul suo schermo: un dispositivo collegato ma non abbinato non può leggere né scrivere niente, e un abbinamento senza codice viene interrotto. Il collegamento è cifrato.

- Telefono: al primo collegamento compare il codice sull'orologio, lo si digita sul telefono.
- Computer: `pair` lo abbina finché il blocco non è attivo (è il PC a scegliere il codice e a comunicarlo all'orologio). Con il blocco già attivo, lo si abbina da Impostazioni di Windows → Bluetooth → Aggiungi dispositivo, digitando il codice mostrato dall'orologio.
- Se nessuno riesce più a collegarsi: riavviare l'orologio tenendo premuto il tasto finché non riparte senza programmi. Il blocco si riattiva al riavvio successivo.
