import { describe, expect, it } from "vitest";
import { estOuverte } from "@/lib/horaires";

const station = (horaires: Parameters<typeof estOuverte>[0]["horaires"], automate24 = false) => ({ horaires, automate24 });
// 8 décembre 2026 = mardi
const mardi = (h: number, m = 0) => new Date(2026, 11, 8, h, m);

describe("estOuverte", () => {
  const h = [{ jour: "Mardi", ferme: false, plages: [{ ouverture: "07:00", fermeture: "19:30" }] }];
  it("ouverte pendant la plage, fermée en dehors", () => {
    expect(estOuverte(station(h), mardi(12))).toBe(true);
    expect(estOuverte(station(h), mardi(19, 30))).toBe(false);
    expect(estOuverte(station(h), mardi(6, 59))).toBe(false);
  });
  it("automate 24h/24 : toujours ouverte", () => {
    expect(estOuverte(station(h, true), mardi(3))).toBe(true);
  });
  it("jour fermé", () => {
    expect(estOuverte(station([{ jour: "Mardi", ferme: true, plages: [] }]), mardi(12))).toBe(false);
  });
  it("horaires inconnus : null", () => {
    expect(estOuverte(station([]), mardi(12))).toBeNull();
  });
  it("plage qui passe minuit", () => {
    const nuit = [{ jour: "Mardi", ferme: false, plages: [{ ouverture: "06:00", fermeture: "01:00" }] }];
    expect(estOuverte(station(nuit), mardi(0, 30))).toBe(true);
    expect(estOuverte(station(nuit), mardi(3))).toBe(false);
  });
});

import { filtrerStations } from "@/lib/filtres";
import { station as fabrique } from "./aides";

describe("filtrerStations", () => {
  const quand = new Date(2026, 11, 8, 12);
  const recent = new Date(2026, 11, 8, 9).toISOString();
  const vieux = new Date(2026, 11, 1).toISOString();
  const a = { ...fabrique("a", { gazole: 1.8 }, 1), automate24: true, type: "autoroute" as const };
  const b = { ...fabrique("b", { gazole: 1.7 }, 2), horaires: [{ jour: "Mardi", ferme: true, plages: [] }] };
  a.carburants.gazole.maj = recent;
  b.carburants.gazole.maj = vieux;
  const base = { ouvert: false, automate: false, autoroute: "toutes" as const, recents: false };
  const ids = (f: Partial<typeof base> | { autoroute: "sans" | "seulement" }) =>
    filtrerStations([a, b], "gazole", { ...base, ...f }, quand).map((s) => s.id);
  it("sans filtre : tout", () => expect(ids({})).toEqual(["a", "b"]));
  it("ouvert maintenant", () => expect(ids({ ouvert: true })).toEqual(["a"]));
  it("automate", () => expect(ids({ automate: true })).toEqual(["a"]));
  it("autoroute", () => {
    expect(ids({ autoroute: "sans" })).toEqual(["b"]);
    expect(ids({ autoroute: "seulement" })).toEqual(["a"]);
  });
  it("prix récents", () => expect(ids({ recents: true })).toEqual(["a"]));
});
