import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const raw = (name) => JSON.parse(fs.readFileSync(path.join(root, "scripts/raw", name), "utf8"));
const outDir = path.join(root, "public/data");
fs.mkdirSync(outDir, { recursive: true });

const wikiMountains = raw("wiki_mountains.json");
const wikiRefuges = raw("wiki_refuges.json");
const claims = raw("wikidata_claims.json");
const hutsRaw = raw("huts.json");
const webcamsRaw = raw("webcams_geocoded.json");
const webcamsResearched = raw("webcams_researched.json");
const abruzzo = raw("abruzzo.json")[0]?.geojson;
const elevationCache = raw("elevations.json");

const cachedElevation = (lat, lon) => {
  if (typeof lat !== "number" || typeof lon !== "number") return null;
  return elevationCache[`${lat.toFixed(5)},${lon.toFixed(5)}`] ?? null;
};

const slugify = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const normalizeName = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(rifugio|bivacco|capanna|monte|pizzo|cima|del|della|dei|di|il|la|le|lo|d|l)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInGeometry(lon, lat, geometry) {
  if (!geometry) return true;
  if (geometry.type === "Polygon") {
    return geometry.coordinates.some((ring) => pointInRing(lon, lat, ring));
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some((polygon) =>
      polygon.some((ring) => pointInRing(lon, lat, ring)),
    );
  }
  return true;
}

const inAbruzzo = (lat, lon) => pointInGeometry(lon, lat, abruzzo);

function groupOf(lat, lon, elevation = null) {
  if (elevation !== null && elevation <= 300) return "Costa Adriatica";
  if (lat >= 42.18 && lat <= 42.29 && lon >= 13.46 && lon <= 13.64) return "Altopiano delle Rocche";
  if (lat >= 42.3 && lat <= 42.59 && lon >= 13.32 && lon <= 13.82) return "Gran Sasso d'Italia";
  if (lat >= 42.55 && lat <= 42.95 && lon >= 13.22 && lon <= 13.82) return "Monti della Laga";
  if (lat >= 41.95 && lat <= 42.33 && lon >= 13.87 && lon <= 14.32) return "Majella";
  if (lat >= 41.98 && lat <= 42.3 && lon >= 13.22 && lon <= 13.68) return "Sirente-Velino";
  if (lat >= 41.58 && lat <= 41.97 && lon >= 13.32 && lon <= 14.08) return "Parco Nazionale d'Abruzzo";
  if (lat >= 41.58 && lat <= 41.9 && lon >= 13.78 && lon <= 14.3) return "Monti della Meta";
  if (lat >= 41.68 && lat <= 42.06 && lon >= 13.25 && lon <= 14.02) return "Monti Marsicani";
  if (lat >= 42.58 && lat <= 42.86 && lon >= 13.52 && lon <= 13.92) return "Monti Gemelli";
  if (lat >= 41.78 && lon >= 14.08) return "Monti Frentani";
  if (lat >= 42.2 && lat <= 42.55 && lon >= 13.7 && lon <= 14.12) return "Valle del Pescara";
  if (lat >= 42.3 && lat <= 42.7 && lon >= 12.75 && lon <= 13.25) return "Monti Reatini";
  if (lat >= 42.7 && lat <= 42.95 && lon >= 12.9 && lon <= 13.45) return "Monti Sibillini";
  if (lat >= 41.85 && lat <= 42.05 && lon >= 12.85 && lon < 13.33) return "Monti Simbruini";
  if (lat >= 41.6 && lat < 41.95 && lon >= 13.33 && lon <= 13.6) return "Monti Ernici";
  if (lat >= 41.4 && lat < 41.8 && lon >= 13.8 && lon <= 14.5) return "Appennino Molisano";
  if (lat >= 41.6 && lat <= 42.6 && lon < 12.85) return "Appennino Laziale";
  return "Appennino Abruzzese";
}

// Alcune cime dell'elenco Abruzzo appartengono in realtà ai gruppi limitrofi
// dell'Appennino centrale: la classificazione segue la letteratura, non il confine regionale.
const peakGroupOverrides = {
  "Monte Viglio": "Monti Ernici",
  "Monte Prato (Ernici)": "Monti Ernici",
  "Monte Cappello (Ernici)": "Monti Ernici",
  "Monte Ginepro (Ernici)": "Monti Ernici",
  "Monte Brecciaro": "Monti Ernici",
  "Peschio delle Ciavole": "Monti Ernici",
  "Peschio delle Cornacchie": "Monti Ernici",
  "Monte Crepacuore": "Monti Ernici",
  "Monte del Passeggio": "Monti Ernici",
  "Monte Midia": "Monti Simbruini",
};

const PEAK_DESCRIPTIONS = {
  "Corno Grande":
    "La vetta più alta degli Appennini e il simbolo del Gran Sasso. Dalla cima lo sguardo corre alla Majella, ai Monti della Laga e, nelle giornate limpide, fino al mare Adriatico.",
  "Corno Piccolo":
    "La cima più tecnica del Gran Sasso, con guglie calcaree e pareti che hanno scritto la storia dell'alpinismo abruzzese. Una meta per escursionisti esperti.",
  "Monte Amaro":
    "Il tetto della Majella, un gigante calcareo isolato e selvaggio. La salita è lunga e severa, ma la vista sull'Altopiano delle Cinquemiglia ripaga ogni passo.",
  "Monte Velino":
    "La vetta più alta del gruppo Sirente-Velino, affacciata su Campo Felice e sulla piana del Fucino. Un balcone naturale sull'Appennino centrale.",
  "Monte Sirente":
    "Cima simbolo dell'Altipiano delle Rocche, riconoscibile dalla lunga cresta erbosa. Il panorama spazia dal Gran Sasso alla Majella.",
  "Monte Camicia":
    "Imponente parete orientale del Gran Sasso, con ghiaioni e canaloni che dominano Campo Imperatore. Una delle salite più scenografiche dell'Appennino.",
  "Pizzo Intermesoli":
    "La cima più alta della dorsale orientale del Gran Sasso. Un ambiente aspro e panoramico, con vista sulle valli del Vomano e del Mavone.",
  "Monte Marsicano":
    "La montagna più alta del Parco Nazionale d'Abruzzo, immersa nelle faggete dell'Alto Sangro. Un luogo di biodiversità e silenzi profondi.",
  "Cima delle Murelle":
    "La regina della Majella orientale, con pareti vertiginose e un profilo inconfondibile. Meta di alpinisti e fotografi, domina l'altopiano di Campo di Giove.",
  "Monte Gorzano":
    "Il tetto dei Monti della Laga, al confine tra Abruzzo, Lazio e Marche. Dalla vetta si aprono viste sull'intero crinale appenninico.",
  "Monte Meta":
    "Un balcone sul Parco Nazionale d'Abruzzo, al confine tra Abruzzo e Molise. Le faggete e le praterie d'altitudine ne fanno una meta molto amata.",
  "Monte Genzana":
    "Un belvedere naturale sull'Alto Sangro e sul lago di Scanno. Le sue pendici custodiscono faggete, sorgenti e antichi tratturi.",
};

