import { describe, expect, it } from "vitest";
import { planifierArrets, porteePlein } from "@/lib/autonomie";
import { station } from "./aides";

const sur = (id: string, prix: number, positionKm: number, detourKm = 1) => ({
  ...station(id, { gazole: prix }, 0.5),
  positionKm,
  detourKm,
});

describe("planifierArrets (premier arrêt)", () => {
  const stations = [sur("a", 1.75, 300), sur("b", 1.85, 50), sur("c", 1.8, 150)];
  it("choisit la moins chère avant la limite (85 % de l'autonomie)", () => {
    const p = planifierArrets(stations, "gazole", 200, 500, { volume: 50 });
    expect(p.limiteKm).toBe(170);
    expect(p.suffisante).toBe(false);
    expect(p.arretId).toBe("c");
  });
  it("aucun arrêt nécessaire si l'autonomie suffit", () => {
    const p = planifierArrets(stations, "gazole", 800, 500, { volume: 50 });
    expect(p.suffisante).toBe(true);
    expect(p.arretId).toBeNull();
  });
  it("tient compte du détour", () => {
    const p = planifierArrets([sur("x", 1.79, 50, 40), sur("y", 1.8, 60, 1)], "gazole", 200, 500, { volume: 40 });
    expect(p.arretId).toBe("y");
  });
});

describe("planifierArrets (long trajet)", () => {
  // 50 L à 6,5 L/100 → 769 km, soit 654 km avec la réserve.
  it("calcule la portée d'un plein, réserve déduite", () => {
    expect(Math.round(porteePlein(50, 6.5))).toBe(654);
  });

  it("enchaîne plusieurs arrêts quand un plein ne suffit pas", () => {
    const stations = [
      sur("a", 1.8, 100),
      sur("b", 1.75, 150), // seconde moitié du 1er tronçon (0–170), la moins chère
      sur("c", 1.7, 600),
      sur("d", 1.72, 790),
      sur("e", 1.9, 1000),
    ];
    const p = planifierArrets(stations, "gazole", 200, 1200, { volume: 50 });
    expect(p.arrets.map((a) => a.id)).toEqual(["b", "c"]);
    expect(p.arretId).toBe("b");
    expect(p.bloqueAuKm).toBeNull();
  });

  it("évite de s'arrêter trop tôt dans un tronçon", () => {
    const p = planifierArrets([sur("tot", 1.7, 20), sur("tard", 1.75, 160)], "gazole", 200, 300, { volume: 50 });
    expect(p.arrets.map((a) => a.id)).toEqual(["tard"]);
  });

  it("signale l'endroit où il n'y a plus de station", () => {
    const p = planifierArrets([sur("a", 1.8, 150)], "gazole", 200, 2000, { volume: 50 });
    expect(p.arrets.map((a) => a.id)).toEqual(["a"]);
    expect(Math.round(p.bloqueAuKm!)).toBe(804);
  });

  it("aucun arrêt si l'autonomie suffit", () => {
    const p = planifierArrets([sur("a", 1.8, 150)], "gazole", 800, 500, { volume: 50 });
    expect(p.suffisante).toBe(true);
    expect(p.arrets).toEqual([]);
  });
});

describe("planifierArrets et horaires", () => {
  it("écarte une station fermée à l'heure de passage estimée", () => {
    const fermee = { ...sur("fermee", 1.6, 150), automate24: false, horaires: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((jour) => ({ jour, ferme: true, plages: [] })) };
    const p = planifierArrets([fermee, sur("ouverte", 1.8, 140)], "gazole", 200, 300, {
      volume: 50,
      dureeMin: 180,
      depart: new Date("2026-12-09T10:00:00"),
    });
    expect(p.arrets.map((a) => a.id)).toEqual(["ouverte"]);
  });
});
