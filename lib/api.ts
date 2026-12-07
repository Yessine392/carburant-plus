// Accès aux données ouvertes (côté serveur uniquement) :
// - prix des carburants : data.economie.gouv.fr (Opendatasoft Explore v2.1) ;
// - géocodage : Géoplateforme de l'IGN ;
// - itinéraire : serveur public OSRM, avec repli en ligne droite.
// Les appels passent par nos routes API : le navigateur ne contacte jamais ces services
// directement, et les résultats sont mis en cache 10 minutes.
import "server-only";
import { cacheLife } from "next/cache";
import { CODES_CARBURANTS } from "./carburants";
import { distanceAuTrace, distanceKm, echantillonner, ligneDroite, longueurTrace, versPositions } from "./geo";
import { geocodageDemo, modeDemo, stationsDemo } from "./demo";
import enseignes from "@/donnees/enseignes.json";
import type {
  Borne,
  CodeCarburant,
  HoraireJour,
  Position,
  ReponseBornes,
  ReponseStations,
  ReponseTrajet,
  Station,
  StationTrajet,
} from "./types";

const BASE_ODS =
  "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records";
const URL_GEOCODAGE = "https://data.geopf.fr/geocodage/search";
const URL_OSRM = "https://router.project-osrm.org/route/v1/driving";
const URL_OSRM_TABLE = "https://router.project-osrm.org/table/v1/driving";
/** Nombre de stations (les moins chères) dont on calcule le détour réel par la route. */
const DETOURS_REELS = 40;
const ENSEIGNES = enseignes as Record<string, string>;
const USER_AGENT = "CarburantPlus/1.0 (application libre Code Commun)";

/** L'API Opendatasoft renvoie au plus 100 enregistrements par page. */
const TAILLE_PAGE = 100;
/** Plafond de stations renvoyées autour d'un point (les moins chères d'abord). */
export const MAX_STATIONS = 300;

/** Champs demandés à l'API (noms exacts du jeu de données, vérifiés le 6/12/2026). */
const CHAMPS = [
  "id",
  "adresse",
  "ville",
  "cp",
  "pop",
  "geom",
  "horaires",
  "horaires_automate_24_24",
  "services_service",
  ...CODES_CARBURANTS.flatMap((c) => [`${c}_prix`, `${c}_maj`, `${c}_rupture_type`]),
].join(",");

/** Enregistrement brut tel que renvoyé par l'API. */
export type EnregistrementBrut = Record<string, unknown> & {
  id: number | string;
  geom?: { lat: number; lon: number } | null;
};

export class ErreurSource extends Error {
  constructor(
    message: string,
    public statut = 502,
  ) {
    super(message);
  }
}

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

/** Convertit « 07.30 » en « 07:30 ». */
const heure = (v: unknown) => (typeof v === "string" ? v.replace(".", ":") : "");

/** Lit le champ `horaires` (JSON sérialisé en texte dans le jeu de données). */
export function lireHoraires(brut: unknown): HoraireJour[] {
  if (typeof brut !== "string" || !brut) return [];
  try {
    const obj = JSON.parse(brut) as { jour?: unknown };
    const jours = Array.isArray(obj.jour) ? obj.jour : obj.jour ? [obj.jour] : [];
    return jours.map((j: Record<string, unknown>) => {
      const h = j.horaire;
      const liste = Array.isArray(h) ? h : h ? [h] : [];
      return {
        jour: String(j["@nom"] ?? ""),
        ferme: j["@ferme"] === "1",
        plages: liste
          .map((p: Record<string, unknown>) => ({ ouverture: heure(p["@ouverture"]), fermeture: heure(p["@fermeture"]) }))
          // « 01.00 - 01.00 » est une valeur de remplissage sans signification
          .filter((p) => p.ouverture && p.fermeture && p.ouverture !== p.fermeture),
      };
    });
  } catch {
    return [];
  }
}

