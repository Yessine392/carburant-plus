// Couleur d'une pastille selon le prix relatif dans la zone : vert → ambre → rouge.

export type Niveau = "bon" | "moyen" | "cher" | "inconnu";

/** Quantile simple sur un tableau trié. */
function quantile(tries: number[], q: number): number {
  if (tries.length === 0) return NaN;
  const i = (tries.length - 1) * q;
  const bas = Math.floor(i);
  const haut = Math.ceil(i);
  return tries[bas] + (tries[haut] - tries[bas]) * (i - bas);
}

/**
 * Prépare une fonction de classement à partir des prix de la zone.
 * On utilise les 10e et 90e centiles pour ne pas être faussé par une station aberrante.
 */
export function echellePrix(prix: number[]): (p: number | null) => Niveau {
  const tries = [...prix].filter((p) => p > 0).sort((a, b) => a - b);
  const bas = quantile(tries, 0.1);
  const haut = quantile(tries, 0.9);
  return (p) => {
    if (p === null || tries.length === 0) return "inconnu";
    if (haut - bas < 0.005) return "bon"; // prix quasi identiques : tout est « bon »
    const t = (p - bas) / (haut - bas);
    if (t <= 0.34) return "bon";
    if (t <= 0.67) return "moyen";
    return "cher";
  };
}