const HUT_DESCRIPTIONS = {
  "Rifugio Duca degli Abruzzi":
    "Storico rifugio ai piedi del Corno Grande, sul Monte Portella. Punto di partenza per le vie normali e per le traversate del Gran Sasso.",
  "Rifugio Carlo Franchetti":
    "Rifugio d'alta quota nel Vallone delle Cornacchie, base classica per la salita al Corno Grande e alla cresta del Gran Sasso.",
  "Rifugio Giuseppe Garibaldi":
    "Rifugio del Gran Sasso affacciato su Campo Imperatore, punto di appoggio per l'Alta Via e per le escursioni sul versante teramano.",
  "Rifugio Bruno Pomilio":
    "Il rifugio più alto della Majella, sulla Majelletta. Da qui partono itinerari per le Murelle, il Blockhaus e il crinale della Majella.",
  "Rifugio Vincenzo Sebastiani":
    "Rifugio nel cuore del gruppo Velino, base per salire sulla vetta e per esplorare l'altopiano di Campo Felice.",
  "Rifugio Capanna di Sevice":
    "Rifugio d'alta quota nel gruppo Velino, incastonato tra le praterie di quota. Una tappa perfetta per chi cerca silenzio e panorami aperti.",
  "Rifugio Fonte Vetica":
    "Rifugio ai piedi della parete orientale del Gran Sasso, punto di sosta per le escursioni a Campo Imperatore e al Monte Camicia.",
  "Rifugio Il Ceppo":
    "Rifugio nei boschi dei Monti della Laga, base per i sentieri del Ceppo e per le cascate della zona.",
  "Rifugio La Madonnina":
    "Rifugio ai Prati di Tivo, ai piedi della parete nord del Corno Grande. Un punto di partenza iconico per il Gran Sasso.",
  "Rifugio Racollo":
    "Rifugio a Campo Imperatore, tra le antiche masserie dell'altopiano. Ottimo appoggio per trekking, MTB e osservazione del cielo.",
  "Rifugio Telespazio":
    "Rifugio sul versante aquilano del Gran Sasso, vicino ai piani di Campo Imperatore e alle vie del Corno Grande.",
  "Bivacco Andrea Bafile":
    "Bivacco d'alta quota sul Gran Sasso, dedicato all'alpinista aquilano. Punto di appoggio per traversate e salite tecniche.",
  "Rifugio Coppo dell'Orso":
    "Rifugio immerso nei boschi del Parco Nazionale d'Abruzzo, punto di partenza per sentieri tra faggete e praterie.",
  "Rifugio Casale da Monte":
    "Rifugio nel gruppo Sirente-Velino, base per escursioni tra boschi, altopiani e antiche vie della transumanza.",
  "Rifugio Antonella Panepucci Alessandri":
    "Rifugio nel Parco Nazionale del Gran Sasso e Monti della Laga, affacciato sulle valli del versante aquilano.",
};

const PEAK_FEATURED = new Set([
  "Corno Grande",
  "Corno Piccolo",
  "Monte Amaro",
  "Monte Velino",
  "Monte Sirente",
  "Monte Camicia",
  "Pizzo Intermesoli",
  "Monte Marsicano",
  "Cima delle Murelle",
  "Monte Gorzano",
  "Monte Meta",
  "Monte Genzana",
]);

const HUT_FEATURED = new Set([
  "Rifugio Duca degli Abruzzi",
  "Rifugio Carlo Franchetti",
  "Rifugio Giuseppe Garibaldi",
  "Rifugio Bruno Pomilio",
  "Rifugio Vincenzo Sebastiani",
  "Rifugio Capanna di Sevice",
  "Rifugio Fonte Vetica",
  "Rifugio Il Ceppo",
  "Rifugio La Madonnina",
  "Rifugio Racollo",
  "Rifugio Telespazio",
  "Bivacco Andrea Bafile",
  "Rifugio Coppo dell'Orso",
  "Rifugio Casale da Monte",
  "Rifugio Antonella Panepucci Alessandri",
]);

const WEBCAM_FEATURED = new Set([
  "a1",
  "a2",
  "a7",
  "a10",
  "a21",
  "a36",
  "a53",
  "a61",
  "a62",
  "a63",
  "a94",
  "a96",
]);

const peakElevationOverrides = {
  "Monte San Franco": 2132,
  "Monte Ginepro": 2104,
  "Monte San Rocco": 1810,
  "Monte Rotondo (Borgorose)": 1905,
  "Monte Crepacuore": 1997,
  "Peschio delle Ciavole": 2110,
  "Peschio delle Cornacchie": 2350,
  "Monte Ortara": 1925,
  "Monte Prato (Ernici)": 2064,
  "Monte Cappello (Ernici)": 2185,
  "Monte Brecciaro": 2180,
  "Picco La Rocca": 2100,
  "Monte la Rocca": 2000,
  "Monte della Strega": 1800,
  "Monte Genzana": 2170,
  "Monte Bolza": 1911,
  "Monte Cappucciata": 1802,
  "Monte Pelone Meridionale": 2212,
  "Cima della Laghetta": 2369,
  "Cima Mammarosa": 1958,
};

const allowedPeak = /^(Monte|Pizzo|Cima|Corno|Punta|Picco|Peschio|Toppe|Torretta|Rocca|Masso|Colle|La|Il|Le|Serra|Cresta|Blockhaus)\b/i;
const excludedPeak = /^(Monti|Montagne|Gruppo|Catena|Massiccio|Altopiano|Valle|Parco|Riserva|Lago|Passo|Gola|Piano|Serre|Cima Blockhaus?)\b/i;

const provinceFromCategory = (category = "") => {
  if (/Aquila/.test(category)) return "L'Aquila";
  if (/Teramo/.test(category)) return "Teramo";
  if (/Pescara/.test(category)) return "Pescara";
  if (/Chieti/.test(category)) return "Chieti";
  return undefined;
};

