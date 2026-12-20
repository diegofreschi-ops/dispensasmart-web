# Dispensa Smart – web app (iPhone)

Versione web dell'app [Dispensa Smart](https://github.com/diegofreschi-ops/DispensaSmart) per Android.
Si installa sull'iPhone dalla schermata Home e usa **la stessa dispensa condivisa Firebase** dell'app Android.

## Installazione su iPhone
1. Apri il sito con **Safari**.
2. Tocca **Condividi** (il quadrato con la freccia) → **Aggiungi alla schermata Home**.
3. Apri l'app dall'icona sulla Home.

## Funzioni
- Scansione del codice a barre con la fotocamera e descrizione da Open Food Facts (o ricerca sul web)
- Inserimento manuale, icona del tipo di prodotto suggerita automaticamente e sostituibile
- Lettura della data di scadenza stampata sulla confezione (OCR sul dispositivo)
- Elenco per scadenza o nome, giorni residui, ricerca, filtri, scorri per eliminare
- Dispensa condivisa con la famiglia (Firebase), anche tra iPhone e Android, funziona offline
- Promemoria di scadenza tramite il **Calendario** di iPhone (le web app non possono programmare notifiche)

## Sviluppo
```
npm install
npm run dev        # server locale
npm test           # test di lettura date e icone (stessi casi dell'app Android)
npm run build      # build di produzione in dist/
```
Ogni push su `main` viene pubblicato automaticamente su GitHub Pages (`.github/workflows/deploy.yml`).

Il catalogo icone (`src/lib/foodIconsData.ts`) è generato da `FoodIcons.kt` dell'app Android: vanno mantenuti allineati.
