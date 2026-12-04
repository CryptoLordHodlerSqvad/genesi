# GENESI

Gioco di simulazione evolutiva per Android, completamente offline: dal brodo primordiale (4,4 miliardi
di anni fa) alla civiltà galattica.

- `docs/RICERCA.md`: ricerca scientifica e di game design
- `docs/ROADMAP.md`: roadmap
- `web/`: il gioco (HTML5 Canvas + JavaScript, senza librerie)
  - `js/data.js`: ere, generatori, adattamenti, estinzioni, mutazioni (contenuti)
  - `js/game.js`: economia e logica (senza DOM, testabile in Node)
  - `js/sim.js`: simulazione evolutiva e grafica
  - `js/noise.js`: rumore simplex 2D per i mondi procedurali, estratto da [simplex-noise.js](https://github.com/jwagner/simplex-noise.js) 2.4.0 di Jonas Wagner (licenza MIT, testo nel file; basato sul codice di Stefan Gustavson). È anche nei crediti del gioco (Altro → Crediti)
  - `js/ui.js`: interfaccia e ciclo principale
  - `js/audio.js`: effetti sintetizzati con WebAudio e musica di sottofondo. Un solo AudioContext con due guadagni (effetti e musica, interruttori separati in Altro); per la musica è decodificato solo il brano dell'era sul palco, ripetuto tra `loopStart` e `loopEnd`, con 3,5 s di dissolvenza incrociata al cambio d'era. Si sospende quando la pagina è nascosta o l'app va in pausa, e tace mentre suona la presentazione (`Sfx.hold`)
  - `music/eraNN.m4a` e `js/music.js`: un loop di circa 90 s per era (AAC 64 kbps stereo, -20 LUFS) e il loro elenco con punti di loop e crediti, generati da `tools/music/build.js`
- `webapp/`: lo stesso gioco come web app installabile su iPhone e Android (PWA, offline), pubblicabile su GitHub Pages: vedi `webapp/README.md`
- `android/`: wrapper nativo (WebView, nessun permesso internet)
- `build.sh`: compila `dist/Genesi.apk` senza Gradle (servono JDK e Android SDK build-tools 36.1.0 + platform 36)
- `tools/build-aab.sh`: `dist/Genesi.aab` per Google Play, firmato con la chiave di caricamento; pubblicazione, informativa (`docs/privacy.html`) e testi della scheda in `docs/PLAYSTORE.md`
- `tools/balance.js`: simulatore di bilanciamento headless (`node tools/balance.js <tocchi/s> <bonus vita> [CG=1.07] [NEED=1]`): fallisce se la partita non finisce entro 9 ore simulate. Con `pace` stampa il ritmo dentro le ere (quanti secondi di produzione costa la prima unità di un traguardo appena scoperto, dopo quanto si arriva a 1, 10, 50 e 100). `NEED` sconta i traguardi sotto quota (1 = giocatore che guarda solo il rendimento)
- `tools/intro/make-intro.js`: rigenera la presentazione `web/intro.mp4` (60 s, 540×960, circa 3,2 MB con l'audio): un unico montaggio dal brodo primordiale alla galassia, disegnato in `tools/intro/film.js` fotogramma per fotogramma, con la colonna sonora di `tools/intro/soundtrack.js` (`node tools/intro/make-intro.js`, serve ffmpeg; `--audio` rifà solo la colonna sonora copiando il video identico; `--stills 1.5,20` per singoli fotogrammi)
- `tools/intro/soundtrack.js`: la colonna sonora della presentazione, solo dai brani CC0 delle ere: sei capitoli che entrano con le didascalie di `film.js` (dissolvenza di 2,5 s che finisce quando compare la didascalia), punto di partenza nel loop scelto per avere gli stessi accordi del brano che esce e un volume senza buchi, partenza piano, crescita verso il titolo e silenzio a 60 s; -19 LUFS, true peak sotto -1 dBFS, AAC 80 kbps stereo. Nel gioco parte con l'audio se il sistema lo permette, altrimenti muta con "🔇 Tocca per l'audio"; con "Musica" spenta resta muta
- `tools/pw/intro.js`: la presentazione parte al primo avvio, si salta, si chiude a fine video, si rivede da Altro e non ricompare con un salvataggio. Audio: il video ha la sua traccia, parte muto e si accende con un tocco dove l'audio senza gesto è rifiutato (con il suono dove è permesso), la musica dell'era tace durante la presentazione e torna dopo, con "Musica" spenta il video è muto
- `tools/fuzz.js`: fuzzer della logica (`node tools/fuzz.js <partite> <seme>`): azioni casuali, invarianti a ogni passo, prova che la partita si può sempre finire, round trip dei salvataggi, regole di sblocco (50 del precedente) ed evoluzione (100 di ognuno)
- Mondi procedurali (`js/sim.js`): ogni era è un mondo infinito e deterministico, che dipende solo dal seme della partita (`worldSeed` nel salvataggio; i salvataggi vecchi ne ricevono uno al caricamento). Un dito trascina la mappa, due dita o la rotella ingrandiscono, "◎ Centro" riporta a casa. Il fondale è dipinto a piastrelle con cache LRU e livelli di dettaglio per lo zoom; la simulazione gira solo nell'habitat attorno alla camera, fuori la vita dorme in regioni (procedurali, poi conservate) e da lontano diventa un segno di densità
- `tools/world.js`: mondi procedurali senza browser: stesso seme stesso mondo, esplorazione lunga con popolazione, regioni, bonus e costo limitati, sonno e risveglio, tocchi lontani e limiti di zoom (`node tools/world.js`)
- `tools/pw/world-perf.js`: tempo di disegno con CPU rallentata ×4 a zoom 1, 0,5, minimo, massimo (`max`, organismi in vettoriale) e mentre la mappa scorre, alternato con una versione di confronto (`node world-perf.js <url> [url di confronto] [ere] [viste]`)
- `tools/stability.js`: fotogrammi lenti (fino a 0,25 s, come su un telefono che rallenta o in WebKit) non devono far esplodere le catene di molecole: confronto con i 60 fps (`node tools/stability.js`)
- `tools/calm.js`: scene leggibili. Gli atomi in catena restano calmi (p95 sotto 80 px/s, prima ~400) e gli organismi non coprono più del 22% dello schermo in nessuna era, con 90 o 280 posti. Insediamenti e mondi colonizzati crescono in qualche minuto e arrivano al massimo del contatore (`node tools/calm.js`)
- `tools/facts/`: verifica dei fatti. `extract.js` elenca ogni testo che il giocatore legge con il suo indirizzo; `apply.js` applica un file di correzioni `{path, old, new}` solo se il testo originale è unico e poi controlla il risultato. `correzioni-2026-11.json` registra le correzioni della revisione di novembre 2026 con le fonti
- `tools/evolution.js`: evoluzione visibile senza browser: storia dei tratti (campioni, limite, salvataggio), tinta media circolare, mimetismo come meccanismo (stessa distanza, la preda del colore del fondale non si vede), specie come etichetta, arti che spingono e consumano (`node tools/evolution.js`)
- `tools/pw/closeup.js`, `tools/pw/painters.js`: forme degli organismi. Il primo ritaglia ingranditi gli individui dalla scena vera in più fotogrammi (con uno zoom, es. `2.5`, la camera ingrandisce e segue ogni individuo); il secondo disegna ogni piano corporeo, dieta e numero di parti in tutti i fotogrammi dell'animazione, con i limiti dello sprite e l'ombra
- `tools/pw/forms.js`: velocità e percezione si vedono nel corpo: per ogni piano e dieta conta i pixel che cambiano tra i livelli 0 e 2 e controlla che nessun livello esca dallo sprite (`node forms.js`)
- `tools/pw/atlas-perf.js`: misura il tempo di disegno degli organismi con la CPU rallentata, per scegliere quanti fotogrammi tenere nell'atlante degli sprite
- `tools/pw/heap.js`: partite lunghe. Fa girare alcune ere per minuti con tocchi e finestre e fallisce se la memoria JavaScript continua a crescere (`node tools/pw/heap.js <url> <cartella> [ere] [secondi]`)
- `tools/music/`: musica. `tracks.json` registra il brano di ogni era (titolo, autore, pagina, licenza e nota del copyright letta sulla pagina, tratto usato); `build.js` ritaglia i loop da sorgenti scaricati a mano (`loop.js`: giuntura senza salti, -20 LUFS, AAC) e scrive `web/music/` e `web/js/music.js`; `metrics.js` controlla loudness, picchi, giuntura e asprezza; `decode-check.js` verifica che Chromium e WebKit decodifichino come ffmpeg; `cpu.js` misura il costo in tempo reale
- Musica (tutta CC0 / pubblico dominio da OpenGameArt, nessuna attribuzione richiesta; è comunque nei crediti del gioco, Altro → Crediti). La colonna sonora della presentazione è un montaggio di sei di questi brani (Biolumina, Eyes of the Ocean, Eyes of the Ocean (dark alternate), Harmony in the Mists, Afternoon Nap, Lights at Night):
  - Brodo primordiale: "Biolumina" di Tsorthan Grove, https://opengameart.org/content/biolumina
  - Mondo a RNA: "Dryad's Dream" di Tsorthan Grove, https://opengameart.org/content/dryads-dream
  - DNA e LUCA: "Eyes of the Ocean (dark variation)" di Tsorthan Grove, https://opengameart.org/content/eyes-of-the-ocean
  - Regno dei procarioti: "Eyes of the Ocean" di Tsorthan Grove, https://opengameart.org/content/eyes-of-the-ocean
  - Cellule complesse: "Dreams of Utopian Clouds" di Tsorthan Grove, https://opengameart.org/content/dreams-of-utopian-clouds
  - Pluricellulari: "Blue Moon Beach (alternate)" di Tsorthan Grove, https://opengameart.org/content/blue-moon-beach
  - Esplosione cambriana: "Eyes of the Ocean (dark alternate)" di Tsorthan Grove, https://opengameart.org/content/eyes-of-the-ocean
  - Età dei pesci: "Midnight Sands" di Tsorthan Grove, https://opengameart.org/content/midnight-sands
  - Conquista della terraferma: "The Winged Forest" di Tsorthan Grove, https://opengameart.org/content/the-winged-forest
  - Era dei dinosauri: "Harmony in the Mists" di Tsorthan Grove, https://opengameart.org/content/harmony-in-the-mists
  - Età dei mammiferi: "Daydream (no rain)" di Tsorthan Grove, https://opengameart.org/content/daydream-0
  - Il genere Homo: "Tribute" di Tsorthan Grove, https://opengameart.org/content/tribute-0
  - Civiltà: "Afternoon Nap" di Tsorthan Grove, https://opengameart.org/content/afternoon-nap
  - Futuro prossimo: "Lights at Night" di Tsorthan Grove, https://opengameart.org/content/lights-at-night
  - Futuro remoto: "Cathedral in the forest (ambient loop)" di congusbongus, https://opengameart.org/content/cathedral-in-the-forest-ambient-loop
- `tools/images/fetch.js`: scarica da Wikimedia Commons le immagini di ere e scoperte scelte in `tools/images/sources/*.json`, solo con licenze libere, le converte in JPEG con ffmpeg e scrive `web/js/images.js` con autore, licenza e pagina di origine. `tools/check-codex.js` verifica che ogni era e scoperta abbia la sua immagine con i crediti
- `tools/pw/`: test in browser con Playwright
  - `test.js`: attraversa tutte le ere e fa gli screenshot (`node test.js <cartella> [url]`)
  - `play.js`: partita reale con soli tocchi e clic, poi ricaricamento e progresso offline (`node play.js <url> <cartella> [secondi]`)
  - `monkey.js`: clic casuali su tutta l'interfaccia, tasto indietro, pausa, ricarica e osservazione delle ere passate; segnala modali bloccati e incoerenze del pannello in alto e del palco
  - `view.js`: osservazione di un'era passata dalla cronologia (banner, tema, salvataggi, ritorno al presente, persistenza) (`node view.js <url> [cartella screenshot]`)
  - `inspect.js`: "studia e scopri": pressione lunga e modalità Studia sul palco, schede dal vivo e spiegazione dei tratti, schede dei generatori, nuove scoperte e contatore, pannello riducibile, banner dell'era, "Riduci lampeggi", 30 fps a riposo, testo al 130% e 160%, salvataggio della v1.1 (`node inspect.js <url http> [cartella screenshot]`)
  - `music.js`: musica in Chromium e WebKit da un salvataggio vecchio: parte al primo gesto con il brano dell'era, dissolvenza al cambio d'era che finisce con una voce, "Musica" spenta zittisce la musica ma non gli effetti, pagina nascosta sospende l'audio (`node music.js <url http>`)
  - `pastera.js`: le ere passate avanzano mentre non le guardi (1 s di simulazione per minuto di assenza, massimo 90 s e 400 ms di calcolo) e il banner dice da quanto (`node pastera.js <url http>`)

## Provarlo nel browser
```
cd web && python3 -m http.server 8765
```
poi apri http://localhost:8765

## Installazione sul telefono
Copia `dist/Genesi.apk` sul telefono, aprilo e consenti "Installa app sconosciute" per l'app da cui lo apri
(Telegram o File). La chiave di firma (`android/genesi.keystore`) serve per gli aggiornamenti: tienila,
perché con una chiave diversa Android non permette di aggiornare l'app sopra la versione installata.