const peakRecords = wikiMountains
  .map((page) => {
    const entity = claims[page.qid];
    const coord = entity?.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
    const elevClaim = entity?.claims?.P2044?.[0]?.mainsnak?.datavalue?.value;
    const lat = coord?.latitude ?? page.lat;
    const lon = coord?.longitude ?? page.lon;
    const elevation =
      elevClaim?.amount != null
        ? Math.round(Number(elevClaim.amount))
        : page.elevation ??
          peakElevationOverrides[page.title] ??
          cachedElevation(lat, lon);
    return { page, lat, lon, elevation };
  })
  .filter(({ page, lat, lon }) => {
    if (lat === null || lon === null) return false;
    return allowedPeak.test(page.title) && !excludedPeak.test(page.title);
  })
  .map(({ page, lat, lon, elevation }) => {
    const group = peakGroupOverrides[page.title] ?? groupOf(lat, lon, elevation);
    const description =
      PEAK_DESCRIPTIONS[page.title] ??
      `${page.title} è una cima del ${group}${elevation ? ` che raggiunge i ${elevation} m` : ""}. Una meta panoramica per escursioni e trekking nell'Appennino centrale.`;
    return {
      id: `peak-${slugify(page.title)}`,
      kind: "peak",
      name: page.title,
      lat,
      lon,
      elevation,
      group,
      province: provinceFromCategory(page.category),
      description,
      imageUrl: page.image ?? null,
      imageCredit: page.image ? "Wikipedia / Wikimedia Commons" : null,
      sourceUrl: page.sourceUrl,
      sourceLabel: "Wikipedia",
      tags: ["Vetta", group],
      featured: PEAK_FEATURED.has(page.title),
    };
  });

const webcamName = (label) =>
  label
    .replace(/^RdM\s*\[(.+?)\]$/i, "$1 · RdM")
    .replace(/\s*\(.*?\)\s*/g, (match) => (match.includes("AP") ? "" : match))
    .replace(/^(.+?)\s*\[(.+?)\]$/, "$1 · $2")
    .replace(/\s+/g, " ")
    .trim();

// Il feed Caput Frigoris di queste due webcam è fermo a una vecchia immagine:
// si usano quindi i feed aggiornati pubblicati da WeatherCam.it / MeteoProject.
const weatherCamSource = {
  imageCredit: "MeteoProject / WeatherCam.it",
  sourceLabel: "WeatherCam.it · MeteoProject",
};

const webcamOverrides = {
  a1: {
    ...weatherCamSource,
    imageUrl: "https://stazioni.meteoproject.it/webcam/rifugioducaabruzzi/gransasso.jpg",
    sourceUrl: "https://www.weathercam.it/webcam/rifugioducaabruzzi",
    description:
      "Vista in diretta dal Rifugio Duca degli Abruzzi, a 2388 m sul versante meridionale della Maiella. L'immagine è pubblicata da WeatherCam.it / MeteoProject.",
    accuracy: "locality",
  },
  a117: {
    ...weatherCamSource,
    imageUrl: "https://www.meteoproject.it/ftp/webcam/ortona/ortona.jpg",
    sourceUrl: "https://www.weathercam.it/webcam/ortona",
    description:
      "Vista in diretta dal tetto dell'IIS Nautico “Leone Acciauoli” di Ortona, con l'abitato e il mare Adriatico sullo sfondo. L'immagine è pubblicata da WeatherCam.it / MeteoProject.",
    accuracy: "locality",
  },
  a15: { lat: 42.4775046, lon: 13.4591216 },
  a22: { lat: 42.1761605, lon: 13.5160862 },
  a23: { lat: 42.1761605, lon: 13.5160862 },
  a28: { lat: 41.861, lon: 14.061 },
  a29: { lat: 42.2349095, lon: 13.5346202 },
  a30: { lat: 42.2557437, lon: 13.5110986 },
  a45: { lat: 42.351, lon: 13.398 },
  a57: { lat: 42.032, lon: 13.463 },
  a58: { lat: 41.94, lon: 13.42 },
  a62: { lat: 42.4998, lon: 13.5596 },
  a65: { lat: 42.4998, lon: 13.5596 },
  a77: { lat: 42.65, lon: 13.83 },
  a78: { lat: 42.65, lon: 13.83 },
  a83: { lat: 42.75, lon: 13.95 },
  a85: { lat: 42.36, lon: 13.85 },
  a92: { lat: 42.16, lon: 14.0 },
  a102: { group: "Majella" },
  a105: { lat: 42.2305, lon: 14.3908, elevation: 260 },
  a108: { lat: 42.351, lon: 14.167 },
  a109: { lat: 42.351, lon: 14.167 },
  // Le webcam "Appennino" del network Caput Frigoris: coordinate ricavate
  // dalle località tramite Nominatim, gruppo e provincia verificati.
  a119: { lat: 41.9230754, lon: 13.3393872, group: "Monti Simbruini", province: "Frosinone", accuracy: "locality" },
  a120: { lat: 42.4929522, lon: 11.9488136, group: "Appennino Laziale", province: "Viterbo", accuracy: "locality" },
  a121: { lat: 41.8346436, lon: 13.3392498, group: "Monti Ernici", province: "Frosinone", accuracy: "locality" },
  a122: { lat: 41.7910922, lon: 12.7619973, group: "Appennino Laziale", province: "Roma", accuracy: "locality" },
  a123: { lat: 42.8287758, lon: 13.2076515, group: "Monti Sibillini", province: "Perugia", accuracy: "locality" },
  a124: { lat: 41.891424, lon: 13.327496, group: "Monti Simbruini", province: "Frosinone", accuracy: "locality" },
  a125: { lat: 42.7619831, lon: 13.4751739, group: "Monti Sibillini", province: "Ascoli Piceno", accuracy: "locality" },
  a126: { lat: 41.833903, lon: 14.2642443, group: "Appennino Molisano", province: "Isernia", accuracy: "locality" },
  a127: { lat: 41.833903, lon: 14.2642443, group: "Appennino Molisano", province: "Isernia", accuracy: "locality" },
};

const includedWebcamProvinces = new Set([
  "Provincia de L'Aquila",
  "Provincia di Teramo",
  "Provincia di Pescara",
  "Provincia di Chieti",
  "Webcam Appennino",
]);

