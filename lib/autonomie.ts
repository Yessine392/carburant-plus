// Mode trajet : où faire le plein compte tenu de l'autonomie restante.
import { coutTotal } from "./economie";
import { prixDisponible } from "./tri";
import type { CodeCarburant, StationAffichee } from "./types";

/** On garde 15 % de réserve : on ne compte pas rouler jusqu'à la panne sèche. */
export const MARGE_AUTONOMIE = 0.85;

export interface PlanArret {
  /** Kilomètre du trajet avant lequel il faut s'arrêter. */
  limiteKm: number;
  /** Vrai si l'autonomie suffit pour tout le trajet. */
  suffisante: boolean;
  /** Station conseillée (la moins chère, détour compris, avant la limite), ou null. */
  arretId: string | null;
}

export function planifierArret(
  stations: (StationAffichee & { positionKm?: number })[],
  carburant: CodeCarburant,
  autonomieKm: number,
  distanceTrajetKm: number,
  options: { volume: number; conso?: number },
): PlanArret {
  const limiteKm = autonomieKm * MARGE_AUTONOMIE;
  const suffisante = distanceTrajetKm <= limiteKm;
  let meilleur: { id: string; cout: number } | null = null;
  for (const s of stations) {
    const prix = prixDisponible(s, carburant);
    if (prix === null || s.positionKm === undefined || s.positionKm > limiteKm) continue;
    const cout = coutTotal(prix, options.volume, s.detourKm, options.conso);
    if (!meilleur || cout < meilleur.cout) meilleur = { id: s.id, cout };
  }
  return { limiteKm, suffisante, arretId: suffisante ? null : (meilleur?.id ?? null) };
}
