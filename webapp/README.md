# Genesi come web app (iPhone e Android)

Questa cartella trasforma il gioco di `web/` in una web app installabile (PWA): si apre dal browser, si aggiunge alla
schermata Home come un'app e funziona anche senza connessione. Non c'è un server né un account: ogni telefono tiene il
proprio salvataggio, come l'APK.

Il gioco resta uno solo, in `web/`. La build lo copia e aggiunge solo i pezzi della web app:

- `manifest.webmanifest` e le icone (180 px per iPhone, 192 e 512 px per Android), disegnate da `icon.js` con lo
  stesso disegno dell'icona Android;
- i meta tag per iPhone (app a schermo intero, barra di stato trasparente; i bordi rispettano notch e barra Home);
- `sw.js`, il service worker che mette tutto il gioco in cache per giocare offline;
- `pwa.js`, che registra il service worker, chiede al browser di non cancellare i dati del sito e mostra
  "Nuova versione: tocca per aggiornare" quando esce un aggiornamento.

Tutti gli indirizzi sono relativi: la web app funziona sia alla radice di un dominio sia in una sottocartella come
`https://<utente>.github.io/<repository>/`.

## Costruire

Serve Node.js 18 o più recente, nessun pacchetto da installare.

```
node webapp/build.js
```

Il risultato va in `webapp/public/`. Per provarlo sul computer:

```
cd webapp/public && python3 -m http.server 8765
```

poi apri http://localhost:8765. Il service worker funziona solo su `localhost` o su `https://`.

## Pubblicare su GitHub Pages

1. Crea un repository su GitHub (per esempio `genesi`). Con il piano gratuito, Pages funziona solo con i repository
   pubblici.
2. Il flusso di pubblicazione è già pronto in `.github/workflows/pages.yml`.
3. Carica il progetto sul repository:
   ```
   git init
   git add .
   git commit -m "Genesi"
   git branch -M main
   git remote add origin https://github.com/<utente>/genesi.git
   git push -u origin main
   ```
   `webapp/public/` non va caricata: la costruisce GitHub a ogni push. Il `.gitignore` nella radice la esclude.
4. Su GitHub apri **Settings → Pages** e in **Build and deployment → Source** scegli **GitHub Actions**.
5. Nella scheda **Actions** aspetta che "Pubblica Genesi" diventi verde. Il gioco è su
   `https://<utente>.github.io/genesi/`.

Ogni push successivo su `main` pubblica una nuova versione. Il nome della cache del service worker contiene
un'impronta dei file, quindi il telefono scarica la versione nuova alla prossima apertura e propone di ricaricare.

Il `.gitignore` nella radice esclude il file `.env` e la chiave `android/genesi.keystore`: non devono mai finire
in un repository pubblico. Conserva la chiave a parte: senza, non potrai aggiornare l'APK già installato.

## Installare sul telefono

**iPhone (Safari)**: apri l'indirizzo del gioco in Safari, tocca **Condividi** (il quadrato con la freccia),
poi **Aggiungi alla schermata Home** e **Aggiungi**. Apri il gioco sempre dall'icona: l'app sulla schermata Home ha
un salvataggio suo, separato da quello delle pagine aperte in Safari.

**Android (Chrome)**: apri l'indirizzo in Chrome, tocca il menu **⋮** e poi **Installa app** (o **Aggiungi a schermata
Home**).

Al primo avvio serve la connessione; dopo, il gioco si apre anche in modalità aereo.

## Salvataggi

Il salvataggio vive nel browser del telefono. iOS non cancella i dati delle app aggiunte alla schermata Home, ma li
perde se si elimina l'app o si cancellano i dati di Safari. Per sicurezza: **Altro → Esporta codice → Copia**, e
incolla il codice in una nota. Per recuperarlo, o per spostare la partita su un altro telefono: **Altro → Importa
codice**.

## Controlli

```
webapp/verify.sh
```

Costruisce la web app e la prova con Playwright in Chromium e WebKit (il motore di Safari) con il profilo di un
iPhone, servita da una sottocartella come su GitHub Pages: service worker, manifest e icone, salvataggio dopo il
ricaricamento, gioco offline, esporta e importa, aggiornamento a una build nuova, nessun errore JavaScript.
`tools/verify-all.sh` lo esegue insieme agli altri controlli.