const webcamRecords = webcamsRaw
  .filter((item) => includedWebcamProvinces.has(item.province.trim()))
  .map((item) => {
    const override = webcamOverrides[item.key] ?? {};
    const lat = override.lat ?? item.lat;
    const lon = override.lon ?? item.lon;
    const elevation = override.elevation ?? item.elevation ?? cachedElevation(lat, lon);
    const name = webcamName(item.label);
    const province =
      override.province ?? item.province.trim().replace(/^Provincia (de |di )/, "").trim();
    const group = override.group ?? groupOf(lat, lon, elevation);
    return {
      id: `webcam-${item.key}`,
      kind: "webcam",
      name,
      lat,
      lon,
      elevation,
      group,
      province,
      description:
        override.description ??
        `Vista in diretta da ${name}${elevation ? `, a ${elevation} m` : ""}. L'immagine viene aggiornata automaticamente dalla rete di monitoraggio dell'Associazione AQ Caput Frigoris.`,
      imageUrl: override.imageUrl ?? `https://www.caputfrigoris.it/webcam_proxy.php?k=${item.key}`,
      imageCredit: override.imageCredit ?? "Ass. AQ Caput Frigoris",
      sourceUrl: override.sourceUrl ?? "https://www.caputfrigoris.it/webcam_abruzzo.php",
      sourceLabel: override.sourceLabel ?? "Caput Frigoris",
      tags: ["Webcam live", group],
      featured: WEBCAM_FEATURED.has(item.key),
      webcamKey: item.key,
      accuracy: override.accuracy ?? (item.geocoded && !override.lat ? "locality" : "approx"),
    };
  });

// Webcam del Rifugio Vincenzo Sebastiani, pubblicata dall'osservatorio
// meteorologico MeteoProject / CAI Roma (non presente nell'elenco Caput Frigoris).
const sebastianiLat = 42.179;
const sebastianiLon = 13.392;
const sebastianiGroup = groupOf(sebastianiLat, sebastianiLon, 2102);
webcamRecords.push({
  id: "webcam-sebastiani",
  kind: "webcam",
  name: "Rifugio Vincenzo Sebastiani",
  lat: sebastianiLat,
  lon: sebastianiLon,
  elevation: 2102,
  group: sebastianiGroup,
  province: "L'Aquila",
  description:
    "Vista in diretta dal Rifugio Vincenzo Sebastiani, al Colletto di Pezza nel cuore del Sirente-Velino. L'immagine è pubblicata dall'osservatorio meteorologico MeteoProject / CAI Roma.",
  imageUrl: "https://stazioni.meteoproject.it/webcam/rifugiosebastiani/sebastiani.jpg",
  imageCredit: "MeteoProject / CAI Roma",
  sourceUrl: "https://stazioni.meteoproject.it/dati/rifugiosebastiani/webcam.php",
  sourceLabel: "MeteoProject · CAI Roma",
  tags: ["Webcam live", sebastianiGroup],
  featured: true,
  webcamKey: "sebastiani",
  accuracy: "locality",
});

// Webcam di Guardiagrele, dal centro del paese con la telecamera puntata
// verso la Maiella: non è presente nell'elenco Caput Frigoris.
const guardiagreleLat = 42.1954758;
const guardiagreleLon = 14.2197122;
const guardiagreleGroup = groupOf(guardiagreleLat, guardiagreleLon, 576);
webcamRecords.push({
  id: "webcam-guardiagrele",
  kind: "webcam",
  name: "Guardiagrele",
  lat: guardiagreleLat,
  lon: guardiagreleLon,
  elevation: 576,
  group: guardiagreleGroup,
  province: "Chieti",
  description:
    "Webcam dal centro di Guardiagrele, sulle pendici orientali della Maiella, con la telecamera puntata verso il massiccio. L'immagine è pubblicata da WeatherCam.it / MeteoProject.",
  imageUrl: "https://stazioni.meteoproject.it/webcam/guardiagrele/guardiagrele.jpg",
  imageCredit: "MeteoProject / WeatherCam.it",
  sourceUrl: "https://www.weathercam.it/webcam/guardiagrele",
  sourceLabel: "WeatherCam.it · MeteoProject",
  tags: ["Webcam live", guardiagreleGroup],
  featured: false,
  webcamKey: "guardiagrele",
  accuracy: "locality",
});

// Località dell'Appennino centrale fuori dall'Abruzzo: Monti Reatini
// (Terminillo), Monti Simbruini (Monte Autore) e Monti Ernici.
const curatedPoi = (item, kind) => {
  const group = item.group ?? groupOf(item.lat, item.lon, item.elevation);
  return {
    id: `${kind}-curated-${slugify(item.name)}`,
    kind,
    name: item.name,
    lat: item.lat,
    lon: item.lon,
    elevation: item.elevation,
    group,
    province: item.province,
    description: item.description,
    imageUrl: item.imageUrl ?? null,
    imageCredit: item.imageUrl ? (item.imageCredit ?? "Wikipedia / Wikimedia Commons") : null,
    sourceUrl: item.sourceUrl,
    sourceLabel: item.sourceLabel ?? "Wikipedia",
    tags: [kind === "peak" ? "Vetta" : "Rifugio", group],
    featured: Boolean(item.featured),
  };
};

const wikiImage = (name) => `https://it.wikipedia.org/wiki/${encodeURIComponent(name.replaceAll(" ", "_"))}`;

