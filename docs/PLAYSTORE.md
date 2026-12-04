# Genesi su Google Play

Tutto quello che serve per pubblicare `it.genesi.gioco` su Google Play: come si costruisce il bundle, la chiave di
caricamento, i testi della scheda, le risposte ai moduli e i passi che restano da fare nella Play Console.

## Requisiti verificati (2 dicembre 2026)

- Dal 31 agosto 2026 le app nuove e gli aggiornamenti devono avere target API 36 (Android 16).
  Fonte: https://developer.android.com/google/play/requirements/target-sdk
- Le app nuove si caricano come Android App Bundle (`.aab`), non come APK.
- Serve un'informativa sulla privacy anche se l'app non raccoglie dati, e il modulo "Sicurezza dei dati" va compilato
  comunque. Fonte: https://support.google.com/googleplay/android-developer/answer/10787469
- Grafica: icona 512×512 PNG a 32 bit con alfa (max 1024 KB); grafica in evidenza 1024×500 JPEG o PNG a 24 bit senza
  alfa; da 2 a 8 screenshot per telefono, PNG o JPEG, lato tra 320 e 3840 px; per essere promosso un gioco ne vuole
  almeno 3 verticali 9:16 da 1080×1920. Fonte: https://support.google.com/googleplay/android-developer/answer/9866151
- Pagine 16 KB: riguardano solo le librerie native; Genesi non ne ha.

## Build

```
tools/build-aab.sh      # dist/Genesi.aab per Google Play (firma: chiave di caricamento)
./build.sh              # dist/Genesi.apk da installare a mano (firma: android/genesi.keystore)
```

`tools/build-aab.sh` lancia `build.sh` (risorse, Java, dex), poi:

1. `aapt2 link --proto-format` con lo stesso manifest e gli stessi asset;
2. compone il modulo base (`manifest/AndroidManifest.xml`, `dex/classes.dex`, `res/`, `assets/`, `resources.pb`);
3. `bundletool build-bundle` (1.18.3, in `/root/android-sdk/bundletool/`);
4. firma con `jarsigner` e la chiave di caricamento, poi `jarsigner -verify` e `bundletool validate`.

Strumenti: platform `android-36`, build-tools `36.1.0`. minSdk 24, targetSdk e compileSdk 36. Versione 1.8.2
(versionCode 15). Ogni aggiornamento su Play deve aumentare `android:versionCode` in `android/AndroidManifest.xml`.

Per provare il bundle senza Play:

```
java -jar /root/android-sdk/bundletool/bundletool-all-1.18.3.jar build-apks --bundle=dist/Genesi.aab \
  --output=/tmp/genesi.apks --mode=universal
```

## Chiave di caricamento

- Keystore: `android/upload.keystore` (PKCS12, alias `upload`, RSA 4096, valida fino al 2054).
- Password: unica riga di `android/upload-key.txt` (permessi 600). La stessa password vale per il keystore e per la
  chiave. Non metterla in repository, zip o chat.
- Impronta SHA-256 del certificato:
  `D7:BA:AF:D5:A6:FE:4D:B5:B2:DF:B9:80:1F:8A:D3:1A:E7:0F:A6:F4:65:4F:D7:F1:84:1B:70:4F:EF:2D:A2:9F`
- Con la firma delle app di Google Play (predefinita per le app nuove) Google tiene la chiave di firma vera; questa
  serve solo a caricare. Se la perdi, la chiave di caricamento si può reimpostare dalla Play Console. Fai comunque una
  copia di `upload.keystore` e `upload-key.txt` in un posto sicuro, separati.
- Entrambi i file sono in `.gitignore`.

L'APK installato a mano (`dist/Genesi.apk`, chiave `genesi.keystore`) e quello da Play hanno firme diverse: chi ha la
versione installata a mano deve disinstallarla prima di installare quella di Play. Il salvataggio si porta con il
codice di esportazione del gioco (Altro).

## Cosa cambia con target 36

- Edge-to-edge obbligatorio (Android 15+): la finestra va sotto barre e notch. `MainActivity` mette la WebView in un
  riquadro che si scosta dalle parti visibili delle barre di sistema e dal notch, quindi il gioco resta dove era con
  target 34. Il CSS usa già `env(safe-area-inset-*)` per la web app.