const nombre = (v: unknown): number | null => {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Met en forme une adresse en majuscules (« 12 RUE DE LA GARE » → « 12 Rue de la Gare »). */
export function joliTexte(t: string): string {
  if (!t || t !== t.toUpperCase()) return t;
  const petits = new Set(["de", "du", "des", "la", "le", "les", "et", "à", "au", "aux", "d", "l", "sur", "en"]);
  return t
    .toLowerCase()
    .split(/(\s+|-|')/)
    .map((m, i) => (i > 0 && petits.has(m) ? m : m.charAt(0).toUpperCase() + m.slice(1)))
    .join("");
}

/** Transforme un enregistrement brut en station propre, ou null si inexploitable. */
export function normaliserStation(r: EnregistrementBrut): Station | null {
  const lat = r.geom?.lat;
  const lon = r.geom?.lon;
  if (typeof lat !== "number" || typeof lon !== "number") return null;
  const carburants = Object.fromEntries(
    CODES_CARBURANTS.map((c) => {
      const rupture = r[`${c}_rupture_type`];
      return [
        c,
        {
          prix: nombre(r[`${c}_prix`]),
          maj: typeof r[`${c}_maj`] === "string" ? (r[`${c}_maj`] as string) : null,
          rupture: rupture === "temporaire" || rupture === "definitive" ? rupture : null,
        },
      ];
    }),
  ) as Station["carburants"];
  return {
    id: String(r.id),
    adresse: joliTexte(String(r.adresse ?? "")),
    ville: joliTexte(String(r.ville ?? "")),
    cp: String(r.cp ?? ""),
    lat,
    lon,
    type: r.pop === "A" ? "autoroute" : "route",
    automate24: r.horaires_automate_24_24 === "Oui",
    services: Array.isArray(r.services_service) ? (r.services_service as string[]) : [],
    horaires: lireHoraires(r.horaires),
    carburants,
    enseigne: ENSEIGNES[String(r.id)] ?? null,
  };
}

// ---------------------------------------------------------------------------
// Appels à l'API des prix
// ---------------------------------------------------------------------------

async function requeteODS(params: Record<string, string>): Promise<{ total_count: number; results: EnregistrementBrut[] }> {
  const url = `${BASE_ODS}?${new URLSearchParams({ select: CHAMPS, ...params })}`;
  const rep = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(9000) });
  if (rep.status === 429) throw new ErreurSource("Le service des prix est très sollicité, réessayez dans un instant.", 503);
  if (!rep.ok) throw new ErreurSource(`Le service des prix a répondu ${rep.status}.`);
  return rep.json();
}

/**
 * Récupère toutes les pages d'une requête (100 par page), dans la limite de `max`.
 * La première page donne le total ; les suivantes sont demandées en parallèle.
 */
async function toutesLesPages(params: Record<string, string>, max: number) {
  const premiere = await requeteODS({ ...params, limit: String(TAILLE_PAGE), offset: "0" });
  const total = Math.min(premiere.total_count, max);
  const offsets: number[] = [];
  for (let o = TAILLE_PAGE; o < total; o += TAILLE_PAGE) offsets.push(o);
  const suivantes = await Promise.all(
    offsets.map((o) => requeteODS({ ...params, limit: String(Math.min(TAILLE_PAGE, total - o)), offset: String(o) })),
  );
  return {
    enregistrements: [premiere, ...suivantes].flatMap((p) => p.results),
    tronque: premiere.total_count > max,
  };
}

const pointWKT = (p: Position) => `geom'POINT(${p.lon.toFixed(5)} ${p.lat.toFixed(5)})'`;

const normaliserTout = (liste: EnregistrementBrut[]) =>
  liste.map(normaliserStation).filter((s): s is Station => s !== null);

/**
 * Stations vendant `carburant` dans un rayon donné, les moins chères d'abord.
 * Mis en cache 10 minutes (le flux officiel est rafraîchi toutes les 10 minutes).
 * Les coordonnées sont arrondies à ~1 km avant l'appel : le cache est mieux partagé
 * et la position exacte de l'utilisateur ne quitte jamais notre serveur.
 */
export async function stationsAutour(
  lat: number,
  lon: number,
  rayonKm: number,
  carburant: CodeCarburant,
): Promise<ReponseStations> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  if (modeDemo()) {
    const demo = normaliserTout(stationsDemo({ lat, lon }, rayonKm + 1, 12 + rayonKm * 6));
    return { stations: demo, recupereLe: new Date().toISOString(), tronque: false };
  }
  // +1 km pour compenser l'arrondi ; le filtrage exact est fait dans l'interface.
  const where = `within_distance(geom, ${pointWKT({ lat, lon })}, ${rayonKm + 1}km) and ${carburant}_prix is not null`;
  const { enregistrements, tronque } = await toutesLesPages({ where, order_by: `${carburant}_prix asc` }, MAX_STATIONS);
  return { stations: normaliserTout(enregistrements), recupereLe: new Date().toISOString(), tronque };
}

