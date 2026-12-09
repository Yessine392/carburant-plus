// Historique des prix d'une station sur 30 jours.
// Les fichiers public/historique/<département>.json sont produits chaque nuit par la
// tâche « Données quotidiennes » : pour chaque station et chaque carburant, seuls les
// changements de prix sont gardés ([indice du jour, prix]).
import { departementDepuisCp } from "./tendance";
import type { CodeCarburant } from "./types";

export interface FichierHistorique {
  jours: string[];
  stations: Record<string, Partial<Record<CodeCarburant, [number, number][]>>>;
}

export interface HistoriqueStation {
  jours: string[];
  /** Un prix par jour (null avant le premier prix connu). */
  prix: (number | null)[];
  min: number;
  max: number;
  /** Nombre de changements de prix sur la période. */
  changements: number;
}

/** Reconstitue la série jour par jour en prolongeant le dernier prix connu. */
export function serieStation(
  fichier: FichierHistorique,
  idStation: string,
  carburant: CodeCarburant,
): HistoriqueStation | null {
  const points = fichier.stations[idStation]?.[carburant];
  if (!points?.length) return null;
  const prix: (number | null)[] = [];
  let k = 0;
  let courant: number | null = null;
  for (let i = 0; i < fichier.jours.length; i++) {
    while (k < points.length && points[k][0] <= i) courant = points[k++][1];
    prix.push(courant);
  }
  const connus = prix.filter((v): v is number => v !== null);
  if (connus.length < 2) return null;
  return {
    jours: fichier.jours,
    prix,
    min: Math.min(...connus),
    max: Math.max(...connus),
    changements: points.length - 1,
  };
}

/** Position du prix actuel entre le plus bas et le plus haut des 30 jours (0 = plus bas). */
export function positionDansPeriode(h: HistoriqueStation, actuel: number): number {
  return h.max === h.min ? 0.5 : Math.min(1, Math.max(0, (actuel - h.min) / (h.max - h.min)));
}

/** Petite phrase pour situer le prix du jour par rapport aux 30 derniers jours. */
export function phraseHistorique(h: HistoriqueStation, actuel: number): string {
  if (h.max - h.min < 0.005) return "Prix stable depuis 30 jours.";
  const p = positionDansPeriode(h, actuel);
  if (p <= 0.15) return "Proche du prix le plus bas des 30 derniers jours.";
  if (p >= 0.85) return "Proche du prix le plus haut des 30 derniers jours.";
  return "Dans la moyenne des 30 derniers jours.";
}

const cache = new Map<string, Promise<FichierHistorique | null>>();

/** Charge (une fois par département) le fichier d'historique ; null s'il n'existe pas. */
export function chargerHistorique(cp: string): Promise<FichierHistorique | null> {
  const dep = departementDepuisCp(cp);
  if (!dep) return Promise.resolve(null);
  let p = cache.get(dep);
  if (!p) {
    p = fetch(`/historique/${dep}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<FichierHistorique>) : null))
      .catch(() => null);
    p.then((f) => {
      if (!f) cache.delete(dep); // nouvel essai à la prochaine ouverture
    });
    cache.set(dep, p);
  }
  return p;
}

/** Texte prérempli pour signaler un prix faux sur prix-carburants.gouv.fr. */
export function texteSignalement(s: {
  id: string;
  adresse: string;
  cp: string;
  ville: string;
  carburant: string;
  prixAffiche: number | null;
}): string {
  const prix = s.prixAffiche !== null ? `${s.prixAffiche.toLocaleString("fr-FR", { minimumFractionDigits: 3 })} €/L` : "non affiché";
  const date = new Date().toLocaleDateString("fr-FR");
  return [
    "Bonjour,",
    `Le prix affiché pour la station n° ${s.id} (${s.adresse}, ${s.cp} ${s.ville}) ne correspond pas au prix pratiqué.`,
    `Carburant : ${s.carburant}. Prix publié : ${prix}. Prix constaté sur place le ${date} : … €/L.`,
    "Merci de faire corriger l'information.",
  ].join("\n");
}

export const URL_CONTACT_PRIX_CARBURANTS = "https://www.prix-carburants.gouv.fr/contact/";