- Indietro predittivo (Android 16): `onBackPressed` non viene più chiamato. Il tasto indietro passa da un
  `OnBackInvokedCallback` (Android 13+, con `android:enableOnBackInvokedCallback="true"`) e da `onBackPressed` sotto
  Android 13; entrambi chiamano `window.onBackButton()` come prima.
- Schermi grandi (Android 16): l'orientamento verticale viene ignorato su schermi da 600 dp in su, tranne che per i
  giochi. Il manifest dichiara `android:appCategory="game"`, quindi resta verticale.

## Informativa sulla privacy

`docs/privacy.html`, italiano e inglese. La build della web app (`node webapp/build.js`) la copia in
`webapp/public/privacy.html`, quindi con GitHub Pages attivo l'indirizzo è
`https://<utente>.github.io/<repository>/privacy.html`. È l'URL da inserire nella Play Console.

Basi della dichiarazione, controllate nel codice:

- il manifest non chiede il permesso `INTERNET`: la WebView non può fare richieste di rete;
- in `web/js` non ci sono `fetch`, `XMLHttpRequest`, `WebSocket` né `sendBeacon`; gli indirizzi `https://` presenti
  sono solo testo dei crediti;
- `MainActivity` blocca ogni navigazione fuori da `file:///android_asset/`;
- i dati sono `localStorage` della WebView e `save.json` nella memoria privata dell'app (copia di sicurezza);
- il service worker (`webapp/src/sw.js`) esiste solo nella web app e mette in cache i file del gioco;
- unico permesso: `VIBRATE`, disattivabile nelle impostazioni del gioco;
- `allowBackup="true"`: il backup di Android sull'account Google dell'utente può includere il salvataggio.

## Sicurezza dei dati (Data safety)

| Domanda | Risposta |
|---|---|
| La tua app raccoglie o condivide uno dei tipi di dati utente richiesti? | **No** |
| (Le domande su crittografia ed eliminazione non compaiono dopo un "No") | |

Il modulo considera "raccolta" solo i dati che lasciano il dispositivo. Il backup di Android è un servizio del sistema
gestito da Google sull'account dell'utente, a cui lo sviluppatore non accede (deduzione: la pagina di aiuto non lo
nomina esplicitamente).

Altre dichiarazioni nella sezione "Contenuti dell'app":

- Annunci: **No, l'app non contiene annunci**.
- Accesso all'app: **Tutte le funzionalità sono disponibili senza restrizioni di accesso**.
- Pubblico di destinazione: consigliato **13 anni e oltre** (vedi sotto).
- App di notizie: No. App governativa: No. Funzionalità finanziarie: nessuna. App per la salute: No.
- ID pubblicità: **No** (nessun SDK, nessun permesso `AD_ID`).

## Classificazione dei contenuti (IARC)

Categoria: **Gioco**. Risposte consigliate al questionario:

| Tema | Risposta | Perché |
|---|---|---|
| Violenza | Sì, solo lieve e non realistica, verso animali | Simulazione dall'alto di catene alimentari: organismi stilizzati di pochi pixel inseguono e mangiano altri organismi; nell'era del genere Homo ci sono cacciatori stilizzati con lance (`sim.js`, `codex.js`: "Cacciatore"). Niente sangue, niente ferite mostrate, nessuna violenza tra persone. Le estinzioni sono raccontate come eventi geologici. |
| Paura / orrore | No | |
| Sessualità e nudità | No | "Sesso" compare solo come termine biologico (ricombinazione dei geni negli eucarioti). |
| Linguaggio volgare | No | |
| Droghe, alcol, tabacco | No | |
| Gioco d'azzardo, simulato o reale | No | Nessuna casualità a pagamento. |
| Contenuti generati dagli utenti, chat, interazione tra utenti | No | |
| Condivisione della posizione | No | |
| Acquisti digitali | No | |
| Contenuti non filtrati da Internet | No | |

Esito atteso (deduzione, decide il questionario): da PEGI 3 a PEGI 7, ESRB Everyone. Rispondere "No" alla violenza
sarebbe più comodo ma non del tutto vero, e una classificazione sbagliata può far rimuovere l'app: meglio dichiararla
lieve.

