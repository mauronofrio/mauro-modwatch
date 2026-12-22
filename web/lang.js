// Lingue per l'orologio. Ogni riga: italiano|inglese|spagnolo|francese|tedesco
const LANGS = [["it", "Italiano"], ["en", "English"], ["es", "Español"], ["fr", "Français"], ["de", "Deutsch"]];
const DAYS = { en: "Sun Mon Tue Wed Thu Fri Sat", es: "Dom Lun Mar Mié Jue Vie Sáb", fr: "Dim Lun Mar Mer Jeu Ven Sam", de: "So Mo Di Mi Do Fr Sa" };
const MONTHS = { en: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec", es: "Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic",
  fr: "Jan Fév Mar Avr Mai Jun Jul Aoû Sep Oct Nov Déc", de: "Jan Feb Mär Apr Mai Jun Jul Aug Sep Okt Nov Dez" };
const TEXTS = `
Abbinamento|Pairing|Emparejamiento|Appairage|Kopplung
Abbinato. Altri telefoni non possono collegarsi.|Paired. Other phones cannot connect.|Vinculado. Otros móviles no pueden conectarse.|Associé. Les autres téléphones sont refusés.|Gekoppelt. Andere Handys werden abgewiesen.
Annulla?|Cancel it?|¿Anular?|Annuler ?|Abbrechen?
Abbinato|Paired|Vinculado|Associé|Gekoppelt
Batteria scarica|Low battery|Batería baja|Batterie faible|Akku schwach
CANCELLA|ERASE|BORRAR|EFFACER|LÖSCHEN
Cambia telefono|Change phone|Cambiar móvil|Changer de tél.|Handy wechseln
Cancella tutte?|Clear all?|¿Borrar todas?|Tout effacer ?|Alle löschen?
Cancellare tutto?|Erase everything?|¿Borrar todo?|Tout effacer ?|Alles löschen?
Cancello...|Erasing...|Borrando...|Effacement...|Lösche...
Come la sera|Same as evening|Como de noche|Comme le soir|Wie abends
Elimina allenamento|Delete workout|Borrar ejercicio|Supprimer sport|Training löschen
Elimina?|Delete?|¿Eliminar?|Supprimer ?|Löschen?
GPS spento|GPS off|GPS apagado|GPS éteint|GPS aus
Luce di giorno|Daytime light|Luz de día|Lumière de jour|Licht am Tag
Nessuno|None|Ninguno|Aucun|Keins
Nessuno abbinato: il primo che si collega diventa il tuo.|None paired: the first to connect becomes yours.|Ninguno: el primero que se conecte será el tuyo.|Aucun : le premier connecté sera le vôtre.|Keins: Das erste verbundene wird deins.
Nuovo telefono|New phone|Móvil nuevo|Nouveau tél.|Neues Handy
POSTICIPA 10'|SNOOZE 10'|POSPONER 10'|RAPPEL 10'|SCHLUMMERN 10'
Per collegarlo si cancellano prima tutti i dati dell'orologio|To connect it, all data on the watch is erased first|Para conectarlo se borran antes todos los datos|Pour le connecter, toutes les données sont d'abord effacées|Zum Verbinden werden erst alle Daten der Uhr gelöscht
Posticipata|Snoozed|Pospuesta|Reportée|Schlummert
Sveglia persa|Missed alarm|Alarma perdida|Alarme manquée|Wecker verpasst
Sì, cancella|Yes, erase|Sí, borrar|Oui, effacer|Ja, löschen
Spazio|Storage|Espacio|Stockage|Speicherplatz
Telefono|Phone|Móvil|Téléphone|Handy
A orari|On schedule|Con horario|Selon l'heure|Nach Zeitplan
Alle|Until|Hasta|Jusqu'à|Bis
CHIUDI|CLOSE|CERRAR|FERMER|ZU
Calcolo...|Working...|Calculando...|Calcul...|Berechne...
Chiamata|Call|Llamada|Appel|Anruf
Dalle|From|Desde|De|Von
Dati al telefono|Data to phone|Datos al móvil|Données au tél.|Daten ans Handy
FERMA|STOP|PARAR|STOP|STOPP
Indossalo mentre dormi|Wear it while you sleep|Llévalo al dormir|Portez-la la nuit|Beim Schlafen tragen
Leggero|Light|Ligero|Léger|Leicht
Manca l'app Health|Health app missing|Falta la app Health|App Health absente|Health-App fehlt
Media di 7 giorni|7-day average|Media de 7 días|Moyenne 7 jours|7-Tage-Schnitt
Media di oggi|Today's average|Media de hoy|Moyenne du jour|Schnitt heute
Muoviti un po'|Time to move|Muévete un poco|Bougez un peu|Beweg dich
Musica|Music|Música|Musique|Musik
Nessun brano|No track|Sin canción|Aucun titre|Kein Titel
Nessun dato per stanotte|No data for last night|Sin datos de anoche|Pas de données|Keine Daten
Obiettivo passi|Step goal|Meta de pasos|Objectif de pas|Schrittziel
Obiettivo raggiunto!|Goal reached!|¡Meta lograda!|Objectif atteint !|Ziel erreicht!
OK|OK|OK|OK|OK
Oggi|Today|Hoy|Aujourd'hui|Heute
Orologio|Watch|Reloj|Montre|Uhr
Profondo|Deep|Profundo|Profond|Tief
Promemoria|Reminders|Recordatorios|Rappels|Erinnerungen
Prossimi giorni|Next days|Próximos días|Prochains jours|Nächste Tage
RIFIUTA|REJECT|RECHAZAR|REFUSER|ABLEHNEN
SILENZIA|MUTE|SILENCIO|MUET|STUMM
Sconosciuto|Unknown|Desconocido|Inconnu|Unbekannt
Sei fermo da un'ora|You've been still for an hour|Llevas una hora quieto|Une heure sans bouger|Eine Stunde ohne Bewegung
Sempre|Always|Siempre|Toujours|Immer
Sonno|Sleep|Sueño|Sommeil|Schlaf
Sono qui!|I'm here!|¡Estoy aquí!|Je suis là !|Hier bin ich!
Sta suonando|It's ringing|Está sonando|Il sonne|Es klingelt
Sveglio|Awake|Despierto|Éveillé|Wach
Telefono non collegato|Phone not connected|Móvil no conectado|Téléphone déconnecté|Handy nicht verbunden
Tocca qui: storico|Tap here: history|Toca aquí: historial|Touchez : historique|Hier tippen: Verlauf
Tocca: 7 giorni|Tap: 7 days|Toca: 7 días|Toucher : 7 jours|Tippen: 7 Tage
Tocca: oggi|Tap: today|Toca: hoy|Toucher : ce jour|Tippen: heute
Tocca: prossimi giorni|Tap: next days|Toca: próximos días|Toucher : prévisions|Tippen: nächste Tage
Tocca: storico|Tap: history|Toca: historial|Toucher : historique|Tippen: Verlauf
Trova|Find|Buscar|Trouver|Suchen
Trova telefono|Find phone|Buscar móvil|Trouver le tél.|Handy suchen
Un'ora da fermo|Still for an hour|Una hora quieto|Une heure immobile|Stunde ohne Bewegung
Volume|Volume|Volumen|Volume|Lautstärke
passi oggi|steps today|pasos hoy|pas ce jour|Schritte heute
+ Nuova sveglia|+ New alarm|+ Nueva alarma|+ Nouvelle alarme|+ Neuer Wecker
12 ore|12-hour|12 horas|12 heures|12 Stunden
24 ore|24-hour|24 horas|24 heures|24 Stunden
AVVIA|START|INICIAR|LANCER|START
AZZERA|RESET|BORRAR|EFFACER|RESET
GPS ok|GPS ok|GPS ok|GPS ok|GPS ok
GIRO|LAP|VUELTA|TOUR|RUNDE
IN PAUSA|PAUSED|EN PAUSA|EN PAUSE|PAUSIERT
META|GOAL|META|BUT|ZIEL
PAUSA|PAUSE|PAUSA|PAUSE|PAUSE
RIPRENDI|RESUME|SEGUIR|REPRENDRE|WEITER
STOP|STOP|PARAR|STOP|STOPP
Accendi al polso|Raise to wake|Girar para ver|Lever pour voir|Heben zum Wecken
Accendi lo schermo|Light up screen|Encender pantalla|Allumer l'écran|Bildschirm an
Aggiornato|Updated|Actualizado|Mis à jour|Stand
Allenamento|Workout|Ejercicio|Sport|Training
Allenamento GPS|GPS workout|Ejercicio GPS|Sport GPS|GPS-Training
App|Apps|Apps|Apps|Apps
App del Bangle|Bangle apps|Apps del Bangle|Apps du Bangle|Bangle-Apps
Arriva dal telefono|Comes from the phone|Llega del móvil|Vient du téléphone|Kommt vom Handy
Aspetto|Appearance|Aspecto|Apparence|Aussehen
Attiva|Enabled|Activa|Active|Aktiv
Attivo|Enabled|Activo|Actif|Aktiv
Avvicina al POS|Hold near reader|Acerca al TPV|Approchez du TPE|Ans Terminal halten
Avvio automatico|Start on boot|Inicio automático|Démarrage auto|Autostart
Azioni|Actions|Acciones|Actions|Aktionen
Batteria|Battery|Batería|Batterie|Akku
Battito|Heart rate|Pulso|Pouls|Puls
Battito medio|Average HR|Pulso medio|Pouls moyen|Mittlerer Puls
Bici|Cycling|Bici|Vélo|Rad
Bloccato|Locked|Bloqueado|Bloqué|Gesperrt
Bloccato: sblocca dal telefono|Locked: unlock on phone|Bloqueado: usa el móvil|Bloqué : voir téléphone|Gesperrt: am Handy lösen
Blu|Blue|Azul|Bleu|Blau
CARTA DEMO|DEMO CARD|TARJETA DEMO|CARTE DEMO|DEMO-KARTE
Camminata|Walking|Caminata|Marche|Gehen
Cancella tutte|Clear all|Borrar todas|Tout effacer|Alle löschen
Cardio|Heart rate|Pulso|Cardio|Puls
Cerco GPS...|Searching GPS...|Buscando GPS...|Recherche GPS...|Suche GPS...
Chiaro|Light|Claro|Clair|Hell
Ciano|Cyan|Cian|Cyan|Cyan
Colore|Color|Color|Couleur|Farbe
Corsa|Running|Carrera|Course|Laufen
Crono|Stopwatch|Crono|Chrono|Stoppuhr
Cronometro|Stopwatch|Cronómetro|Chronomètre|Stoppuhr
Da conservare|Keep|Conservar|À garder|Behalten
Dal telefono|From phone|Del móvil|Du téléphone|Vom Handy
Demo completata|Demo complete|Demo completada|Démo terminée|Demo beendet
Dettaglio|Details|Detalle|Détail|Details
Durata|Duration|Duración|Durée|Dauer
Elimina|Delete|Eliminar|Supprimer|Löschen
Energia|Power|Energía|Énergie|Energie
Errato. Tentativi rimasti:|Wrong. Tries left:|Error. Intentos:|Erreur. Essais :|Falsch. Versuche:
Ferma timer|Stop timer|Parar timer|Arrêter minuteur|Timer stoppen
Formato|Format|Formato|Format|Format
Forte|Strong|Fuerte|Fort|Stark
Fuso orario|Time zone|Zona horaria|Fuseau|Zeitzone
Giallo|Yellow|Amarillo|Jaune|Gelb
Giro|Lap|Vuelta|Tour|Runde
Impostazioni|Settings|Ajustes|Réglages|Einstellungen
In uso|In use|En uso|Utilisé|Actif
In uso:|In use:|En uso:|Utilisé :|In Betrieb:
Info|About|Info|À propos|Info
Inseriscilo sul telefono|Enter it on your phone|Introdúcelo en el móvil|Saisissez-le sur le téléphone|Am Handy eingeben
Inserisci il codice|Enter your code|Introduce el código|Entrez le code|Code eingeben
Italia|Italy|Italia|Italie|Italien
Ignora|Ignore|Ignorar|Ignorer|Ignorieren
Lette sul telefono|Read on phone|Leídas en el móvil|Lues au téléphone|Am Handy gelesen
Rimuovi|Remove|Quitar|Retirer|Entfernen
Segna come lette|Mark as read|Marcar como leídas|Marquer lues|Als gelesen markieren
Lingua|Language|Idioma|Langue|Sprache
Luce accesa|Light stays on|Luz encendida|Durée lumière|Licht an für
Luminosità|Brightness|Brillo|Luminosité|Helligkeit
Lun-Ven|Mon-Fri|Lun-Vie|Lun-Ven|Mo-Fr
Lunghezza passo|Step length|Largo del paso|Longueur du pas|Schrittlänge
Magenta|Magenta|Magenta|Magenta|Magenta
Manca lo Scheduler|Scheduler missing|Falta Scheduler|Scheduler absent|Scheduler fehlt
Versione|Version|Versión|Version|Version
Memoria|Memory|Memoria|Mémoire|Speicher
Meteo|Weather|Tiempo|Météo|Wetter
Minuti|Minutes|Minutos|Minutes|Minuten
Misura in corso...|Measuring...|Midiendo...|Mesure en cours...|Messung läuft...
Misura ogni|Measure every|Medir cada|Mesurer toutes|Messen alle
Moduli|Modules|Módulos|Modules|Module
Nessun allenamento|No workouts|Sin ejercicios|Aucun sport|Kein Training
Nessun dato meteo|No weather data|Sin datos del tiempo|Pas de météo|Keine Wetterdaten
Nessun pagamento reale:|No real payment:|Ningún pago real:|Aucun paiement réel :|Keine echte Zahlung:
Nessuna notifica|No notifications|Sin avisos|Aucune notif.|Keine Mitteilung
No|No|No|Non|Nein
Non disturbare|Do not disturb|No molestar|Ne pas déranger|Nicht stören
Normale|Normal|Normal|Normal|Normal
Notifica|Notification|Aviso|Notification|Mitteilung
Notifiche|Notifications|Avisos|Notifications|Mitteilungen
Obiettivo|Goal|Objetivo|Objectif|Ziel
Ogni giorno|Every day|Cada día|Chaque jour|Täglich
Ora|Hour|Hora|Heure|Stunde
Ora e lingua|Time & language|Hora e idioma|Heure et langue|Zeit & Sprache
Pagamenti (demo)|Payments (demo)|Pagos (demo)|Paiements (démo)|Zahlen (Demo)
Passi|Steps|Pasos|Pas|Schritte
Pausa|Pause|Pausa|Pause|Pause
Portafoglio|Wallet|Cartera|Portefeuille|Wallet
Quadrante|Watch face|Esfera|Cadran|Zifferblatt
Rapide|Quick|Rápidos|Rapide|Schnell
Riavvia|Restart|Reiniciar|Redémarrer|Neustart
Ripeti|Repeat|Repetir|Répéter|Wiederholen
Riprendi|Resume|Seguir|Reprendre|Fortsetzen
Rosso|Red|Rojo|Rouge|Rot
Salvato|Saved|Guardado|Enregistré|Gespeichert
Sbloccalo dall'app|Unlock it in the app|Desbloquea en la app|Débloquez dans l'app|In der App entsperren
Schermo|Display|Pantalla|Écran|Bildschirm
Scuro|Dark|Oscuro|Sombre|Dunkel
Si cambia dal telefono|Change it on your phone|Se cambia en el móvil|À changer sur le téléphone|Am Handy ändern
Sistema|System|Sistema|Système|System
Sport|Workout|Deporte|Sport|Sport
Storico|History|Historial|Historique|Verlauf
Sveglia|Alarm|Alarma|Alarme|Wecker
Sveglie|Alarms|Alarmas|Alarmes|Wecker
Sì|Yes|Sí|Oui|Ja
Tasto|Button|Botón|Bouton|Taste
Tasto: menu|Button: menu|Botón: menú|Bouton : menu|Taste: Menü
Tasto: quadrante|Button: watch face|Botón: esfera|Bouton : cadran|Taste: Zifferblatt
Tasto: spegni|Button: stop|Botón: apagar|Bouton : arrêter|Taste: aus
Tema|Theme|Tema|Thème|Design
Tempo scaduto!|Time's up!|¡Tiempo!|C'est fini !|Zeit um!
Termina e salva|Finish and save|Terminar y guardar|Finir et garder|Beenden, sichern
Timer|Timer|Timer|Minuteur|Timer
Timer 5 minuti|5-minute timer|Timer 5 minutos|Minuteur 5 min|Timer 5 Minuten
Timer sul quadrante|Timer on face|Timer en esfera|Minuteur au cadran|Timer anzeigen
Tocca e inserisci il codice|Tap and enter your code|Toca y pon el código|Touchez, puis le code|Tippen, dann Code
Tocca per aprire|Tap to open|Toca para abrir|Touchez pour ouvrir|Zum Öffnen tippen
Tocca per scegliere|Tap to choose|Toca para elegir|Touchez pour choisir|Zum Wählen tippen
Tocca per misurare ora|Tap to measure now|Toca para medir|Touchez pour mesurer|Zum Messen tippen
Tocca per pagare (demo)|Tap to pay (demo)|Toca para pagar (demo)|Touchez : payer (démo)|Tippen: zahlen (Demo)
Torcia|Flashlight|Linterna|Lampe|Taschenlampe
Troppi codici errati.|Too many wrong codes.|Demasiados errores.|Trop d'erreurs.|Zu viele Fehler.
Umidità|Humidity|Humedad|Humidité|Feuchte
Una volta|Once|Una vez|Une fois|Einmal
Vento|Wind|Viento|Vent|Wind
Verde|Green|Verde|Vert|Grün
Vibra all'arrivo|Vibrate on arrival|Vibrar al llegar|Vibrer à l'arrivée|Bei Eingang vibrieren
Vibrazione|Vibration|Vibración|Vibration|Vibration
Weekend|Weekend|Fin de semana|Week-end|Wochenende
cardio ogni|heart rate every|pulso cada|pouls toutes|Puls alle
cronometro attivo|stopwatch running|crono activo|chrono actif|Stoppuhr läuft
il Bangle.js 2 non ha NFC.|Bangle.js 2 has no NFC.|el Bangle.js 2 no tiene NFC|Bangle.js 2 sans NFC.|Bangle.js 2 hat kein NFC.
in carica|charging|cargando|en charge|lädt
niente|nothing|nada|rien|nichts
obiettivo|goal|objetivo|objectif|Ziel
sul telefono.|on your phone.|en el móvil.|du téléphone.|auf dem Handy.
timer attivo|timer running|timer activo|minuteur actif|Timer läuft`.trim().split("\n").map(r => r.split("|"));

// Pacchetto da scrivere sull'orologio. null = italiano, già incluso nell'app
function languagePack(id) {
  const n = LANGS.findIndex(l => l[0] == id);
  if (n < 1) return null;
  const s = {};
  for (const r of TEXTS) if (r[n] != r[0]) s[r[0]] = r[n];
  return { id, name: LANGS[n][1], days: DAYS[id].split(" "), months: MONTHS[id].split(" "), s };
}