const curatedPeaks = [
  {
    name: "Monte Terminillo",
    lat: 42.47327,
    lon: 12.99732,
    elevation: 2217,
    group: "Monti Reatini",
    province: "Rieti",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Terminillo.JPG/1280px-Terminillo.JPG",
    description:
      "Il tetto dei Monti Reatini e la vetta più alta del Lazio. Dalla cima, quando l'aria è limpida, si vedono il Gran Sasso, i Monti Sibillini e la piana di Rieti.",
    sourceUrl: wikiImage("Monte Terminillo"),
    featured: true,
  },
  {
    name: "Monte Terminilletto",
    lat: 42.46728,
    lon: 12.99045,
    elevation: 2104,
    group: "Monti Reatini",
    province: "Rieti",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Monte_Terminilletto.jpg/1280px-Monte_Terminilletto.jpg",
    description:
      "L'anticima occidentale del Terminillo, con il Rifugio Massimo Rinaldi sulla vetta. È uno dei belvedere più amati sul massiccio e sulla valle del Velino.",
    sourceUrl: wikiImage("Monte Terminilletto"),
    featured: true,
  },
  {
    name: "Monte Terminilluccio",
    lat: 42.45959,
    lon: 12.98536,
    elevation: 1864,
    group: "Monti Reatini",
    province: "Rieti",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Terminillo_%282326653631%29.jpg/1280px-Terminillo_%282326653631%29.jpg",
    description:
      "Cima del versante occidentale del Terminillo, sopra Pian de' Valli. Meta escursionistica e punto di arrivo degli impianti sciistici.",
    sourceUrl: wikiImage("Monte Terminilluccio"),
  },
  {
    name: "Monte Elefante",
    lat: 42.46653,
    lon: 13.02541,
    elevation: 2019,
    group: "Monti Reatini",
    province: "Rieti",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Terminillo_%283123068437%29.jpg/1280px-Terminillo_%283123068437%29.jpg",
    description:
      "Massiccio dal profilo inconfondibile, separato dal Terminillo dalla Sella di Leonessa. Il versante meridionale sale dalle Gole del Velino verso la vetta.",
    sourceUrl: wikiImage("Monte Elefante"),
  },
  {
    name: "Monte Catabio",
    lat: 42.52771,
    lon: 12.97296,
    elevation: 1723,
    group: "Monti Reatini",
    province: "Rieti",
    description:
      "Rilievo dei Monti Reatini nel comune di Leonessa, fra boschi e praterie della Sabina. La quota indicata è derivata dal modello Open-Meteo.",
    sourceUrl: wikiImage("Monte Catabio"),
  },
  {
    name: "Monte Caciaro",
    lat: 42.63435,
    lon: 13.17369,
    elevation: 1657,
    group: "Monti Reatini",
    province: "Rieti",
    description:
      "Cima fra Cittareale e Amatrice, lungo il crinale che scende dal Monte Pozzoni verso la valle del Velino.",
    sourceUrl: wikiImage("Monte Caciaro"),
  },
  {
    name: "Monte Pozzoni",
    lat: 42.6595,
    lon: 13.1615,
    elevation: 1875,
    group: "Monti Reatini",
    province: "Rieti",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5f/Monte_Pozzoni_%28Cittareale-Rieti%29.jpg/1280px-Monte_Pozzoni_%28Cittareale-Rieti%29.jpg",
    description:
      "Detto anche Monte Pizzuto, domina Cittareale e Accumoli sull'Appennino centrale. La quota indicata è derivata dal modello Open-Meteo.",
    sourceUrl: wikiImage("Monte Pozzoni"),
  },
  {
    name: "Monte Prato (Monti Reatini)",
    lat: 42.64135,
    lon: 13.17317,
    elevation: 1794,
    group: "Monti Reatini",
    province: "Rieti",
    description:
      "Rilievo dei Monti Reatini vicino ad Amatrice, lungo lo spartiacque fra le valli del Tronto e del Velino. La quota indicata è derivata dal modello Open-Meteo.",
    sourceUrl: wikiImage("Monte Prato"),
  },
  {
    name: "Monte Rota (Lazio)",
    lat: 42.62022,
    lon: 13.17762,
    elevation: 1510,
    group: "Monti Reatini",
    province: "Rieti",
    description:
      "Rilievo dei Monti Reatini nel territorio di Cittareale, compagno del Monte Caciaro sul crinale meridionale del Pozzoni. La quota indicata è derivata dal modello Open-Meteo.",
    sourceUrl: wikiImage("Monte Rota (Lazio)"),
  },
  {
    name: "Monte Autore",
    lat: 41.9585,
    lon: 13.2034,
    elevation: 1855,
    group: "Monti Simbruini",
    province: "Roma Capitale",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/28_-_M.Livata_M._Autore.JPG/1280px-28_-_M.Livata_M._Autore.JPG",
    description:
      "La vetta più alta della Città metropolitana di Roma e una delle cime principali dei Monti Simbruini, nel Parco naturale regionale dell'Appennino.",
    sourceUrl: wikiImage("Monte Autore"),
    featured: true,
  },
  {
    name: "Monte Cotento",
    lat: 41.91197,
    lon: 13.33063,
    elevation: 1998,
    group: "Monti Simbruini",
    province: "Frosinone",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Cotento.jpg/1280px-Cotento.jpg",
    description:
      "Rilievo dei Monti Simbruini nel comune di Filettino, dentro il Parco naturale regionale dell'Appennino. La quota indicata è derivata dal modello Open-Meteo.",
    sourceUrl: wikiImage("Monte Cotento"),
  },
];

const curatedHuts = [
  {
    name: "Rifugio Massimo Rinaldi",
    lat: 42.46733,
    lon: 12.98995,
    elevation: 2108,
    group: "Monti Reatini",
    province: "Rieti",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Rifugio_Massimo_Rinaldi.jpg/1280px-Rifugio_Massimo_Rinaldi.jpg",
    description:
      "Rifugio sulla cima del Monte Terminilletto, a 2108 m nel gruppo del Terminillo. Base classica per le salite al massiccio e per ammirare il tramonto sulla Sabina.",
    sourceUrl: wikiImage("Rifugio Massimo Rinaldi"),
    featured: true,
  },
  {
    name: "Rifugio Angelo Sebastiani",
    lat: 42.469733,
    lon: 13.010158,
    elevation: 1820,
    group: "Monti Reatini",
    province: "Rieti",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/RifugioSebastiani.jpg/1280px-RifugioSebastiani.jpg",
    description:
      "Rifugio stile alpino sul versante meridionale del Terminillo, presso la Sella di Leonessa. Punto d'appoggio per il Monte Elefante e le Gole del Velino.",
    sourceUrl: wikiImage("Rifugio Angelo Sebastiani"),
    featured: true,
  },
];

const knownPeakNames = new Set(peakRecords.map((item) => normalizeName(item.name)));
for (const peak of curatedPeaks) {
  if (knownPeakNames.has(normalizeName(peak.name))) continue;
  knownPeakNames.add(normalizeName(peak.name));
  peakRecords.push(curatedPoi(peak, "peak"));
}