**Pubblico di destinazione**: il gioco è didattico e può piacere ai ragazzi, ma indicare anche fasce sotto i 13 anni
porta nelle regole "Famiglie" (requisiti in più e revisione più lunga). Scelta consigliata: **13-15, 16-17, 18+**, e
"No" alla domanda se la scheda possa attirare involontariamente i bambini, se è vero per la grafica. Se l'utente vuole il
pubblico dei bambini, il gioco già soddisfa la parte più pesante (niente dati, niente annunci), ma va letta la
normativa Famiglie prima di cambiare risposta.

## Scheda dello store

Il gioco è solo in italiano: la scheda inglese lo dice in chiaro.

### Italiano (lingua predefinita: it-IT)

**Titolo** (23/30): `Genesi: evoluzione idle`

**Descrizione breve** (71/80): `Dal brodo primordiale alle stelle: fai evolvere la vita. Tutto offline.`

**Descrizione completa**:

```
Quattro miliardi di anni di vita in un gioco: parti da poche molecole in un oceano caldo e accompagna l'evoluzione fino alla civiltà e oltre, tra le stelle.

GENESI è un gioco incrementale (idle) che racconta la storia vera della vita sulla Terra. Tocca per raccogliere energia, sblocca processi e organismi, e quando sei pronto premi EVOLVI per passare all'era successiva.

15 ERE
Brodo primordiale, Mondo a RNA, LUCA, procarioti, cellule complesse, pluricellulari, esplosione cambriana, pesci, conquista della terraferma, dinosauri, mammiferi, genere Homo, civiltà, futuro prossimo e futuro remoto.

UNA SIMULAZIONE VIVA
Ogni era è un mondo procedurale da esplorare: trascina la mappa, ingrandisci con due dita, guarda gli organismi nuotare, nutrirsi e riprodursi. Le generazioni si susseguono e i tratti cambiano davvero: dimensioni, velocità, sensi, dieta. Dal Cambriano compaiono i predatori.

STUDIA E SCOPRI
Tieni premuto su un organismo per studiarlo. Ogni scoperta ha la sua scheda con una foto vera, la spiegazione e una curiosità. L'enciclopedia raccoglie tutto quello che hai incontrato, con le date della scala dei tempi geologici.

ESTINZIONI E MUTAZIONI
Le grandi estinzioni arrivano come scelte da fare. Le mutazioni cambiano il modo di giocare. Con la Nuova Genesi ricominci con i Semi Cosmici e vai più veloce.

GIOCA COME VUOI
Il progresso continua anche mentre sei via. Puoi ridurre i lampeggi, ingrandire il testo e spegnere suoni e vibrazione.

NESSUN DATO, NESSUNA PUBBLICITÀ
Funziona senza Internet: l'app non ha nemmeno il permesso di connettersi. Niente pubblicità, niente acquisti, niente account. Il salvataggio resta sul tuo telefono.

Le immagini vengono da Wikimedia Commons con licenze libere; i crediti sono nel gioco.
```

### English (en-US)

**Title** (22/30): `Genesi: Evolution Idle`

**Short description** (77/80): `Evolve life from primordial soup to the stars. Offline, no ads. Italian only.`

**Full description**:

```
Four billion years of life in one game: start with a few molecules in a warm ocean and guide evolution all the way to civilization and beyond, out among the stars.

Note: the game is in Italian.

GENESI is an incremental (idle) game that tells the real story of life on Earth. Tap to gather energy, unlock processes and organisms, and when you are ready press EVOLVI to move on to the next era.

15 ERAS
Primordial soup, RNA world, LUCA, prokaryotes, complex cells, multicellular life, the Cambrian explosion, fishes, the move to land, dinosaurs, mammals, the genus Homo, civilization, the near future and the far future.

A LIVING SIMULATION
Every era is a procedural world to explore: drag the map, pinch to zoom, and watch organisms swim, feed and reproduce. Generations follow one another and traits really change: size, speed, senses, diet. Predators appear from the Cambrian on.

STUDY AND DISCOVER
Press and hold an organism to study it. Each discovery has its own card with a real photo, an explanation and a fun fact. The encyclopedia collects everything you have met, dated on the geologic time scale.

EXTINCTIONS AND MUTATIONS
Mass extinctions arrive as choices to make. Mutations change how you play. With a New Genesis you start over with Cosmic Seeds and go faster.

PLAY YOUR WAY
Progress continues while you are away. You can reduce flashing, enlarge text, and turn off sound and vibration.

NO DATA, NO ADS
It works without the Internet: the app does not even have permission to connect. No ads, no purchases, no account. Your save stays on your phone.

Images come from Wikimedia Commons under free licenses; credits are in the game.
```

