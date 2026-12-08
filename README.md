# MountainView · Appennino centrale

Guida interattiva in italiano per escursionisti dell'Appennino centrale: una mappa dinamica con vette, rifugi e webcam live. Selezionando un luogo si apre una scheda con altitudine, coordinate, descrizione, meteo a 7 giorni e le webcam più vicine.

Il sito è completamente statico: non richiede un backend e può essere pubblicato su qualsiasi hosting per file statici. L'indirizzo di pubblicazione è [mountainviewer.netlify.app](https://mountainviewer.netlify.app).

## Funzionalità

- Mappa Leaflet a schermo intero con tre stili (rilievo OpenTopoMap, satellite Esri, mappa chiara CARTO), clustering dei marker, tooltip, zoom, geolocalizzazione e pulsante "torna all'Appennino".
- Ricerca full-text (vette, rifugi, webcam) in una barra flottante sulla mappa, con scorciatoia `⌘K` / `Ctrl+K` e navigazione da tastiera.
- Filtri per tipologia in una barra flottante, sempre visibile su desktop e mobile.
- Preferiti: stella nella scheda di dettaglio, elenco in un pannello flottante e filtro "Preferiti" per mostrare solo i luoghi salvati; tutto persistito in `localStorage` e sincronizzato tra schede.
- Scheda di dettaglio con dati tecnici, previsioni Open-Meteo a 7 giorni e webcam nel raggio di 30 km.
- Webcam live con aggiornamento automatico ogni 2 minuti, ingrandimento a schermo intero e link alla fonte.
- Interfaccia responsive: solo la mappa e controlli flottanti, senza pannello laterale; la scheda di dettaglio diventa un basso foglio su mobile.

## Stack

React 19, TypeScript, Vite, Leaflet + leaflet.markercluster, lucide-react, Vitest. I dati sono file JSON generati e serviti staticamente da `public/data/`; il meteo viene richiesto direttamente al browser a Open-Meteo.

## Avvio

```bash
npm install
npm run dev        # sviluppo, http://localhost:5173
npm test           # test unitari (Vitest)
npm run build      # type-check + build di produzione in dist/
npm run preview    # anteprima del build, http://localhost:4173
```

Per pubblicare sotto un sotto-percorso, imposta `base` in `vite.config.ts`; `useDataset` usa già `import.meta.env.BASE_URL`.

## Struttura

```
src/
  App.tsx               stato dell'app, filtri, selezione, scorciatoie
  components/           mappa, barra flottante, scheda, meteo, webcam, lightbox
  hooks/                caricamento dataset, stato meteo e preferiti
  lib/                  geometria, formattazione, preferiti, client Open-Meteo
  styles/global.css     design system e layout responsive
scripts/
  build-data.mjs        genera i JSON da scripts/raw/
  fetch-*.mjs, geocode-webcams.mjs   raccolta dei dati grezzi
  raw/                  snapshot dei dati grezzi (versionati)
public/data/            JSON serviti all'app
```

## Dati e attribuzioni

I dati sono generati da `scripts/build-data.mjs` a partire dagli snapshot in `scripts/raw/`. Per rigenerarli:

```bash
npm run data:build
```

Per raccogliere di nuovo i dati grezzi (richiede rete) eseguire, nell'ordine, `scripts/fetch-wikipedia.mjs`, `scripts/fetch-wikidata-claims.mjs`, `scripts/geocode-webcams.mjs`, `scripts/fetch-elevations.mjs`, poi `npm run data:build`.

