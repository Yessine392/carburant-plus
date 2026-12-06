import { describe, expect, it } from "vitest";
import { trierStations } from "@/lib/tri";
import { station } from "./aides";

const ids = (l: { id: string }[]) => l.map((s) => s.id);

describe("tri des stations", () => {
  const proche = station("proche", { gazole: 1.95 }, 0.5);
  const moinsChere = station("moins-chere", { gazole: 1.85 }, 9);
  const milieu = station("milieu", { gazole: 1.88 }, 2);
  const sansGazole = station("sans", { e10: 1.7 }, 0.2);
  const rupture = station("rupture", { gazole: 1.5 }, 1, { gazole: { rupture: "temporaire" } });
  const liste = [proche, moinsChere, milieu, sansGazole, rupture];

  it("par prix : du moins cher au plus cher, stations sans prix à la fin", () => {
    expect(ids(trierStations(liste, "gazole", "prix"))).toEqual(["moins-chere", "milieu", "proche", "sans", "rupture"]);
  });

  it("par distance : de la plus proche à la plus lointaine, stations sans prix à la fin", () => {
    expect(ids(trierStations(liste, "gazole", "distance"))).toEqual(["proche", "milieu", "moins-chere", "sans", "rupture"]);
  });

  it("compromis : un petit détour l'emporte sur quelques centimes", () => {
    // moins-chère : 1,85 × 50 + 23,4 km × 6,5/100 × 1,85 ≈ 95,31 €
    // milieu      : 1,88 × 50 +  5,2 km × 6,5/100 × 1,88 ≈ 94,64 €
    expect(ids(trierStations(liste, "gazole", "compromis", { volume: 50 })).slice(0, 2)).toEqual(["milieu", "moins-chere"]);
  });

  it("compromis : pour un gros plein, le prix redevient décisif", () => {
    expect(ids(trierStations(liste, "gazole", "compromis", { volume: 400 }))[0]).toBe("moins-chere");
  });

  it("départage les égalités de prix par la distance", () => {
    const a = station("a", { gazole: 1.9 }, 5);
    const b = station("b", { gazole: 1.9 }, 1);
    expect(ids(trierStations([a, b], "gazole", "prix"))).toEqual(["b", "a"]);
  });

  it("ne modifie pas le tableau d'origine", () => {
    const copie = [...liste];
    trierStations(liste, "gazole", "prix");
    expect(liste).toEqual(copie);
  });
});
