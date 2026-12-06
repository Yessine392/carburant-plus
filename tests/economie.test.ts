import { describe, expect, it } from "vitest";
import { coutDetour, coutTotal, economiePlein, moyenne, phraseEconomie } from "@/lib/economie";

describe("économie d'un plein", () => {
  it("calcule l'économie par rapport à la moyenne, arrondie au centime", () => {
    // (1,950 − 1,866) × 50 L = 4,20 €
    expect(economiePlein(1.866, 1.95, 50)).toBe(4.2);
  });

  it("est négative quand la station est plus chère que la moyenne", () => {
    expect(economiePlein(2.0, 1.9, 40)).toBe(-4);
  });

  it("vaut 0 pour un volume nul ou invalide", () => {
    expect(economiePlein(1.8, 1.9, 0)).toBe(0);
    expect(economiePlein(1.8, 1.9, Number.NaN)).toBe(0);
  });

  it("ignore les prix absents ou nuls dans la moyenne", () => {
    expect(moyenne([1.8, null, 2.0, 0, undefined])).toBeCloseTo(1.9, 10);
    expect(moyenne([null, undefined])).toBeNull();
  });

  it("chiffre le coût d'un détour (km × conso × prix)", () => {
    // 10 km à 6,5 L/100 km et 2 €/L = 1,30 €
    expect(coutDetour(10, 2, 6.5)).toBeCloseTo(1.3, 10);
    expect(coutDetour(-5, 2)).toBe(0);
    expect(coutTotal(2, 50, 10, 6.5)).toBeCloseTo(101.3, 10);
  });

  it("formule la phrase affichée à l'utilisateur", () => {
    expect(phraseEconomie(1.866, 1.95, 50)).toBe(
      "En faisant le plein de 50 L ici, vous économisez 4,20 € par rapport à la moyenne autour de vous",
    );
    expect(phraseEconomie(1.9, 1.9, 50)).toBe("Dans la moyenne autour de vous pour 50 L");
    expect(phraseEconomie(1.9, null, 50)).toBeNull();
  });
});
