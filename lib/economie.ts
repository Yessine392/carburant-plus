// Calcul de l'économie réalisée en faisant le plein dans une station.

/** Volume de plein par défaut (litres), réglable par l'utilisateur. */
export const VOLUME_DEFAUT = 50;
/** Consommation moyenne utilisée pour estimer le coût d'un détour (L/100 km). */
export const CONSO_DEFAUT = 6.5;

/** Moyenne des prix valides (null si aucun prix). */
export function moyenne(prix: (number | null | undefined)[]): number | null {
  const valides = prix.filter((p): p is number => typeof p === "number" && p > 0);
  if (valides.length === 0) return null;
  return valides.reduce((s, p) => s + p, 0) / valides.length;
}

/**
 * Économie (en €) d'un plein de `volume` litres au prix `prix` par rapport au prix `reference`.
 * Positive = on économise ; négative = c'est plus cher que la référence.
 * Arrondie au centime.
 */
export function economiePlein(prix: number, reference: number, volume = VOLUME_DEFAUT): number {
  if (!(volume > 0)) return 0;
  return Math.round((reference - prix) * volume * 100) / 100;
}

/** Coût (€) d'un détour en carburant : km × conso/100 × prix. */
export function coutDetour(detourKm: number, prix: number, conso = CONSO_DEFAUT): number {
  return (Math.max(0, detourKm) * conso * prix) / 100;
}

/** Coût total d'un plein en tenant compte du détour pour aller à la station. */
export function coutTotal(prix: number, volume: number, detourKm: number, conso = CONSO_DEFAUT): number {
  return prix * volume + coutDetour(detourKm, prix, conso);
}

const formatEuros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const formatPrix = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** « 4,20 € » */
export const euros = (v: number) => formatEuros.format(v).replace(/ | /g, " ");
/** « 1,889 » (prix au litre, 3 décimales comme à la pompe) */
export const prixLitre = (v: number) => formatPrix.format(v);

/** Phrase d'économie affichée sous une station. */
export function phraseEconomie(prix: number, reference: number | null, volume = VOLUME_DEFAUT): string | null {
  if (reference === null) return null;
  const e = economiePlein(prix, reference, volume);
  if (Math.abs(e) < 0.05) return `Dans la moyenne autour de vous pour ${volume} L`;
  if (e > 0) return `En faisant le plein de ${volume} L ici, vous économisez ${euros(e)} par rapport à la moyenne autour de vous`;
  return `Un plein de ${volume} L coûte ${euros(-e)} de plus que la moyenne autour de vous`;
}
