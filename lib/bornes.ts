// Bornes de recharge : catégories de puissance et filtres.
import type { Borne } from "./types";

export type Vitesse = "ultra" | "rapide" | "normale";

/** ≥ 150 kW : ultra-rapide ; ≥ 50 kW : rapide ; sinon recharge normale (AC). */
export function vitesse(kw: number): Vitesse {
  return kw >= 150 ? "ultra" : kw >= 50 ? "rapide" : "normale";
}

export const LIBELLE_VITESSE: Record<Vitesse, string> = {
  ultra: "Ultra-rapide",
  rapide: "Rapide",
  normale: "Normale",
};

export const puissance = (kw: number) => `${kw.toLocaleString("fr-FR", { maximumFractionDigits: kw < 10 ? 1 : 0 })} kW`;

export const PUISSANCES_MIN = [0, 50, 150] as const;

export function filtrerBornes<T extends Borne>(bornes: T[], puissanceMin: number, ccs: boolean): T[] {
  return bornes.filter((b) => b.puissanceKw >= puissanceMin && (!ccs || b.prises.ccs));
}

/** Liste lisible des prises disponibles. */
export function prisesLisibles(b: Pick<Borne, "prises">): string[] {
  return [
    b.prises.ccs && "Combo CCS",
    b.prises.type2 && "Type 2",
    b.prises.chademo && "CHAdeMO",
    b.prises.domestique && "Prise domestique",
  ].filter((x): x is string => Boolean(x));
}