| Dato | Fonte | Licenza / nota |
| --- | --- | --- |
| Vette | [Wikipedia italiana](https://it.wikipedia.org) e [Wikidata](https://www.wikidata.org) | CC BY-SA; immagini da Wikimedia Commons con credito nella scheda |
| Rifugi | [OpenStreetMap](https://www.openstreetmap.org/copyright) (Overpass) e Wikipedia | ODbL / CC BY-SA |
| Confine regionale | OpenStreetMap (Nominatim) | ODbL |
| Quote mancanti | [Open-Meteo Elevation API](https://open-meteo.com/en/docs/elevation-api) | CC BY 4.0 |
| Previsioni meteo | [Open-Meteo Forecast API](https://open-meteo.com) | CC BY 4.0; richieste dal browser, cache 20 minuti |
| Webcam | [Ass. AQ Caput Frigoris](https://www.caputfrigoris.it/webcam_abruzzo.php) (Abruzzo e Appennino) | Immagini dei rispettivi proprietari |
| Webcam Rifugio Vincenzo Sebastiani | [MeteoProject / CAI Roma](https://stazioni.meteoproject.it/dati/rifugiosebastiani/webcam.php) | Immagine del proprietario; aggiunta come record curato in `scripts/build-data.mjs` |
| Webcam Duca degli Abruzzi, Ortona e Guardiagrele | [WeatherCam.it / MeteoProject](https://www.weathercam.it/webcam-live/montagna) | Immagini dei rispettivi proprietari; il feed aggiornato sostituisce quello Caput Frigoris per Duca e Ortona, Guardiagrele è un nuovo record curato |
| Webcam Rifugio Rinaldi (Terminillo) | [WeatherCam.it / MeteoProject](https://www.weathercam.it/live-webcam/Lazio) | Immagine del proprietario; record curato in `scripts/build-data.mjs` |
| Webcam di Vetozza, Accumoli e Gubbio | [WeatherCam.it / MeteoProject](https://www.weathercam.it/webcam-live/montagna) | Immagini dei rispettivi proprietari; feed verificati e curati in `scripts/raw/webcams_researched.json` |
| Webcam di Campaegli | [FirenzeMeteo.it](https://www.firenzemeteo.it/webcam/appennino/lazio/webcam-campaegli-cervara-di-roma.php) | Immagine del proprietario; record curato in `scripts/build-data.mjs` |
| Webcam di Gran Sasso, Majella, Alto Sangro, Sibillini, Molise e Appennino umbro-marchigiano | [Windy.com / meteoblue](https://www.meteoblue.com/it/tempo/webcams/42.443N13.558E) | Immagini dei rispettivi proprietari; feed verificati e curati in `scripts/raw/webcams_researched.json` |
| Webcam dei Monti Simbruini e Carsolani | [Windy.com / meteoblue](https://www.meteoblue.com/it/tempo/webcams/monte-autore_italia_3182660) | Immagini dei rispettivi proprietari; feed verificati e curati in `scripts/build-data.mjs` |
| Webcam del Terminillo | [Terminillo.eu](https://www.terminillo.eu/webcam/) e [Meteoterminillo.it](https://www.meteoterminillo.it/webcam/webcam.php) | Immagini dei rispettivi proprietari; feed verificati e curati in `scripts/build-data.mjs` |

Le immagini delle webcam Caput Frigoris sono caricate direttamente dal loro `webcam_proxy.php`, con aggiornamento anti-cache; quelle del Rifugio Vincenzo Sebastiani, del Rifugio Duca degli Abruzzi, di Ortona, di Guardiagrele, del Rifugio Rinaldi, di Vetozza, di Accumoli e di Gubbio sono caricate dai server MeteoProject. Le webcam di Monte Autore, dei Monti Simbruini/Carsolani, del Gran Sasso, della Majella, dell'Alto Sangro, dei Sibillini, del Molise e dell'Appennino umbro-marchigiano usano i feed Windy/meteoblue; quelle del Terminillo usano anche Terminillo.eu e Meteoterminillo. L'attribuzione alla fonte specifica di ogni webcam e ai proprietari è visibile nel pannello "Fonti e attribuzioni", nelle schede, nelle webcam vicine e nel lightbox. **Prima di una pubblicazione commerciale o di un uso diverso da quello informativo, occorre ottenere l'autorizzazione dei proprietari delle immagini.**

### Note sulla qualità dei dati

- Oltre all'Abruzzo sono incluse vette, rifugi e webcam dell'Appennino centrale: Monti Reatini (Terminillo), Monti Simbruini (Monte Autore), Monti Ernici e Prenestini, Monti della Laga, Sibillini, Appennino molisano e umbro-marchigiano, più le webcam Caput Frigoris dell'Appennino (Campo Staffi, Filettino, Campo Catino, Rocca Priora, Castelluccio, Capracotta e altre). I record fuori regione sono curati in `scripts/build-data.mjs` e in `scripts/raw/webcams_researched.json`, e indicano sempre la fonte.
- Le vette includono alcune cime di confine appena fuori dal poligono dell'Abruzzo (Monti della Laga, Montagne della Duchessa, Ernici): sono meta abituale degli escursionisti abruzzesi e quindi mantenute.
- 24 webcam hanno coordinate indicative prive del punto esatto della camera; la scheda lo segnala con "Posizione indicativa, ricavata dalla località". Le altre usano le coordinate della località o della stazione meteorologica, come per il Rifugio Vincenzo Sebastiani (42.179 N, 13.392 E). I marker coincidenti vengono leggermente separati sulla mappa per restare cliccabili.
- Le quote possono mancare (`n.d.`) quando nessuna fonte le riporta: il meteo usa in quel caso la quota del modello Open-Meteo. Per alcune cime dell'Appennino centrale la quota è tratta dallo stesso modello ed è segnalata nella descrizione.

## Limitazioni

Le previsioni e le immagini webcam dipendono da servizi di terze parti: possono essere non disponibili temporaneamente o bloccate dal browser. L'app mostra un messaggio di errore dedicato per il meteo e continua a funzionare per il resto.
