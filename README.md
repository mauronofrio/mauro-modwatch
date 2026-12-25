# Mauro ModWatch

Orologio modulare per Bangle.js 2, in stile Amazfit Bip: quadranti, notifiche con emoji, chiamate, musica, meteo, timer, sveglie, cardio, sonno, allenamento GPS, in 5 lingue e con il carattere a scelta.

Le scelte fatte (e quelle scartate) sono in [docs/decisioni.md](docs/decisioni.md).

## Schermate

Dall'orologio virtuale ([bangle-emulator](https://github.com/mauronofrio/bangle-emulator)), in inglese. Quadranti Digitale, Anelli, Blu e Analogico:

<p>
<img src="docs/img/face-digital.png" width="176" alt="Quadrante Digitale">
<img src="docs/img/face-rings.png" width="176" alt="Quadrante Anelli">
<img src="docs/img/face-blue.png" width="176" alt="Quadrante Blu">
<img src="docs/img/face-analog.png" width="176" alt="Quadrante Analogico">
</p>

Notifica, chiamata, musica, meteo, passi, battito e lista delle app:

<p>
<img src="docs/img/notification.png" width="176" alt="Notifica">
<img src="docs/img/call.png" width="176" alt="Chiamata">
<img src="docs/img/music.png" width="176" alt="Musica">
<img src="docs/img/weather.png" width="176" alt="Meteo">
</p>
<p>
<img src="docs/img/steps.png" width="176" alt="Passi">
<img src="docs/img/heart.png" width="176" alt="Battito">
<img src="docs/img/apps.png" width="176" alt="Lista delle app">
</p>

Luminosità e risparmio energetico:

<p>
<img src="docs/img/brightness.png" width="176" alt="Luminosità">
<img src="docs/img/power-saving.png" width="176" alt="Risparmio energetico">
</p>

## Batteria

Senza rinunciare a niente, il Bluetooth va piano quando non serve (veloce solo dopo il collegamento e durante i trasferimenti) e ogni minuto si ridisegna solo la parte del quadrante che è cambiata.

- **Luminosità**: una sola, dal 5 al 100%, con anteprima mentre la si sceglie (Impostazioni → Schermo, o le funzioni rapide). Lo schermo si legge con la luce del sole: la luce serve solo al buio.
- **Risparmio energetico**: spento di serie, si accende da Impostazioni o dalle funzioni rapide. Ogni voce si può togliere: luce per 5 secondi, luce dimezzata, notifiche senza luce, solo satelliti GPS negli allenamenti, Bluetooth più lento (le notifiche possono arrivare con un attimo di ritardo).

