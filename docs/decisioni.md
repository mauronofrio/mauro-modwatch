# Decisioni di Mauro ModWatch

Le scelte fatte per l'orologio (mauro-modwatch), l'app Android (mauro-modwatch-android) e l'orologio virtuale (bangle-emulator), con le alternative scartate e il perché. Aggiornato alla versione 1.9.0 dell'orologio.

## Progetto e repository

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Tre repository: `mauro-modwatch` (orologio), `mauro-modwatch-android` (app), `bangle-emulator` (orologio virtuale) | Tutto in uno | L'emulatore serve a chiunque sviluppi per Bangle.js 2; l'app ha tempi e strumenti suoi |
| Orologio e app: GPL v3 + licenza commerciale per chi vuole rivenderli | Solo GPL, MIT | Libero per tutti, ma chi lo rivende in un prodotto chiuso deve accordarsi con l'autore |
| Emulatore: MIT | GPL | Strumento di sviluppo: più è libero, più è usato |
| Commit solo a nome dell'autore | Firme o righe degli strumenti usati | Scelta dell'autore |
| Pubblicazione su GitHub solo quando l'autore lo chiede | Pubblicare a ogni modifica | Si prova prima sull'orologio vero |
| Documento personale del progetto e backup dell'orologio fuori dai repository (`.gitignore`) | — | Contengono dati personali e di salute |
| Cartella `personale/` esclusa dal repository | — | Materiale solo per uso privato (es. il font del Bip) |

## Orologio: collegamento e sicurezza

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Un solo telefono proprietario: il primo che si collega; gli altri scollegati subito | Orologio aperto a chiunque | Con il Bluetooth libero chiunque poteva collegarsi e dare comandi |
| Abbinamento con codice a 6 cifre mostrato dall'orologio, collegamento cifrato (`NRF.setSecurity` con display, mitm, bond, encryptUart) | Solo lista di indirizzi | Gli indirizzi dei telefoni cambiano e si possono imitare; il codice no |
| Cambiare telefono cancella tutti i dati | Cambio libero | Chi prende l'orologio non deve poter leggere i dati del proprietario |
| Computer autorizzati a parte (`trust`), validi anche dopo il cambio di telefono | — | Per lo sviluppo |
| Batteria con media e isteresi salvate (`modwatch.batt.json`) | Valore grezzo del firmware | La percentuale saltava di molti punti |
| La vecchia riconnessione rapida trasformata in opzione o tolta | Tenerla sempre | Codice non più necessario con l'app propria |
| Il telefono ricollega l'orologio appena è a portata (Companion Device Manager) | Riconnessione di Gadgetbridge | Gadgetbridge ci metteva fino a 2 minuti dopo l'accensione del Bluetooth |

## Orologio: funzioni

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Scelta del quadrante con anteprima | Solo elenco di nomi | Richiesta dell'autore |
| Pagina Informazioni con la versione | — | Sapere cosa è installato |
| Carta di credito (wallet) tolta dal menu | Lasciarla | Non utilizzabile |
| Risposte rapide ai messaggi tolte | Tenerle | Schermo troppo piccolo per usarle bene |
| Eliminare una notifica la cancella anche sul telefono (`DISMISS`), riconoscendola da ora e id | Solo dall'ora | Due notifiche nello stesso istante sparivano insieme |
| Chiamate: icona dell'app (WhatsApp, Telegram e le sue versioni, Instagram...) al posto del telefono | Icona unica | Si capisce subito da dove arriva |
| Il PC installa con CRC per file e riscrive solo ciò che cambia | Riscrivere tutto | Più veloce e verificato |
| Lingue: italiano di serie, inglese, spagnolo, francese, tedesco come pacchetto (`mwlang.json`) | Tutte le lingue nell'app | Occupa memoria solo quella scelta |
| "Trova l'orologio": vibra e accende lo schermo | "Fai suonare l'orologio" | Il Bangle.js 2 non ha altoparlante |

