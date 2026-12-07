import { describe, expect, it } from "vitest";
import { alertesDeclenchees, majApresVerification } from "@/lib/alertes";
import { station } from "./aides";

const fav = (prix: number, seuil: number, dernierPrixNotifie: number | null = null) => ({
  id: "1",
  etiquette: "Domicile",
  station: station("1", { gazole: prix }, 0),
  alerte: { carburant: "gazole" as const, seuil, dernierPrixNotifie },
});

describe("alertes de prix", () => {
  it("se déclenche sous le seuil (inclus)", () => {
    expect(alertesDeclenchees([fav(1.75, 1.8)])).toHaveLength(1);
    expect(alertesDeclenchees([fav(1.8, 1.8)])).toHaveLength(1);
    expect(alertesDeclenchees([fav(1.81, 1.8)])).toHaveLength(0);
  });
  it("ne répète pas une notification pour le même prix", () => {
    expect(alertesDeclenchees([fav(1.75, 1.8, 1.75)])).toHaveLength(0);
    expect(alertesDeclenchees([fav(1.74, 1.8, 1.75)])).toHaveLength(1);
  });
  it("se réarme quand le prix repasse au-dessus du seuil", () => {
    const a = { carburant: "gazole" as const, seuil: 1.8, dernierPrixNotifie: 1.75 };
    expect(majApresVerification(a, 1.85).dernierPrixNotifie).toBeNull();
    expect(majApresVerification(a, 1.7).dernierPrixNotifie).toBe(1.7);
  });
  it("ignore les favoris sans alerte ou en rupture", () => {
    const sans = { ...fav(1.5, 1.8), alerte: null };
    expect(alertesDeclenchees([sans])).toHaveLength(0);
  });
});