### Altri campi

- Categoria: **Giochi → Simulazione** (in alternativa Educativi).
- Tag suggeriti: idle, simulazione, evoluzione, educativo, offline.
- Email di contatto: obbligatoria, la sceglie l'utente. L'informativa rimanda a questa email.
- Sito web: facoltativo (può essere la pagina GitHub Pages della web app).

## Grafica

Generata in `/tmp/claude-0/-root-gioco-genesi/8e7cb9a2-0d95-4699-ab26-2ae12b7b97dd/scratchpad/playstore/`
(cartella temporanea: copiala altrove prima di caricarla):

- `icon-512.png`: 512×512, PNG RGBA, dallo stesso disegno dell'icona Android (`webapp/icon.js`).
- `feature-graphic-it.png`, `feature-graphic-en.png`: 1024×500, PNG RGB senza alfa.
- `screenshot-01-brodo.png` … `screenshot-08-enciclopedia.png`: 8 screenshot 1080×1920 (9:16), PNG RGB, partita
  reale in Chromium con profilo Pixel 7: brodo primordiale, cellule complesse, Cambriano, dinosauri, genere Homo,
  civiltà, futuro remoto, enciclopedia.

## Passi che restano nella Play Console

1. Crea l'account sviluppatore (verifica dell'identità; se è un account personale nuovo, Google chiede un test chiuso
   prima della produzione, vedi il punto 9).
2. Crea l'app: nome "Genesi: evoluzione idle", lingua predefinita italiano, tipo **Gioco**, **Gratuita**.
3. Pubblica `privacy.html` con GitHub Pages (push del progetto, Pages su "GitHub Actions") e controlla che
   `https://<utente>.github.io/<repository>/privacy.html` si apra.
4. Contenuti dell'app: URL dell'informativa, Annunci (No), Accesso all'app, Classificazione dei contenuti (tabella
   sopra), Pubblico di destinazione, Sicurezza dei dati (No a tutto), ID pubblicità (No).
5. Scheda dello store principale: titolo, descrizioni, icona, grafica in evidenza, screenshot; aggiungi la traduzione
   inglese (en-US) con i suoi testi e la grafica `-en`. Categoria e email di contatto.
6. Paesi e regioni di distribuzione.
7. Firma delle app di Google Play: accetta la gestione da parte di Google (scelta predefinita).
8. Crea una release (test interno per una prova rapida) e carica `dist/Genesi.aab`. Installa dal link di test su un
   telefono vero e fai i controlli manuali qui sotto.
9. Account personali nuovi: test chiuso con almeno 12 tester per 14 giorni di fila prima di poter chiedere l'accesso
   alla produzione (verifica il numero esatto nella Console, Google lo ha già cambiato in passato).
10. Release di produzione e invio alla revisione.

## Controlli manuali su un telefono vero

Il server di build non ha la virtualizzazione (`/dev/kvm` assente), quindi l'emulatore Android 16 non gira e questi
punti non sono stati provati su un dispositivo:

- Android 15 o 16 con notch o foro della fotocamera: la barra in alto del gioco non finisce sotto il notch; con
  navigazione a 3 tasti, il pannello in basso non finisce sotto i tasti.
- Scorrendo dal bordo le barre compaiono sopra il gioco e spariscono da sole, senza spostare il gioco.
- Indietro (gesto e tasto) su Android 16: chiude finestre e schede come prima; dalla schermata principale esce
  dall'app.
- Indietro su Android 12 o più vecchio: stesso comportamento.
- Tablet o pieghevole aperto: il gioco resta verticale.
- Vibrazione, salvataggio dopo chiusura forzata, presentazione video al primo avvio.