/** Stations par identifiants (favoris, lien partagé). */
export async function stationsParIds(ids: string[]): Promise<ReponseStations> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  const propres = ids.filter((id) => /^\d{5,9}$/.test(id)).slice(0, 20);
  if (propres.length === 0) return { stations: [], recupereLe: new Date().toISOString(), tronque: false };
  if (modeDemo()) return { stations: [], recupereLe: new Date().toISOString(), tronque: false };
  const { results } = await requeteODS({ where: `id in (${propres.join(",")})`, limit: "20" });
  return { stations: normaliserTout(results), recupereLe: new Date().toISOString(), tronque: false };
}


// ---------------------------------------------------------------------------
// Géocodage (IGN)
// ---------------------------------------------------------------------------

export interface ResultatGeocodage {
  libelle: string;
  detail: string;
  lat: number;
  lon: number;
  type: string;
}

export async function geocoder(q: string): Promise<ResultatGeocodage[]> {
  "use cache";
  cacheLife("days");
  if (modeDemo()) return geocodageDemo(q);
  const url = `${URL_GEOCODAGE}?${new URLSearchParams({ q, limit: "6", index: "address", autocomplete: "1" })}`;
  const rep = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(6000) });
  if (!rep.ok) throw new ErreurSource(`Le service de géocodage a répondu ${rep.status}.`);
  const json = (await rep.json()) as {
    features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[];
  };
  const vus = new Set<string>();
  return (json.features ?? []).map((f) => ({
    libelle: f.properties.type === "municipality" ? f.properties.city : f.properties.label,
    detail: [f.properties.postcode, f.properties.context].filter(Boolean).join(" · "),
    lon: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
    type: f.properties.type,
  })).filter((r) => {
    // Le géocodeur renvoie parfois deux fois le même lieu : on ne garde que le premier.
    const cle = `${r.libelle}|${r.detail}`;
    if (vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Itinéraire (OSRM) et stations le long du trajet
// ---------------------------------------------------------------------------

/** Garde au plus `max` points d'un tracé (sous-échantillonnage régulier, extrémités conservées). */
function alleger(trace: [number, number][], max: number): [number, number][] {
  if (trace.length <= max) return trace;
  const pas = (trace.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => trace[Math.round(i * pas)]);
}

async function itineraireOSRM(depart: Position, arrivee: Position) {
  const url = `${URL_OSRM}/${depart.lon},${depart.lat};${arrivee.lon},${arrivee.lat}?overview=simplified&geometries=geojson`;
  const rep = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(7000) });
  if (!rep.ok) throw new Error(`OSRM ${rep.status}`);
  const json = (await rep.json()) as {
    code: string;
    routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
  };
  const route = json.routes?.[0];
  if (json.code !== "Ok" || !route) throw new Error(`OSRM ${json.code}`);
  return {
    trace: alleger(route.geometry.coordinates, 400),
    distanceKm: route.distance / 1000,
    dureeMin: route.duration / 60,
  };
}

/**
 * Détour réel par la route pour chaque station : temps (départ → station → arrivée)
 * moins temps du trajet direct. Le sens de circulation est pris en compte : une
 * station d'autoroute située de l'autre côté donne naturellement un grand détour.
 * Une seule requête « table » OSRM pour toutes les stations.
 */
async function detoursOSRM(depart: Position, arrivee: Position, stations: Position[], direct: { dureeMin: number; distanceKm: number }) {
  const pts = [depart, ...stations, arrivee].map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const n = stations.length;
  const sources = Array.from({ length: n + 1 }, (_, i) => i).join(";");
  const destinations = Array.from({ length: n + 1 }, (_, i) => i + 1).join(";");
  const url = `${URL_OSRM_TABLE}/${pts}?sources=${sources}&destinations=${destinations}&annotations=duration,distance`;
  const rep = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(7000) });
  if (!rep.ok) throw new Error(`OSRM table ${rep.status}`);
  const json = (await rep.json()) as { code: string; durations?: (number | null)[][]; distances?: (number | null)[][] };
  if (json.code !== "Ok" || !json.durations || !json.distances) throw new Error(`OSRM table ${json.code}`);
  const { durations: t, distances: d } = json;
  return stations.map((_, i) => {
    const aller = t[0][i];
    const retour = t[i + 1][n];
    const dAller = d[0][i];
    const dRetour = d[i + 1][n];
    if (aller == null || retour == null || dAller == null || dRetour == null) return null;
    return {
      detourMin: Math.max(0, (aller + retour) / 60 - direct.dureeMin),
      detourKm: Math.max(0, (dAller + dRetour) / 1000 - direct.distanceKm),
    };
  });
}

/**
 * Calcule l'itinéraire puis cherche les stations les moins chères à moins de
 * `couloirKm` du tracé. Si OSRM ne répond pas, on se replie sur une ligne droite
 * et un couloir élargi.
 */
