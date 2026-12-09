import { describe, expect, it } from "vitest";
import { type FichierHistorique, phraseHistorique, serieStation, texteSignalement } from "@/lib/historique";

const jours = Array.from({ length: 5 }, (_, i) => `2026-12-0${i + 1}`);
const fichier: FichierHistorique = {
  jours,
  stations: {
    "69003001": { gazole: [[0, 1.8], [2, 1.75], [4, 1.79]], e10: [[4, 1.7]] },
    "69003002": { gazole: [[1, 1.9]] },
  },
};

describe("historique d'une station", () => {
  it("reconstitue la série en prolongeant le dernier prix", () => {
    const h = serieStation(fichier, "69003001", "gazole")!;
    expect(h.prix).toEqual([1.8, 1.8, 1.75, 1.75, 1.79]);
    expect(h.min).toBe(1.75);
    expect(h.max).toBe(1.8);
    expect(h.changements).toBe(2);
  });

  it("laisse vide les jours avant le premier prix connu", () => {
    expect(serieStation(fichier, "69003002", "gazole")!.prix).toEqual([null, 1.9, 1.9, 1.9, 1.9]);
  });

  it("ne renvoie rien sans au moins deux jours de données", () => {
    expect(serieStation(fichier, "69003001", "e10")).toBeNull();
    expect(serieStation(fichier, "inconnue", "gazole")).toBeNull();
  });

  it("situe le prix du jour dans la période", () => {
    const h = serieStation(fichier, "69003001", "gazole")!;
    expect(phraseHistorique(h, 1.75)).toMatch(/plus bas/);
    expect(phraseHistorique(h, 1.8)).toMatch(/plus haut/);
    expect(phraseHistorique(serieStation(fichier, "69003002", "gazole")!, 1.9)).toMatch(/stable/);
  });
});

describe("signalement d'un prix faux", () => {
  it("reprend la station, le carburant et le prix publié", () => {
    const t = texteSignalement({ id: "69003001", adresse: "1 rue X", cp: "69003", ville: "Lyon", carburant: "Gazole", prixAffiche: 1.8 });
    expect(t).toContain("n° 69003001");
    expect(t).toContain("Gazole");
    expect(t).toContain("1,800 €/L");
  });
});
