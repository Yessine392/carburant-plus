// Mode trajet : où faire le plein compte tenu de l'autonomie restante.
import { CONSO_DEFAUT, coutTotal } from "./economie";
import { estOuverte } from "./horaires";
import { prixDisponible } from "./tri";
import type { CodeCarburant, StationAffichee } from "./types";

/** On garde 15 % de réserve : on ne compte pas rouler jusqu'à la panne sèche. */
export const MARGE_AUTONOMIE = 0.85;

export interface Arret {
  id: string;
  positionKm: number;
  /** Kilomètre avant lequel cet arrêt devait avoir lieu. */
  limiteKm: number;
}

export interface PlanArret {
  /** Kilomètre du trajet avant lequel il faut s'arrêter (premier arrêt). */
  limiteKm: number;
  /** Vrai si l'autonomie suffit pour tout le trajet. */
  suffisante: boolean;
  /** Première station conseillée, ou null. */
  arretId: string | null;
  /** Tous les arrêts conseillés, dans l'ordre du trajet. */
  arrets: Arret[];
  /** Kilomètre où l'on tombe en panne faute de station (null si le plan va au bout). */
  bloqueAuKm: number | null;
}

/** Kilomètres parcourus avec un plein complet (volume / consommation), réserve déduite. */
export function porteePlein(volume: number, conso = CONSO_DEFAUT): number {
  return volume > 0 && conso > 0 ? (volume / conso) * 100 * MARGE_AUTONOMIE : 0;
}

type StationTrajet = StationAffichee & { positionKm?: number };

/**
 * Arrêts successifs sur un long trajet. On part de l'autonomie restante ; après chaque
 * arrêt on repart avec un plein complet. Dans chaque tronçon, on choisit la station la
 * moins chère (détour compris) parmi celles de la seconde moitié du tronçon, pour éviter
 * de s'arrêter trop tôt et de multiplier les pauses ; s'il n'y en a pas, tout le tronçon.
 * Si la durée du trajet est connue, on écarte les stations fermées à l'heure de passage estimée.
 */
export function planifierArrets(
  stations: StationTrajet[],
  carburant: CodeCarburant,
  autonomieKm: number,
  distanceTrajetKm: number,
  options: { volume: number; conso?: number; dureeMin?: number; depart?: Date },
): PlanArret {
  const debut = options.depart ?? new Date();
  const passage = (km: number) =>
    options.dureeMin && distanceTrajetKm > 0
      ? new Date(debut.getTime() + (km / distanceTrajetKm) * options.dureeMin * 60_000)
      : null;
  const premiereLimite = autonomieKm * MARGE_AUTONOMIE;
  const portee = porteePlein(options.volume, options.conso);
  const candidats = stations
    .map((s) => ({ s, prix: prixDisponible(s, carburant) }))
    .filter((c): c is { s: StationTrajet & { positionKm: number }; prix: number } => c.prix !== null && c.s.positionKm !== undefined)
    .filter((c) => {
      const quand = passage(c.s.positionKm);
      return !quand || estOuverte(c.s, quand) !== false;
    });
  const arrets: Arret[] = [];
  let depart = 0;
  let limite = premiereLimite;
  let bloqueAuKm: number | null = null;
  while (limite < distanceTrajetKm && arrets.length < 12) {
    const troncon = candidats.filter((c) => c.s.positionKm > depart && c.s.positionKm <= limite);
    const milieu = depart + (limite - depart) / 2;
    const tard = troncon.filter((c) => c.s.positionKm >= milieu);
    let meilleur: (typeof candidats)[number] | null = null;
    let meilleurCout = Infinity;
    for (const c of tard.length ? tard : troncon) {
      const cout = coutTotal(c.prix, options.volume, c.s.detourKm, options.conso);
      if (cout < meilleurCout) {
        meilleur = c;
        meilleurCout = cout;
      }
    }
    if (!meilleur) {
      bloqueAuKm = limite;
      break;
    }
    arrets.push({ id: meilleur.s.id, positionKm: meilleur.s.positionKm, limiteKm: limite });
    depart = meilleur.s.positionKm;
    // Sans portée connue (volume nul), on ne peut pas prévoir la suite.
    if (portee <= 0) break;
    limite = depart + portee;
  }
  return {
    limiteKm: premiereLimite,
    suffisante: distanceTrajetKm <= premiereLimite,
    arretId: arrets[0]?.id ?? null,
    arrets,
    bloqueAuKm,
  };
}
