// Fraîcheur des prix : « mis à jour il y a 2 h », grisé au-delà de 48 h.

/** Au-delà de ce délai (heures), un prix est considéré comme ancien et grisé. */
export const SEUIL_PERIME_HEURES = 48;

/** Âge d'une date ISO en heures (null si date absente ou invalide). */
export function ageEnHeures(iso: string | null | undefined, maintenant = new Date()): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, (maintenant.getTime() - t) / 3_600_000);
}

/** Vrai si le prix date de plus de 48 h (ou si sa date est inconnue). */
export function estPerime(iso: string | null | undefined, maintenant = new Date()): boolean {
  const age = ageEnHeures(iso, maintenant);
  return age === null || age > SEUIL_PERIME_HEURES;
}

/** Libellé humain de l'ancienneté : « à l'instant », « il y a 25 min », « il y a 2 h », « il y a 3 j ». */
export function libelleFraicheur(iso: string | null | undefined, maintenant = new Date()): string {
  const age = ageEnHeures(iso, maintenant);
  if (age === null) return "date inconnue";
  const minutes = Math.floor(age * 60);
  if (minutes < 2) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.floor(age);
  if (heures < 48) return `il y a ${heures} h`;
  const jours = Math.floor(age / 24);
  if (jours < 60) return `il y a ${jours} j`;
  const mois = Math.floor(jours / 30);
  return `il y a ${mois} mois`;
}