## Orologio: consumi

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Bluetooth fisso a un pacchetto ogni 200 ms, veloce solo dopo il collegamento e durante i trasferimenti | Velocità automatica del firmware | Dopo ogni messaggio il firmware resta veloce per oltre 2 minuti: era così il 38% del tempo |
| L'app aspetta che il collegamento sia veloce prima di installare | Partire subito | Per circa 30 secondi dopo un cambio il firmware ne rifiuta altri, e azzerare l'orologio ferma i tentativi: l'installazione passava da 30 secondi a 4 minuti |
| Lo stato dell'orologio parte ogni 20 minuti (o se cambia la batteria) e i dati di salute viaggiano subito dopo | Due giri separati | Meno risvegli della radio |
| Ogni minuto si ridisegnano solo le zone cambiate del quadrante | Tutto il quadrante | 318 ms invece di 463 (misurati sull'orologio), 199 se cambiano solo i passi |
| Una sola luminosità, scelta con anteprima | Una per il giorno e una per la sera | Lo schermo si legge con la luce del sole: se si accende la luce è perché si è al buio (scelta dell'autore) |
| "Risparmio energetico" spento di serie, con ogni voce attivabile a parte | Sempre attivo | Ogni voce toglie qualcosa: luce più breve e più bassa, notifiche senza luce, solo satelliti GPS, Bluetooth meno pronto |
| Campionamento del movimento lasciato com'è | Rallentarlo nel risparmio energetico | Rovinerebbe il conteggio dei passi e il sonno |

## Orologio: font, emoji, quadranti

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Un solo font sull'orologio alla volta, come le lingue; senza, il carattere Vector di serie | Più font installati | Memoria; la scelta si cambia dal telefono |
| Font a pixel convertiti da TTF con licenza OFL (Pixelify Sans, Nunito, Barlow Condensed, Atkinson Hyperlegible) con nomi diversi dagli originali | Font senza licenza | Si possono ridistribuire; la OFL chiede nomi diversi per le versioni modificate |
| Proporzioni dei font uguali a Vector (cifre al 73% dell'altezza, linea di base al 78%) | Altezza piena | Quadranti e menu restano impaginati con qualsiasi font |
| Font nella memoria dei file (`mwfont.<h>`), letti con `setFontCustom` | In RAM | Non occupano RAM |
| Grandezze: testi 12–30 (caratteri 32–255), grandi 34–72 (32–127); tolta la 88 | Tutte le grandezze, 88 | Circa 150–210 KB per font; la 88 da sola pesava 50 KB |
| Font scritto in base64 dall'app (circa 40 s) | Testo con `\xNN` | Per dati binari il base64 è circa un terzo più lungo, il testo con escape fino a 4 volte |
| Il font del Bip **non** pubblicato | Metterlo nell'app | Il repository non ha licenza e i caratteri vengono dal font originale Huami: si usa solo in privato, caricato dal telefono |
| Font del Bip in versione normale | Versione grassetto | Il grassetto allargava i testi e creava problemi di spazio |
| Cifre grandi a segmenti disegnate dal quadrante (`f: "lcd"`), indipendenti dal font | Cifre squadrate dentro il font | Separare quadranti e font: il quadrante resta uguale qualunque font si scelga |
| Quadrante Digitale sul modello di quello del Bip, con icone e cifre disegnate da noi | Copiare le immagini del Bip | Sono materiale Huami |
| Il resto del quadrante (data, valori) segue il font scelto | Quadranti sempre con il carattere di serie, o scelta per quadrante | L'autore preferisce così |
| Emoji disegnate dal telefono con il suo font a colori, 16x16, 8 colori dello schermo + trasparente, senza retinatura e con colori più vivi | Retinatura, 15 colori con retinatura del firmware, set di emoji fisso sull'orologio | A 16 punti la retinatura le rende illeggibili; il telefono le ha tutte e aggiornate |
| Immagine salvata una volta (`mwe.<crc32>`), nel testo un segnaposto `\x01` + 8 cifre | Immagine dentro ogni messaggio | I messaggi salvati restano piccoli |
| Virgolette curve, puntini, lineette resi con i segni del latin-1 | Lasciarli | I font dell'orologio hanno solo il latin-1 |

## Orologio: pagine e app

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Elenco unico di pagine e app, ognuna a tutto schermo o nella lista, nell'ordine scelto | Ordine fisso | Richiesta dell'autore |
| Ordinamento dall'app del telefono | Dal menu dell'orologio | Più comodo su uno schermo grande |
| Impostazioni sempre ultime, lista App subito prima | Spostabili | Devono restare raggiungibili |

## Salute

| Decisione | Scartato | Perché |
| --- | --- | --- |
| L'orologio raccoglie, l'app conserva e mostra lo storico | Storico sull'orologio | Schermo piccolo, memoria poca |
| Blocchi da 10 minuti del sistema del Bangle (`health-AAAA-M.raw`), letti direttamente | Libreria `health` | Crea un oggetto per blocco: lenta |
| È il telefono a chiedere (`mwhealth`), all'arrivo e poi ogni 20 minuti; l'orologio non manda nulla da solo | Un messaggio ogni 10 minuti dall'orologio | Meno risvegli della radio; il telefono decide |
| Recupero fino a 7 giorni indietro | 30 giorni | Basta per qualche giorno senza telefono (scelta dell'autore) |
| I file di salute più vecchi del mese scorso si cancellano sull'orologio | Tenerli per sempre | Il telefono non li chiederebbe più; la memoria non si riempie |
| Sull'orologio solo il momento: passi di oggi ora per ora, battito attuale, notte appena passata | Anche i 7 giorni | Lo storico si guarda nell'app |
| Nell'app una sezione Salute con tre tab (Passi, Battito, Sonno), ognuno con Giorno, Mese, Anno | Una schermata unica con periodi | Scelta dell'autore |
| Database SQLite di Android, grafici disegnati dall'app | Room e una libreria di grafici; un file per mese | Nessuna dipendenza nuova, stile dell'app, interrogazioni semplici |
| Sonno calcolato dal telefono con le stesse regole dell'orologio | Regole nuove | Stessi numeri sull'orologio e nell'app |
| Storico di salute e obiettivo dei passi per orologio, come la sezione Salute | Un solo storico per tutti | Scelta dell'autore: ogni orologio ha i suoi dati |
| Backup per orologio in un file zip salvato dall'utente (impostazioni nell'app, salute, file di ModWatch sull'orologio) | Backup automatico di Android su Google Drive | I dati di salute non vanno nel cloud senza una scelta; per le app fuori dal Play Store il ripristino automatico non è garantito |
| Misura del battito (spenta, 5–60 minuti) e obiettivo dei passi (1.000–30.000) impostati anche dall'app | Solo dal menu dell'orologio | Più comodo |
| Health Connect | — | Più avanti, come opzione |

## App Android

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Play dall'orologio senza lettori aperti: parte quello scelto nell'app, o l'ultimo lettore di musica usato; se non si sa quale, l'orologio dice di sceglierlo | Tasto multimediale generico di Android | Android avviava un'app qualsiasi che sa parlare (un lettore di PDF); un filtro automatico non basta, perché si dichiarano tutte allo stesso modo |
| App propria, essenziale, solo per questo orologio | Continuare con Gadgetbridge | Riconnessione lenta, funzioni generiche |
| Kotlin + Jetpack Compose, app separate per Android e iPhone | Multipiattaforma (Flutter, KMP) | Notifiche, chiamate e Bluetooth in background sono molto diversi sui due sistemi |
| Protocollo di Gadgetbridge (`GB({...})`) capito leggendo il loro codice, poi riscritto da zero | Copiare il codice | Licenza e pulizia |
| Modulo `:core` in Kotlin puro con i test, `:app` Android | Tutto nell'app | La logica si prova sul PC |
| Fino a 2 orologi collegati insieme, impostazioni per orologio | Un solo orologio | Il telefono ne regge 2 |
| Notifica fissa del servizio disattivabile | Sempre visibile | Richiesta dell'autore |
| Notifiche: app più diffuse attive di serie, schede Tutte/Attive/Disattivate, attiva/disattiva tutte con conferma e vibrazione | Tutte spente | Funziona subito |
| Di serie solo con il telefono bloccato | Sempre | Se si usa il telefono, la notifica è già davanti |
| Chiamate telefoniche e delle app con interruttori separati | Un solo interruttore | Si vuole spesso l'una senza l'altra |
| Gruppi: nome del gruppo e di chi scrive | Solo il gruppo | Richiesta dell'autore |
| Installazione e aggiornamento di ModWatch dalle Releases di GitHub, verificati con SHA-256 e CRC | Copia dal PC, file nel repository | Aggiornamenti per tutti, file controllati |
| Installazione interrotta: l'orologio torna all'orologio di serie | Lasciarlo fermo | Non resta mai bloccato |
| Lingua e carattere nella sezione Mauro ModWatch | Sezione Orologio | Sono di ModWatch, non del Bangle |
| Editor dei quadranti nell'app solo per scegliere, mandare, eliminare | Anche modificare (scheda Modifica) | Inutile su telefono; un programma per PC servirà a crearli |
| Font caricati dal telefono (TTF/OTF convertiti dall'app, o pacchetti .bin), solo su quel telefono | Solo font pubblicati | Ognuno può usare i suoi, anche quelli che non si possono pubblicare |
| Play senza lettore aperto: tasto multimediale all'ultimo lettore usato | Niente | Come fanno le cuffie |
| Meteo da Open-Meteo | Servizi con chiave | Gratuito, senza account |
| Icona: un orologio con una M sullo schermo; palette B (ambra su inchiostro), tema chiaro e scuro | M con orologio sopra | Scelta dell'autore |
| Margini 12 dp ai lati, 6 dp sopra, 8 dp tra le sezioni | Margini più larghi | Scelta dell'autore |
| APK firmato pubblicato da GitHub con la chiave dell'autore nei segreti | Chiave creata da altri | La chiave di firma deve restare solo dell'autore |
| App in 9 lingue (inglese di base, italiano, spagnolo, francese, tedesco, portoghese, russo, cinese, giapponese), scelta da Android anche solo per l'app | Solo italiano; anche arabo e hindi | Le più diffuse; arabo (da destra a sinistra) e hindi richiedono prove dedicate dell'interfaccia |
| Lingua dell'app scelta anche dalle impostazioni dell'app (da Android 13, con il sistema di Android) | Solo dalle impostazioni di Android | Pochi conoscono la voce di sistema |
| Per lo sviluppo: pausa e ripresa del collegamento con broadcast da adb | Spegnere il Bluetooth del telefono | Spegnerlo scollega anche gli altri dispositivi |

## Audit (dicembre 2026)

Quattro revisioni (sicurezza, orologio, app, strumenti) e le correzioni che ne sono seguite.

| Decisione | Scartato | Perché |
| --- | --- | --- |
| Byte nullo e caratteri di controllo tolti dai testi, sul telefono e sull'orologio | Fidarsi dei testi | Un byte nullo diventava l'inizio di un'immagine e poteva bloccare l'orologio |
| Pacchetti di font: solo file `mwfont.*` | Scrivere ogni file del pacchetto | Un font preso da internet poteva scrivere il codice di avvio e togliere il blocco |
| Il minuto si riprogramma prima di disegnare; ogni pagina disegnata con try | — | Un errore fermava l'ora per sempre |
| Font incompleto ignorato all'avvio (torna Vector) | — | Una scrittura interrotta rompeva quasi tutte le schermate |
| Emoji: al massimo 30 per testo, 20 diverse; sull'orologio oltre 150 immagini restano solo quelle dei messaggi | Nessun limite | Un messaggio costruito apposta poteva riempire la memoria |
| L'app rimanda l'immagine di un'emoji con ogni messaggio | Ricordare quali emoji ha già l'orologio | Con la pulizia sull'orologio le immagini possono sparire: rimandarle è più semplice e sempre giusto |
| Grandezze grandi dei font con gli accenti fino alla 48; dalla 56 solo ° | Tutti gli accenti ovunque | Tutti raddoppiavano il peso (fino a 400 KB) |
| Coda dei comandi che sopravvive alle disconnessioni (al massimo 200, si perde solo quello a metà) | Svuotarla a ogni tentativo fallito | Le notifiche mandate con l'orologio lontano andavano perse |
| Richieste dell'orologio eseguite sul thread principale | Sul thread del Bluetooth | Possibile chiusura dell'app per modifiche contemporanee |
| Lavori lunghi (installazione, carattere, lingua) fuori dalle schermate, uno alla volta per orologio, file verificati con CRC | Legati alla schermata | Uscendo o ruotando il telefono si interrompevano a metà |
| Tentativi di collegamento sempre più distanziati (fino a 1 minuto), subito quando l'orologio torna a portata o si riaccende il Bluetooth | Ogni 2 secondi | Consumo di batteria con l'orologio lontano |
| Scritture Bluetooth con conferma | Senza conferma (circa il doppio più veloci) | Più sicure; da rivalutare con prove sull'orologio |
| Manifest e download controllati: nomi di file semplici, dimensioni massime, file in cache verificati di nuovo | — | Un manifest malevolo poteva scrivere fuori dalla cartella |
| Emulatore: comandi solo dalla sua pagina e dalla riga di comando | Server aperto a ogni pagina del browser | Un sito qualsiasi poteva comandarlo o farlo bloccare |
| Pubblicazione su GitHub in due fasi (controlli senza permessi, poi pubblicazione), azioni fissate a un commit | Un solo passo con permesso di scrittura | Meno danni se una dipendenza fosse compromessa |
| R8 (riduzione dell'APK) spento | Acceso | Servono regole per kotlinx.serialization: da fare con calma e provare |
| Proprietario adottato al collegamento | Solo dopo l'abbinamento con codice | Rischio basso (fastidio, non accesso); cambiarlo senza prove sull'orologio potrebbe chiudere fuori il telefono |

## Da fare

- Firma del manifest delle versioni con una chiave dell'autore (protegge da un account GitHub compromesso).
- Health Connect (opzione), sveglie dall'app, calendario.
- Programma per PC per creare i quadranti.
- App per iPhone.
