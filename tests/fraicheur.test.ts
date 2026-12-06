import { describe, expect, it } from "vitest";
import { ageEnHeures, estPerime, libelleFraicheur } from "@/lib/fraicheur";

const maintenant = new Date("2026-12-06T12:00:00Z");
const ilYa = (heures: number) => new Date(maintenant.getTime() - heures * 3_600_000).toISOString();

describe("fraîcheur des prix", () => {
  it("donne un libellé humain", () => {
    expect(libelleFraicheur(ilYa(0.01), maintenant)).toBe("à l'instant");
    expect(libelleFraicheur(ilYa(0.5), maintenant)).toBe("il y a 30 min");
    expect(libelleFraicheur(ilYa(2), maintenant)).toBe("il y a 2 h");
    expect(libelleFraicheur(ilYa(47.9), maintenant)).toBe("il y a 47 h");
    expect(libelleFraicheur(ilYa(72), maintenant)).toBe("il y a 3 j");
    expect(libelleFraicheur(ilYa(24 * 90), maintenant)).toBe("il y a 3 mois");
    expect(libelleFraicheur(null, maintenant)).toBe("date inconnue");
  });

  it("grise les prix de plus de 48 h", () => {
    expect(estPerime(ilYa(47), maintenant)).toBe(false);
    expect(estPerime(ilYa(48), maintenant)).toBe(false);
    expect(estPerime(ilYa(49), maintenant)).toBe(true);
    expect(estPerime(null, maintenant)).toBe(true);
    expect(estPerime("pas une date", maintenant)).toBe(true);
  });

  it("ne renvoie jamais d'âge négatif (horloges décalées)", () => {
    expect(ageEnHeures(ilYa(-1), maintenant)).toBe(0);
  });
});