// Webcam del Rifugio Massimo Rinaldi, pubblicata da WeatherCam.it / MeteoProject.
const rinaldiLat = 42.46733;
const rinaldiLon = 12.98995;
webcamRecords.push({
  id: "webcam-rinaldi",
  kind: "webcam",
  name: "Rifugio Rinaldi · Monte Terminillo",
  lat: rinaldiLat,
  lon: rinaldiLon,
  elevation: 2108,
  group: "Monti Reatini",
  province: "Rieti",
  description:
    "Vista in diretta dal Rifugio Massimo Rinaldi, sul Monte Terminilletto nel gruppo del Terminillo. L'immagine è pubblicata da WeatherCam.it / MeteoProject.",
  imageUrl: "https://www.meteoproject.it/ftp/webcam/rifugiorinaldi/terminillo.jpg",
  imageCredit: "MeteoProject / WeatherCam.it",
  sourceUrl: "https://www.weathercam.it/webcam/rifugiorinaldi",
  sourceLabel: "WeatherCam.it · MeteoProject",
  tags: ["Webcam live", "Monti Reatini"],
  featured: true,
  webcamKey: "rinaldi",
  accuracy: "locality",
});

// Altre webcam verificate online nell'area del Terminillo e di Monte Autore.
// Ogni record conserva il link alla pagina di provenienza e il credito del proprietario.
const addCuratedWebcam = (item) => {
  const group = item.group ?? groupOf(item.lat, item.lon, item.elevation);
  webcamRecords.push({
    id: `webcam-${item.key}`,
    kind: "webcam",
    name: item.name,
    lat: item.lat,
    lon: item.lon,
    elevation: item.elevation,
    group,
    province: item.province,
    description: item.description,
    imageUrl: item.imageUrl,
    imageCredit: item.imageCredit,
    sourceUrl: item.sourceUrl,
    sourceLabel: item.sourceLabel,
    tags: ["Webcam live", group],
    featured: false,
    webcamKey: item.key,
    accuracy: item.accuracy ?? "locality",
  });
};

const windySource = {
  imageCredit: "Windy.com (via meteoblue)",
  sourceUrl: "https://www.meteoblue.com/it/tempo/webcams/monte-autore_italia_3182660",
  sourceLabel: "Windy.com · meteoblue",
};

const windyImage = (id) =>
  `https://imgproxy.windy.com/_/full/plain/current/${id}/original.jpg?v=2`;

const terminilloSource = {
  sourceUrl: "https://www.terminillo.eu/webcam/",
  sourceLabel: "Terminillo.eu",
  // Le pagine indicano la località, non il punto esatto di ciascuna camera.
  accuracy: "approx",
};

// Monte Autore / Monti Simbruini: feed di FirenzeMeteo e della rete Windy
// mostrata da meteoblue. Sono esclusi i feed duplicati di webcam già presenti
// (Campo Staffi "Viperella", Tagliacozzo e Campaegli nord) e la vista ovest
// di Campaegli, ferma a marzo 2026.
addCuratedWebcam({
  key: "campaegli-est",
  name: "Campaegli · vista est",
  lat: 41.9714025,
  lon: 13.1082561,
  elevation: 1440,
  group: "Monti Simbruini",
  province: "Roma Capitale",
  description:
    "Immagini in diretta dalla webcam di Campaegli (1440 m), vista est verso i Monti Simbruini e Cervara di Roma. L'immagine è pubblicata da FirenzeMeteo.it.",
  imageUrl: "https://www.firenzemeteo.it/webcam/appennino/lazio/img/webcam-campaegli-est.webp",
  imageCredit: "FirenzeMeteo.it",
  sourceUrl: "https://www.firenzemeteo.it/webcam/appennino/lazio/webcam-campaegli-cervara-di-roma.php",
  sourceLabel: "FirenzeMeteo.it",
});

addCuratedWebcam({
  key: "windy-orzella",
  name: "Subiaco · Orzella Sport",
  lat: 41.9375,
  lon: 13.15105,
  elevation: 1356,
  province: "Roma Capitale",
  description:
    "Webcam da Orzella Sport, poco sopra Subiaco sul versante dei Monti Simbruini. L'immagine è fornita da Windy.com e pubblicata nella pagina meteoblue delle webcam intorno a Monte Autore.",
  imageUrl: windyImage("1393697860"),
  ...windySource,
});

addCuratedWebcam({
  key: "windy-livata",
  name: "Livata · Monte Livata",
  lat: 41.93848,
  lon: 13.14296,
  elevation: 1357,
  province: "Roma Capitale",
  description:
    "Vista in diretta da Livata, località sciistica dei Monti Simbruini a nord-ovest di Monte Autore. L'immagine è fornita da Windy.com e pubblicata da meteoblue.",
  imageUrl: windyImage("1712908620"),
  ...windySource,
});

addCuratedWebcam({
  key: "windy-cappadocia-est",
  name: "Cappadocia · est",
  lat: 42.00653,
  lon: 13.27999,
  elevation: 1109,
  province: "L'Aquila",
  description:
    "Webcam rivolta a est da Cappadocia, sull'altopiano dei Marsi. L'immagine è fornita da Windy.com e pubblicata da meteoblue.",
  imageUrl: windyImage("1679668205"),
  ...windySource,
});

addCuratedWebcam({
  key: "windy-cervara-se",
  name: "Cervara di Roma · Campaegli SE",
  lat: 41.98822,
  lon: 13.06799,
  elevation: 1040,
  province: "Roma Capitale",
  description:
    "Vista da sud-est verso Campaegli, Monte Livata e i Monti Simbruini. L'immagine è fornita da Windy.com e pubblicata da meteoblue.",
  imageUrl: windyImage("1541326712"),
  ...windySource,
});

addCuratedWebcam({
  key: "windy-tagliacozzo-est",
  name: "Tagliacozzo · est",
  lat: 42.06933,
  lon: 13.25469,
  elevation: 733,
  province: "L'Aquila",
  description:
    "Webcam sul versante orientale di Tagliacozzo, nella valle del Liri. L'immagine è fornita da Windy.com e pubblicata da meteoblue.",
  imageUrl: windyImage("1642429750"),
  ...windySource,
});

addCuratedWebcam({
  key: "windy-campostaffi-1779",
  name: "Campo Staffi · quota 1779 m",
  lat: 41.92507,
  lon: 13.3375,
  elevation: 1779,
  province: "Frosinone",
  description:
    "Seconda webcam di Campo Staffi, a 1779 m sui Monti Simbruini, distinta da quella della rete Caput Frigoris. L'immagine è fornita da Windy.com e pubblicata da meteoblue.",
  imageUrl: windyImage("1555507686"),
  ...windySource,
});

