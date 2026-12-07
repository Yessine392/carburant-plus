import { describe, expect, it } from "vitest";
import { planifierArret } from "@/lib/autonomie";
import { station } from "./aides";

const sur = (id: string, prix: number, positionKm: number, detourKm = 1) => ({
  ...station(id, { gazole: prix }, 0.5),
  positionKm,
  detourKm,
});

describe("planifierArret", () => {
  const stations = [sur("a", 1.75, 300), sur("b", 1.85, 50), sur("c", 1.8, 150)];
  it("choisit la moins chère avant la limite (85 % de l'autonomie)", () => {
    const p = planifierArret(stations, "gazole", 200, 500, { volume: 50 });
    expect(p.limiteKm).toBe(170);
    expect(p.suffisante).toBe(false);
    expect(p.arretId).toBe("c");
  });
  it("aucun arrêt nécessaire si l'autonomie suffit", () => {
    const p = planifierArret(stations, "gazole", 800, 500, { volume: 50 });
    expect(p.suffisante).toBe(true);
    expect(p.arretId).toBeNull();
  });
  it("tient compte du détour", () => {
    const p = planifierArret([sur("x", 1.79, 50, 40), sur("y", 1.8, 60, 1)], "gazole", 200, 500, { volume: 40 });
    expect(p.arretId).toBe("y");
  });
});
