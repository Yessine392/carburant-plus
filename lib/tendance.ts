// Tendance des prix sur 30 jours et prix dans les pays frontaliers.
import type { CodeCarburant } from "./types";

export interface ReponseTendance {
  carburant: CodeCarburant;
  /** Dates (AAAA-MM-JJ) des points, du plus ancien au plus récent. */
  jours: string[];
  /** Moyenne nationale par jour (null si absente). */
  national: (number | null)[];
  /** Moyenne du département demandé par jour, si connu. */
  departement: { code: string; prix: (number | null)[] } | null;
  /** Pays frontaliers proches du département (prix moyen hebdomadaire). */
  frontaliers: { code: string; nom: string; prix: number | null }[];
  /** Prix moyen français de la même semaine (référence des frontaliers). */
  franceSemaine: number | null;
  semaine: string | null;
}

/** Départements frontaliers → pays voisins couverts par le bulletin européen. */
export const VOISINS: Record<string, string[]> = {
  "59": ["BE"],
  "02": ["BE"],
  "08": ["BE"],
  "55": ["BE", "LU"],
  "54": ["BE", "LU"],
  "57": ["LU", "DE"],
  "67": ["DE"],
  "68": ["DE"],
  "64": ["ES"],
  "65": ["ES"],
  "31": ["ES"],
  "09": ["ES"],
  "66": ["ES"],
  "06": ["IT"],
  "04": ["IT"],
  "05": ["IT"],
  "73": ["IT"],
  "74": ["IT"],
};

/** Code département à partir du code postal (Corse regroupée en « 20 »). */
export function departementDepuisCp(cp: string): string | null {
  if (!/^\d{5}$/.test(cp)) return null;
  return cp.startsWith("97") ? cp.slice(0, 3) : cp.slice(0, 2);
}

/** Le bulletin européen ne distingue que l'Euro-super 95, le gazole et le GPL. */
export function codeBulletin(c: CodeCarburant): "sp95" | "gazole" | "gplc" | null {
  if (c === "gazole" || c === "gplc") return c;
  if (c === "sp95" || c === "e10") return "sp95";
  return null;
}

export type Direction = "hausse" | "baisse" | "stable";

export interface AnalyseTendance {
  direction: Direction;
  /** Variation sur 7 jours, en euros par litre. */
  variation7j: number;
  /** Variation sur la période complète, en euros par litre. */
  variationPeriode: number;
  min: number;
  max: number;
  dernier: number;
  conseil: string;
}

/** Seuil (€/L) en dessous duquel une variation sur 7 jours est considérée comme stable. */
export const SEUIL_STABLE = 0.01;

export function analyserTendance(serie: (number | null)[]): AnalyseTendance | null {
  const pts = serie.filter((p): p is number => typeof p === "number");
  if (pts.length < 8) return null;
  const dernier = pts[pts.length - 1];
  const ilYa7 = pts[pts.length - 8];
  const variation7j = dernier - ilYa7;
  const direction: Direction =
    variation7j > SEUIL_STABLE ? "hausse" : variation7j < -SEUIL_STABLE ? "baisse" : "stable";
  const conseil =
    direction === "hausse"
      ? "Les prix montent : c'est le moment de faire le plein."
      : direction === "baisse"
        ? "Les prix baissent : si votre réservoir le permet, attendre quelques jours peut payer."
        : "Les prix sont stables : faites le plein quand cela vous arrange.";
  return {
    direction,
    variation7j,
    variationPeriode: dernier - pts[0],
    min: Math.min(...pts),
    max: Math.max(...pts),
    dernier,
    conseil,
  };
}