addCuratedWebcam({
  key: "windy-corcumello",
  name: "Capistrello · Corcumello",
  lat: 42.00882,
  lon: 13.34674,
  elevation: 770,
  province: "L'Aquila",
  description:
    "Webcam da Corcumello, frazione di Capistrello ai margini dei Monti Marsicani. L'immagine è fornita da Windy.com e pubblicata da meteoblue.",
  imageUrl: windyImage("1600682092"),
  ...windySource,
});

addCuratedWebcam({
  key: "windy-tagliacozzo-nord",
  name: "Tagliacozzo · nord",
  lat: 42.08797,
  lon: 13.23607,
  elevation: 807,
  province: "L'Aquila",
  description:
    "Vista settentrionale su Tagliacozzo e sull'altopiano. L'immagine è fornita da Windy.com e pubblicata da meteoblue.",
  imageUrl: windyImage("1644522439"),
  ...windySource,
});

// Terminillo: webcam attive dei partner elencati da Terminillo.eu. Le immagini
// dei feed terminillowebcam.it sono protette da anti-bot, quelle di Hotel Togo
// Palace e Hotel La Lucciola non sono più raggiungibili, quindi non sono incluse.
const pianDeValliLat = 42.4565;
const pianDeValliLon = 12.9785;

addCuratedWebcam({
  key: "scuolasci-terminillo",
  name: "Scuola Sci Terminillo · Togo",
  lat: pianDeValliLat,
  lon: pianDeValliLon,
  elevation: 1620,
  group: "Monti Reatini",
  province: "Rieti",
  description:
    "Vista in diretta sul campo scuola Togo dal piazzale Zamboni di Pian de' Valli, a 1620 m sul Terminillo. Immagine di Scuola Sci Terminillo, pubblicata da Terminillo.eu.",
  imageUrl: "https://wterm.netsons.org/foscam/FoscamCamera_E8ABFAA6C48C/snap/webcamlogo.php",
  imageCredit: "Scuola Sci Terminillo",
  ...terminilloSource,
});

addCuratedWebcam({
  key: "salvatori-sport",
  name: "Salvatori Sport · Piazzale",
  lat: pianDeValliLat,
  lon: pianDeValliLon,
  elevation: 1620,
  group: "Monti Reatini",
  province: "Rieti",
  description:
    "Vista sul piazzale di Pian de' Valli dalla webcam di Salvatori Sport, alle pendici del Terminilluccio. Immagine di Salvatori Sport, pubblicata da Terminillo.eu.",
  imageUrl: "https://wterm.netsons.org/foscam/C1_00626E860B51/snap/webcamlogo.php",
  imageCredit: "Salvatori Sport",
  ...terminilloSource,
});

addCuratedWebcam({
  key: "sfizi-di-iri",
  name: "Sfizi di Iri · Piazzale",
  lat: pianDeValliLat,
  lon: pianDeValliLon,
  elevation: 1620,
  group: "Monti Reatini",
  province: "Rieti",
  description:
    "Vista sul piazzale di Pian de' Valli dalla webcam di Sfizi di Iri, nel cuore della stazione sciistica del Terminillo. Immagine di Sfizi di Iri, pubblicata da Terminillo.eu.",
  imageUrl: "https://wterm.netsons.org/foscam/C1_00626E860AF0/snap/webcamlogo.php",
  imageCredit: "Sfizi di Iri",
  ...terminilloSource,
});

addCuratedWebcam({
  key: "cyclisme-poggionativo",
  name: "Cyclisme Poggio Nativo · Terminilluccio",
  lat: 42.21783,
  lon: 12.79691,
  elevation: 406,
  group: "Appennino Laziale",
  province: "Rieti",
  description:
    "Webcam da Via dei Cerri, a Poggio Nativo, con la telecamera puntata verso il Monte Terminilluccio. Immagine di Cyclisme Poggio Nativo, pubblicata da Terminillo.eu.",
  imageUrl: "https://wterm.netsons.org/foscam/FoscamCamera_E8ABFAA5158D/snap/webcamlogo.php",
  imageCredit: "Cyclisme Poggio Nativo",
  ...terminilloSource,
});

addCuratedWebcam({
  key: "campoforogna",
  name: "Campoforogna · Valle Reatina",
  lat: 42.452942,
  lon: 12.987561,
  elevation: 1675,
  group: "Monti Reatini",
  province: "Rieti",
  description:
    "Vista sulla valle reatina dal piazzale di Campoforogna, a 1675 m sul versante orientale del Terminillo. Immagine di Meteoterminillo.it, pubblicata da Terminillo.eu.",
  imageUrl: "https://www.meteoterminillo.it/webcam/webcam.php",
  imageCredit: "Meteoterminillo.it",
  ...terminilloSource,
});

// Webcam dell'Appennino centrale raccolte con una ricerca mirata su Windy.com /
// meteoblue e WeatherCam.it / MeteoProject. Ogni record conserva il link alla
// pagina di provenienza, il credito del proprietario e le coordinate della camera.
for (const item of webcamsResearched) addCuratedWebcam(item);

const wikiRefugeByKey = new Map(
  wikiRefuges.map((item) => [normalizeName(item.title.replace(/\s*\(.*?\)\s*/g, "")), item]),
);

const osmHutCandidates = hutsRaw.elements
  .map((element) => {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    const name = tags.name?.trim();
    return { element, tags, lat, lon, name };
  })
  .filter(({ lat, lon, name, tags }) => {
    if (!name || lat === null || lon === null) return false;
    if (!inAbruzzo(lat, lon)) return false;
    if (!/^(Rifugio|Rif\.|Bivacco|Capanna|Stazzo|Baita|Ricovero|Casale|Casa|Chalet)\b/i.test(name)) {
      return false;
    }
    if (/^(Rifugio|Bivacco|Capanna)$/i.test(name)) return false;
    if (/bed and breakfast|agriturismo|ristorante|albergo/i.test(tags.tourism ?? "")) return false;
    return true;
  });