| Cartella | Contenuto |
| --- | --- |
| `src/` | L'app dell'orologio, un file per modulo, uniti in ordine numerico |
| `web/` | Editor di quadranti e lingue: si collega all'orologio via Bluetooth |
| `assets/` | Icone delle app (`tools/icons.mjs`) e font a pixel (`tools/fonts.py`) |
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
.venv/Scripts/python tools/watch.py font tondo       mette un font sull'orologio (o un file .bin; serie = quello di serie)
npm run emu                                          orologio virtuale su http://localhost:8090
npx bangle-emulator push | eval | screenshot | tap | swipe   come watch.py, sull'orologio virtuale
npm test                                             controlli automatici
npm run editor                                       editor su http://localhost:8080
```

L'orologio accetta un solo collegamento Bluetooth alla volta. L'editor funziona con Chrome su Android e su PC; Safari su iPhone non ha il Web Bluetooth.

Sull'orologio servono le app **Scheduler** (sveglie e timer) e **Health** (passi, battito e sonno registrati ogni 10 minuti), già presenti di serie. L'orologio mostra solo oggi e la notte passata: lo storico lo conserva e lo mostra l'app per Android, che chiede i dati ogni 20 minuti (fino a 7 giorni indietro).

Font ed emoji: l'app del telefono scrive sull'orologio un solo font alla volta (file `mwfont.*`), scelto tra quelli della versione pubblicata (`assets/fonts/`) o caricato dal telefono (TTF/OTF convertito dall'app, o un pacchetto .bin); senza, ModWatch usa il carattere Vector. Il font vale per testi, menu e quadranti, tranne le cifre a segmenti (`f: "lcd"`, quadrante Digitale) che disegna il quadrante. Le emoji le disegna il telefono e le manda come piccole immagini (file `mwe.*`), che l'orologio inserisce nel testo.

`web/engine.js` è generato da `src/`: l'anteprima dell'editor usa lo stesso codice di disegno dell'orologio.

## Com'è organizzata l'app

- **Schermate**: si cambiano solo con `screen(nome, opzioni)` in `src/28-screen.js`. `close` spegne ciò che la schermata ha acceso, `stay` la lascia quando lo schermo si blocca, `busy` impedisce di interromperla, `awake` la tiene sbloccata per un certo tempo.
- **Pagine e app**: ogni modulo registra la sua pagina in `PAGES` (`src/29-pages.js`), le app sono in `APPDEF` (`src/68-apps.js`). Ordine e posizione (a tutto schermo, scorrendo dal quadrante, o nella lista App) li sceglie il telefono (`cfg.menu`, `menuInfo()`/`menuSet()`); di serie è `MENU_DEF`. Una pagina o app nuova va aggiunta anche lì.
- **Messaggi del telefono**: ogni modulo registra i suoi in `PHONE` (`src/35-phone.js`).
- **Impostazioni**: i valori di partenza sono in `defaults()` (`src/00-config.js`). Si salvano solo quelli cambiati; se cambia il formato si aumenta `CFGV` e si aggiunge un passo in `migrate()`.
- **Quadrante**: `drawClock()` lo ridisegna tutto, `updateClock()` solo le zone cambiate (`src/40-clock.js`). Un tipo di elemento nuovo va aggiunto anche a `itemState()` (da cosa dipende il suo aspetto) e a `itemBox()` (il rettangolo che occupa).
- **Consumi**: la velocità del Bluetooth si gestisce in `src/35-phone.js`; chi manda molti dati chiama prima `mwFast()`. Le voci del risparmio energetico si leggono con `eco("nome")` (`src/42-light.js`).
- **Quadranti predefiniti**: per aggiungerne uno si aumenta `FACES_VER` e lo si elenca in `FACES_NEW` (`src/26-face-files.js`).
- **Carattere**: si imposta con `g.setFontMW(h)`, mai con `setFont("Vector", h)`: così usa il font scelto.
- **Versioni**: `package.json` dà il numero; un tag `vX.Y.Z` fa pubblicare a GitHub la versione con i file per l'app (`tools/release.mjs`: ModWatch, editor, font, `modwatch-release.json` con le impronte).

## Orologio virtuale

`npm run emu` avvia l'orologio virtuale del pacchetto [bangle-emulator](https://github.com/mauronofrio/bangle-emulator): il firmware vero del Bangle.js 2 sul PC, con la pagina su http://localhost:8090 (clic per toccare, trascinare per gli swipe, tasto a destra). Cosa installare, i pulsanti della pagina (notifica, chiamata, musica) e il punto di partenza sono in `bangle-emulator.config.mjs`: una copia dell'ultimo backup dell'orologio vero, senza i dati di salute, o le app di fabbrica se non ce ne sono. Lo stato resta in `build/emu-flash.bin` (`npm run emu -- --clean` per ripartire da zero).

`tests/firmware*.test.mjs` usano lo stesso emulatore: installano ModWatch su un orologio di fabbrica e aprono ogni pagina, app e menu, controllando che non compaiano errori.

## Un solo telefono

Il primo telefono che si collega diventa il proprietario. Gli altri dispositivi vengono scollegati subito e, se ModWatch è aperto, l'orologio chiede cosa fare: per accettarne uno nuovo si cancellano prima tutti i dati (impostazioni, notifiche, salute, tracciati, quadranti). Lo stesso si avvia da Impostazioni → Sistema → Cambia telefono.

I telefoni che cambiano indirizzo Bluetooth si riconoscono solo dopo l'abbinamento, che l'orologio richiede al primo collegamento: finché non lo si accetta, l'orologio resta aperto a chiunque. I computer autorizzati con `trust` restano validi anche dopo il cambio di telefono.

### Codice di abbinamento

L'orologio accetta comandi solo da chi si è abbinato con il codice a 6 cifre che compare sul suo schermo: un dispositivo collegato ma non abbinato non può leggere né scrivere niente, e un abbinamento senza codice viene interrotto. Il collegamento è cifrato.

- Telefono: al primo collegamento compare il codice sull'orologio, lo si digita sul telefono.
- Computer: `pair` lo abbina finché il blocco non è attivo (è il PC a scegliere il codice e a comunicarlo all'orologio). Con il blocco già attivo, lo si abbina da Impostazioni di Windows → Bluetooth → Aggiungi dispositivo, digitando il codice mostrato dall'orologio.
- Se nessuno riesce più a collegarsi: riavviare l'orologio tenendo premuto il tasto finché non riparte senza programmi. Il blocco si riattiva al riavvio successivo.

## App per il telefono

L'app Android è nel repository [mauro-modwatch-android](https://github.com/mauronofrio/mauro-modwatch-android): abbinamento, notifiche, chiamate, musica, meteo, installazione e aggiornamento di ModWatch, quadranti, lingua, carattere, ordine di pagine e app.

## Licenza

Doppia licenza: [GPL v3](LICENSE), gratuita, oppure una licenza commerciale per chi vuole rivenderlo senza gli obblighi della GPL. I dettagli, i contributi e il materiale di terzi sono in [COMMERCIAL.md](COMMERCIAL.md).
