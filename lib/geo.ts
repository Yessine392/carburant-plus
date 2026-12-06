// Outils géographiques : distances, tracés, couloirs. Aucun appel réseau ici.
import type { Position } from "./types";

const RAYON_TERRE_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

/** Distance à vol d'oiseau entre deux points (formule de haversine), en km. */
export function distanceKm(a: Position, b: Position): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Projection locale équirectangulaire autour d'une latitude de référence :
 * suffisante pour des distances de quelques dizaines de km.
 */
function versPlan(p: Position, latRef: number): { x: number; y: number } {
  return {
    x: rad(p.lon) * Math.cos(rad(latRef)) * RAYON_TERRE_KM,
    y: rad(p.lat) * RAYON_TERRE_KM,
  };
}

/** Distance (km) d'un point à un segment [a, b], et position relative t ∈ [0,1] sur le segment. */
export function distancePointSegment(
  p: Position,
  a: Position,
  b: Position,
): { distance: number; t: number } {
  const latRef = (a.lat + b.lat) / 2;
  const P = versPlan(p, latRef);
  const A = versPlan(a, latRef);
  const B = versPlan(b, latRef);
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 === 0 ? 0 : ((P.x - A.x) * dx + (P.y - A.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const X = A.x + t * dx;
  const Y = A.y + t * dy;
  return { distance: Math.hypot(P.x - X, P.y - Y), t };
}

/** Convertit un tracé [lon, lat][] en positions. */
export const versPositions = (trace: [number, number][]): Position[] =>
  trace.map(([lon, lat]) => ({ lat, lon }));

/**
 * Distance minimale d'un point à un tracé, et kilométrage le long du tracé
 * au point le plus proche (utile pour classer les stations dans l'ordre du trajet).
 */
export function distanceAuTrace(
  p: Position,
  trace: Position[],
): { distance: number; positionKm: number } {
  let meilleure = Infinity;
  let positionKm = 0;
  let cumul = 0;
  for (let i = 0; i < trace.length - 1; i++) {
    const longueur = distanceKm(trace[i], trace[i + 1]);
    const { distance, t } = distancePointSegment(p, trace[i], trace[i + 1]);
    if (distance < meilleure) {
      meilleure = distance;
      positionKm = cumul + t * longueur;
    }
    cumul += longueur;
  }
  if (trace.length === 1) meilleure = distanceKm(p, trace[0]);
  return { distance: meilleure, positionKm };
}

/** Longueur totale d'un tracé en km. */
export function longueurTrace(trace: Position[]): number {
  let total = 0;
  for (let i = 0; i < trace.length - 1; i++) total += distanceKm(trace[i], trace[i + 1]);
  return total;
}

/**
 * Échantillonne un tracé à intervalle régulier (km). Sert à construire le
 * « couloir » de recherche autour d'un itinéraire, sous forme de cercles.
 */
export function echantillonner(trace: Position[], pasKm: number): Position[] {
  if (trace.length === 0) return [];
  const points: Position[] = [trace[0]];
  let reste = pasKm;
  for (let i = 0; i < trace.length - 1; i++) {
    const a = trace[i];
    const b = trace[i + 1];
    const longueur = distanceKm(a, b);
    let parcouru = 0;
    while (longueur - parcouru >= reste) {
      parcouru += reste;
      const t = parcouru / longueur;
      points.push({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t });
      reste = pasKm;
    }
    reste -= longueur - parcouru;
  }
  points.push(trace[trace.length - 1]);
  return points;
}

/** Tracé de repli en ligne droite (quand le calcul d'itinéraire ne répond pas). */
export function ligneDroite(depart: Position, arrivee: Position, nbPoints = 20): Position[] {
  return Array.from({ length: nbPoints + 1 }, (_, i) => ({
    lat: depart.lat + ((arrivee.lat - depart.lat) * i) / nbPoints,
    lon: depart.lon + ((arrivee.lon - depart.lon) * i) / nbPoints,
  }));
}

/**
 * Estimation du temps de détour : on suppose un aller-retour à 40 km/h de moyenne
 * pour rejoindre la station (hors autoroute). Volontairement simple et prudent.
 */
export const VITESSE_DETOUR_KMH = 40;
/** Coefficient de sinuosité route/vol d'oiseau. */
export const SINUOSITE = 1.3;

export function estimerDetour(distanceVolOiseauKm: number, allerRetour = true) {
  const detourKm = distanceVolOiseauKm * SINUOSITE * (allerRetour ? 2 : 1);
  return { detourKm, detourMin: (detourKm / VITESSE_DETOUR_KMH) * 60 };
}

/** Arrondit des coordonnées (≈ 1 km) : meilleur cache et moins de précision transmise. */
export function arrondirCoord(v: number, pas = 0.01): number {
  return Math.round(v / pas) * pas;
}
