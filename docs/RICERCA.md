# GENESI — Ricerca preliminare

## 1. Base scientifica (la "spina dorsale" del gioco)

Le date sono arrotondate: le fonti differiscono di qualche milione di anni sui confini
(es. inizio Cambriano 541 vs 538,8 Ma). Nel gioco usiamo i valori della carta ICS arrotondati.

| # | Fase di gioco | Quando | Cosa succede (fatti chiave) |
|---|---|---|---|
| 0 | Brodo primordiale | Adeano, ~4,4 Ga | Oceani caldi, fulmini, UV, sorgenti idrotermali. Sintesi abiotica di amminoacidi (Miller-Urey 1953), HCN, formaldeide. |
| 1 | Mondo a RNA | ~4,3 Ga | Modelli recenti (Abramov et al.) indicano condizioni ottimali per l'RNA intorno a 4,33 Ga. L'RNA è sia informazione sia catalizzatore (ribozimi). Le membrane lipidiche formano protocellule. |
| 2 | DNA e LUCA | ~4,2 Ga | Il DNA è più stabile dell'RNA e diventa l'archivio genetico. LUCA, l'ultimo antenato comune universale, è datato ~4,2 Ga (Moody, Donoghue et al. 2024, *Nature Ecology & Evolution*). Probabile habitat: sorgenti idrotermali. |
| 3 | Procarioti | Archeano, 4,0–2,5 Ga | Batteri e archei. Stromatoliti ~3,48 Ga (Australia). Cianobatteri fotosintetici. |
| 4 | Grande Ossidazione | ~2,4 Ga | L'O₂ prodotto dai cianobatteri avvelena gli anaerobi: è la prima crisi biologica globale. |
| 5 | Eucarioti | Proterozoico, ~2,0–1,8 Ga | Endosimbiosi (Margulis): i mitocondri derivano da batteri inglobati, i cloroplasti da cianobatteri. Compaiono nucleo e riproduzione sessuale (~1,2 Ga). |
| 6 | Pluricellulari | ~1,0–0,6 Ga | Terra a palla di neve (720–635 Ma). Biota di Ediacara (~575 Ma). |
| 7 | Esplosione cambriana (Cambriano–Ordoviciano) | 539–444 Ma | Comparsa di quasi tutti i phyla animali, occhi, gusci, predazione (Anomalocaris, trilobiti). |
| 8 | Siluriano–Devoniano | 444–359 Ma | Piante vascolari e prime foreste, pesci con mascelle, tetrapodi (Tiktaalik ~375 Ma). Estinzione del tardo Devoniano. |
| 9 | Carbonifero–Permiano | 359–252 Ma | Foreste di licopodi e felci, insetti giganti (O₂ forse 30-35%), amniotici, rettili. Estinzione permiana (oltre l'80% delle specie marine). |
| 10 | Mesozoico | 252–66 Ma | Dinosauri, primi mammiferi e uccelli, piante con fiori, frammentazione della Pangea. Asteroide K-Pg (Chicxulub). |
| 11 | Cenozoico | 66 Ma–oggi | Radiazione dei mammiferi, primati, ominini (~7 Ma), *Homo sapiens* (~300 ka). Olocene da 11.700 anni fa. |
| 12 | Civiltà | 12 ka–oggi | Agricoltura, scrittura, scienza, rivoluzione industriale, era dell'informazione. |
| 13 | Futuro prossimo | +100 anni | IA, fusione nucleare, colonie su Luna e Marte (scenario speculativo). |
| 14 | Futuro remoto | +10⁴–10⁶ anni | Sfera di Dyson, scala di Kardashev, sonde interstellari, terraformazione (speculativo, dichiarato tale nel gioco). |

Le estinzioni di massa usate come eventi di gioco sono: Grande Ossidazione, Terra a palla di neve,
fine Ordoviciano, tardo Devoniano, fine Permiano, fine Triassico e K-Pg.

## 2. Ricerca di game design

### Genere scelto: incrementale/idle con una simulazione evolutiva vera, visibile sullo schermo

Principi presi dalla letteratura di design dei giochi idle (Pecorella, *Math of Idle Games*, GDC 2016,
e altre fonti):

- **Ciclo base**: produci risorse, reinvestile, produci di più.
- **Costi esponenziali e produzione lineare**: `costo = base · 1,15^n`. Traguardi ×2 a 25, 50, 100… unità possedute.
- **Strati successivi**: ogni era sblocca una meccanica nuova, così c'è sempre un obiettivo vicino.
- **Il gioco attivo rende più dell'idle**: il tocco sulla simulazione e gli eventi da cogliere al volo
  (comete) premiano chi gioca; l'idle offline è utile ma limitato.
- **Prestigio**: un reset con bonus permanenti. La valuta segue una curva a radice quadrata (grandi salti
  all'inizio, poi rendimenti decrescenti). Nel gioco è la "Nuova Genesi" con i "Semi Cosmici".
- **Progresso offline**: calcolato alla riapertura, con un tetto massimo.

### Elementi originali di GENESI

1. **Simulazione evolutiva reale**: gli organismi sullo schermo hanno un genoma (velocità, taglia,
   percezione, colore, dieta), mangiano, si riproducono con mutazioni e muoiono. La selezione naturale
   avviene davvero e le medie dei tratti cambiano nel tempo. La popolazione e la fitness moltiplicano
   la produzione.
2. **Carte mutazione**: a ogni era scegli 1 tratto su 3, con stile da roguelite.
3. **Estinzioni come dilemmi**: davanti a un evento storico scegli una strategia di sopravvivenza.
   Quella corretta dal punto di vista scientifico dà il bonus maggiore, e la spiegazione insegna il perché.
4. **Linea del tempo vivente**: la data scorre da "4,4 miliardi di anni fa" fino a "+1 milione di anni".
5. **Enciclopedia**: una scheda divulgativa per ogni era sbloccata.

## 3. Scelte tecniche

- **Motore**: HTML5 Canvas 2D + JavaScript puro, senza librerie, quindi 100% offline.
- **Contenitore Android**: un'Activity nativa con WebView che carica gli asset locali. Nessun permesso
  internet nel manifest: l'APK non può andare online.
- **Salvataggi**: localStorage (DOM storage della WebView), autosalvataggio ogni 10 s, export/import
  con codice testuale.
- **Audio**: sintetizzato con WebAudio, senza file audio.
- **Build**: aapt2, javac, d8, zipalign e apksigner (Android SDK build-tools 34), senza Gradle.
  minSdk 24 (Android 7), target 34.
- **Prestazioni**: fino a circa 350 agenti a 60 fps su un telefono moderno.

## Fonti
- Wikipedia, *Timeline of natural history*; Britannica, *Geologic time*
- Moody et al. 2024, *The nature of the last universal common ancestor*, Nature Ecology & Evolution
- Abramov et al., *Nature Communications*: finestra temporale del mondo a RNA
- NASA Astrobiology, *Life's building blocks form in replicated deep-sea vents*
- A. Pecorella, *The Math of Idle Games* I–III (Game Developer) e *Quest for Progress* (GDC Europe 2016)
- Wikipedia, *Incremental game*