const seenHuts = new Set();
const hutRecords = [];
for (const { element, tags, lat, lon, name } of osmHutCandidates) {
  const key = `${normalizeName(name)}-${lat.toFixed(3)}-${lon.toFixed(3)}`;
  if (seenHuts.has(key)) continue;
  seenHuts.add(key);
  const wiki = wikiRefugeByKey.get(normalizeName(name));
  const elevation = tags.ele
    ? Number(String(tags.ele).replace(/[^\d.]/g, "")) || null
    : wiki?.elevation ?? cachedElevation(lat, lon);
  const group = groupOf(lat, lon, elevation);
  const description =
    HUT_DESCRIPTIONS[name] ??
    `${name} è un punto di appoggio nel ${group}${elevation ? `, a ${elevation} m` : ""}. Una base utile per escursioni, trekking e traversate nell'Appennino centrale.`;
  hutRecords.push({
    id: `hut-osm-${element.type}-${element.id}`,
    kind: "hut",
    name,
    lat,
    lon,
    elevation,
    group,
    province: undefined,
    description,
    imageUrl: wiki?.image ?? null,
    imageCredit: wiki?.image ? "Wikipedia / Wikimedia Commons" : null,
    sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
    sourceLabel: "OpenStreetMap",
    tags: ["Rifugio", group],
    featured: HUT_FEATURED.has(name),
  });
}

for (const refuge of wikiRefuges) {
  const name = refuge.title.replace(/\s*\(.*?\)\s*/g, "");
  const key = normalizeName(name);
  const already = hutRecords.some((item) => normalizeName(item.name) === key);
  if (already) continue;
  const lat = refuge.lat ?? (name === "Rifugio Capanna di Sevice" ? 42.1608 : null);
  const lon = refuge.lon ?? (name === "Rifugio Capanna di Sevice" ? 13.367 : null);
  if (lat === null || lon === null) continue;
  const elevation = refuge.elevation ?? cachedElevation(lat, lon);
  const group = groupOf(lat, lon, elevation);
  hutRecords.push({
    id: `hut-wiki-${slugify(name)}`,
    kind: "hut",
    name,
    lat,
    lon,
    elevation,
    group,
    province: provinceFromCategory(refuge.category),
    description:
      HUT_DESCRIPTIONS[name] ??
      `${name} è un rifugio nel ${group}${elevation ? `, a ${elevation} m` : ""}. Un punto di appoggio per escursioni e traversate nell'Appennino centrale.`,
    imageUrl: refuge.image ?? null,
    imageCredit: refuge.image ? "Wikipedia / Wikimedia Commons" : null,
    sourceUrl: refuge.sourceUrl,
    sourceLabel: "Wikipedia",
    tags: ["Rifugio", group],
    featured: HUT_FEATURED.has(name),
  });
}

const knownHutNames = new Set(hutRecords.map((item) => normalizeName(item.name)));
for (const hut of curatedHuts) {
  if (knownHutNames.has(normalizeName(hut.name))) continue;
  knownHutNames.add(normalizeName(hut.name));
  hutRecords.push(curatedPoi(hut, "hut"));
}

const webcamForHut = (name) => {
  const needle = normalizeName(name);
  if (!needle) return null;
  return webcamRecords.find((cam) => {
    const hay = normalizeName(cam.name);
    if (!hay) return false;
    // Un nome di un solo termine (es. "lago") è troppo generico per associare
    // automaticamente una webcam a un rifugio: in quel caso serve una corrispondenza esatta.
    if (needle.split(" ").length < 2) return hay === needle;
    return hay.includes(needle) || needle.includes(hay);
  });
};

for (const hut of hutRecords) {
  if (!hut.imageUrl) {
    const cam = webcamForHut(hut.name);
    if (cam) {
      hut.imageUrl = cam.imageUrl;
      hut.imageCredit = `Webcam ${cam.imageCredit ?? cam.sourceLabel}`;
    }
  }
}

const byFeature = (a, b) =>
  Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
  (b.elevation ?? 0) - (a.elevation ?? 0) ||
  a.name.localeCompare(b.name, "it");

peakRecords.sort(byFeature);
hutRecords.sort(byFeature);
webcamRecords.sort(byFeature);

const meta = {
  generatedAt: "2026-12-08",
  counts: {
    peaks: peakRecords.length,
    huts: hutRecords.length,
    webcams: webcamRecords.length,
    total: peakRecords.length + hutRecords.length + webcamRecords.length,
  },
  sources: [
    { label: "OpenStreetMap", url: "https://www.openstreetmap.org/copyright", license: "ODbL" },
    { label: "Wikipedia / Wikimedia Commons", url: "https://it.wikipedia.org", license: "CC BY-SA" },
    { label: "Open-Meteo", url: "https://open-meteo.com", license: "CC BY 4.0" },
    {
      label: "Ass. AQ Caput Frigoris — webcam Abruzzo e Appennino",
      url: "https://www.caputfrigoris.it/webcam_abruzzo.php",
      license: "Immagini dei rispettivi proprietari",
    },
    {
      label: "MeteoProject / CAI Roma — webcam Rifugio Vincenzo Sebastiani",
      url: "https://stazioni.meteoproject.it/dati/rifugiosebastiani/webcam.php",
      license: "Immagine del proprietario",
    },
    {
      label: "WeatherCam.it / MeteoProject — webcam di Abruzzo, Lazio, Umbria e Marche",
      url: "https://www.weathercam.it/webcam-live/montagna",
      license: "Immagini dei rispettivi proprietari",
    },
    {
      label: "FirenzeMeteo.it — webcam di Campaegli",
      url: "https://www.firenzemeteo.it/webcam/appennino/lazio/webcam-campaegli-cervara-di-roma.php",
      license: "Immagine del proprietario",
    },
    {
      label: "Windy.com / meteoblue — webcam dell'Appennino centrale",
      url: "https://www.meteoblue.com/it/tempo/webcams/42.443N13.558E",
      license: "Immagini dei rispettivi proprietari",
    },
    {
      label: "Terminillo.eu e Meteoterminillo.it — webcam del Terminillo",
      url: "https://www.terminillo.eu/webcam/",
      license: "Immagini dei rispettivi proprietari",
    },
  ],
};

fs.writeFileSync(path.join(outDir, "mountains.json"), JSON.stringify(peakRecords));
fs.writeFileSync(path.join(outDir, "refuges.json"), JSON.stringify(hutRecords));
fs.writeFileSync(path.join(outDir, "webcams.json"), JSON.stringify(webcamRecords));
fs.writeFileSync(path.join(outDir, "meta.json"), JSON.stringify(meta, null, 2));

console.log(meta.counts);
console.log("featured peaks", peakRecords.filter((item) => item.featured).length);
console.log("featured huts", hutRecords.filter((item) => item.featured).length);
console.log("featured cams", webcamRecords.filter((item) => item.featured).length);
console.log(
  "missing elevation",
  [...peakRecords, ...hutRecords].filter((item) => !item.elevation).length,
);
console.log("webcams approx position", webcamRecords.filter((item) => item.accuracy === "approx").length);
