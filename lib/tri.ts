// Tri des stations : prix, distance ou « meilleur compromis ».
import type { CodeCarburant, ModeTri, StationAffichee } from "./types";
import { coutTotal, CONSO_DEFAUT, VOLUME_DEFAUT } from "./economie";

/** Prix exploitable d'un carburant (null si absent ou en rupture). */
export function prixDisponible(s: StationAffichee | { carburants: StationAffichee["carburants"] }, c: CodeCarburant): number | null {
  const info = s.carburants[c];
  if (!info || info.prix === null || info.rupture) return null;
  return info.prix;
}

export interface OptionsTri {
  volume?: number;
  conso?: number;
}

/**
 * Trie les stations sans modifier le tableau d'origine.
 * Les stations sans prix pour le carburant choisi sont toujours placées à la fin.
 * - prix : du moins cher au plus cher (à égalité, la plus proche d'abord) ;
 * - distance : de la plus proche à la plus lointaine ;
 * - compromis : coût total du plein + coût en carburant du détour.
 */
export function trierStations(
  stations: StationAffichee[],
  carburant: CodeCarburant,
  mode: ModeTri,
  { volume = VOLUME_DEFAUT, conso = CONSO_DEFAUT }: OptionsTri = {},
): StationAffichee[] {
  const cle = (s: StationAffichee): number => {
    const p = prixDisponible(s, carburant);
    if (mode === "distance") return s.distanceKm;
    if (p === null) return Infinity;
    if (mode === "prix") return p;
    return coutTotal(p, volume, s.detourKm, conso);
  };
  return [...stations].sort((a, b) => {
    const pa = prixDisponible(a, carburant) === null ? 1 : 0;
    const pb = prixDisponible(b, carburant) === null ? 1 : 0;
    if (pa !== pb) return pa - pb;
    const d = cle(a) - cle(b);
    if (d !== 0 && Number.isFinite(d)) return d;
    return a.distanceKm - b.distanceKm;
  });
}
