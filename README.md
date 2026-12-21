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
.venv/Scripts/python tools/watch.py log 60           errori in diretta
.venv/Scripts/python tools/watch.py backup           copia i file dell'orologio
npm test                                             controlli automatici
npm run editor                                       editor su http://localhost:8080
```

L'orologio accetta un solo collegamento Bluetooth alla volta. L'editor funziona con Chrome su Android e su PC; Safari su iPhone non ha il Web Bluetooth.

Sull'orologio servono le app **Scheduler** (sveglie e timer) e **Health** (storico e sonno), già presenti di serie.

`web/engine.js` è generato da `src/`: l'anteprima dell'editor usa lo stesso codice di disegno dell'orologio.