export async function stationsSurTrajet(
  depart: Position,
  arrivee: Position,
  couloirKm: number,
  carburant: CodeCarburant,
): Promise<ReponseTrajet> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });

  let itineraire: { trace: [number, number][]; distanceKm: number; dureeMin: number };
  let source: ReponseTrajet["source"] = "osrm";
  try {
    itineraire = await itineraireOSRM(depart, arrivee);
  } catch {
    // Repli : ligne droite, durée estimée à 80 km/h, couloir élargi de 50 %.
    source = "ligne-droite";
    const pts = ligneDroite(depart, arrivee, 40);
    const d = longueurTrace(pts);
    itineraire = { trace: pts.map((p) => [p.lon, p.lat]), distanceKm: d * 1.25, dureeMin: ((d * 1.25) / 80) * 60 };
  }
  const couloir = source === "osrm" ? couloirKm : couloirKm * 1.5;
  const positions = versPositions(itineraire.trace);

  // Couloir = union de cercles le long du tracé (au plus ~60 cercles pour garder une URL raisonnable).
  const longueur = longueurTrace(positions);
  const pas = Math.max(couloir * 1.4, longueur / 60);
  const rayon = Math.max(couloir, pas / 2 + 0.5);
  const cercles = echantillonner(positions, pas);
  const where = `(${cercles.map((p) => `within_distance(geom, ${pointWKT(p)}, ${rayon.toFixed(1)}km)`).join(" or ")}) and ${carburant}_prix is not null`;

  const { enregistrements } = modeDemo()
    ? { enregistrements: cercles.flatMap((c, i) => (i % 3 === 0 ? stationsDemo(c, couloir * 2, 6) : [])) }
    : await toutesLesPages({ where, order_by: `${carburant}_prix asc` }, 200);
  const stations: StationTrajet[] = normaliserTout(enregistrements)
    .map((s) => {
      const { distance, positionKm } = distanceAuTrace(s, positions);
      return { ...s, distanceTraceKm: distance, positionKm };
    })
    .filter((s) => s.distanceTraceKm <= couloir);

  // Détour réel pour les stations les moins chères (déjà triées par prix croissant).
  if (source === "osrm" && !modeDemo() && stations.length) {
    const candidates = stations.slice(0, DETOURS_REELS);
    try {
      const detours = await detoursOSRM(depart, arrivee, candidates, itineraire);
      candidates.forEach((s, i) => {
        const d = detours[i];
        if (d) Object.assign(s, { detourMin: d.detourMin, detourKm: d.detourKm, detourReel: true });
      });
    } catch {
      /* repli : l'interface estime le détour à partir de la distance au tracé */
    }
  }

  return {
    trace: itineraire.trace,
    distanceKm: itineraire.distanceKm,
    dureeMin: itineraire.dureeMin,
    source,
    stations,
    recupereLe: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Bornes de recharge (IRVE consolidé, publié sur odre.opendatasoft.com)
// ---------------------------------------------------------------------------

const BASE_IRVE = "https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/bornes-irve/records";
/** Une ligne du jeu de données = un point de charge : on regroupe par station. */
const GROUPES_IRVE = [
  "id_station_itinerance",
  "nom_station",
  "adresse_station",
  "nom_enseigne",
  "nom_operateur",
  "consolidated_latitude",
  "consolidated_longitude",
  "prise_type_combo_ccs",
  "prise_type_2",
  "prise_type_chademo",
  "prise_type_ef",
  "gratuit",
  "condition_acces",
  "horaires",
  "tarification",
];
export const MAX_BORNES = 300;

const vrai = (v: unknown) => v === true || (typeof v === "string" && ["true", "1", "oui"].includes(v.toLowerCase()));
/** Texte propre : valeurs de remplissage écartées, majuscules adoucies, accents mal encodés réparés. */
const texte = (v: unknown) =>
  typeof v === "string" && v !== "Non concerné" ? joliTexte(v.trim().replace(/Accčs/g, "Accès")) : "";

export async function bornesAutour(lat: number, lon: number, rayonKm: number): Promise<ReponseBornes> {
  "use cache";
  cacheLife({ stale: 1800, revalidate: 3600, expire: 86400 });
  if (modeDemo()) {
    const bornes: Borne[] = stationsDemo({ lat, lon }, rayonKm, 15).map((s, i) => ({
      id: `demo-${s.id}`,
      nom: `Borne démo ${i + 1}`,
      adresse: String(s.adresse),
      enseigne: ["Ionity", "Tesla", "Freshmile", "Izivia"][i % 4],
      operateur: "Démo",
      lat: s.geom!.lat,
      lon: s.geom!.lon,
      puissanceKw: [22, 50, 150, 350, 7][i % 5],
      pointsDeCharge: 1 + (i % 6),
      prises: { ccs: i % 5 > 0, type2: true, chademo: i % 3 === 0, domestique: i % 4 === 0 },
      gratuit: i % 7 === 0,
      acces: "Accès libre",
      horaires: "24/7",
      tarif: "0,45 € / kWh",
      maj: new Date().toISOString().slice(0, 10),
    }));
    return { bornes, recupereLe: new Date().toISOString(), tronque: false };
  }
  // Ce jeu de données n'a pas de champ géographique exploitable : on filtre sur un cadre.
  const dLat = (rayonKm + 1) / 111;
  const dLon = (rayonKm + 1) / (111 * Math.cos((lat * Math.PI) / 180));
  const where = [
    `consolidated_latitude >= ${(lat - dLat).toFixed(4)}`,
    `consolidated_latitude <= ${(lat + dLat).toFixed(4)}`,
    `consolidated_longitude >= ${(lon - dLon).toFixed(4)}`,
    `consolidated_longitude <= ${(lon + dLon).toFixed(4)}`,
  ].join(" and ");
  const params = new URLSearchParams({
    where,
    select: `${GROUPES_IRVE.join(",")},max(puissance_nominale) as puissance,count(*) as pdc,max(date_maj) as maj`,
    group_by: GROUPES_IRVE.join(","),
    limit: "5000",
  });
  const rep = await fetch(`${BASE_IRVE}?${params}`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(9000) });
  if (rep.status === 429) throw new ErreurSource("Le service des bornes est très sollicité, réessayez dans un instant.", 503);
  if (!rep.ok) throw new ErreurSource(`Le service des bornes a répondu ${rep.status}.`);
  const { results = [] } = (await rep.json()) as { results?: Record<string, unknown>[] };

  // Plusieurs groupes peuvent décrire la même station (prises différentes) : on fusionne.
  const parId = new Map<string, Borne>();
  for (const r of results) {
    const la = Number(r.consolidated_latitude);
    const lo = Number(r.consolidated_longitude);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
    const id = texte(r.id_station_itinerance) || `${texte(r.nom_station)}@${la.toFixed(5)},${lo.toFixed(5)}`;
    const puissance = Number(r.puissance) || 0;
    // Certains opérateurs déclarent la puissance en W au lieu de kW.
    const kw = puissance > 1000 ? puissance / 1000 : puissance;
    const existant = parId.get(id);
    if (existant) {
      existant.puissanceKw = Math.max(existant.puissanceKw, kw);
      existant.pointsDeCharge += Number(r.pdc) || 0;
      existant.prises.ccs ||= vrai(r.prise_type_combo_ccs);
      existant.prises.type2 ||= vrai(r.prise_type_2);
      existant.prises.chademo ||= vrai(r.prise_type_chademo);
      existant.prises.domestique ||= vrai(r.prise_type_ef);
      continue;
    }
    parId.set(id, {
      id,
      nom: texte(r.nom_station) || "Station de recharge",
      adresse: texte(r.adresse_station),
      enseigne: texte(r.nom_enseigne) || texte(r.nom_operateur) || "Opérateur inconnu",
      operateur: texte(r.nom_operateur),
      lat: la,
      lon: lo,
      puissanceKw: kw,
      pointsDeCharge: Number(r.pdc) || 0,
      prises: {
        ccs: vrai(r.prise_type_combo_ccs),
        type2: vrai(r.prise_type_2),
        chademo: vrai(r.prise_type_chademo),
        domestique: vrai(r.prise_type_ef),
      },
      gratuit: vrai(r.gratuit),
      acces: texte(r.condition_acces),
      horaires: texte(r.horaires),
      tarif: texte(r.tarification).slice(0, 300),
      maj: typeof r.maj === "string" ? r.maj.slice(0, 10) : null,
    });
  }
  const centre = { lat, lon };
  const toutes = [...parId.values()]
    .map((b) => ({ b, d: distanceKm(centre, b) }))
    .filter(({ d }) => d <= rayonKm + 1)
    .sort((x, y) => x.d - y.d);
  return {
    bornes: toutes.slice(0, MAX_BORNES).map(({ b }) => b),
    recupereLe: new Date().toISOString(),
    tronque: toutes.length > MAX_BORNES,
  };
}
