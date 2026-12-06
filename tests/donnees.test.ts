// Vérifie la lecture d'un enregistrement réel du jeu de données (extrait du 6/12/2026).
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {} }));

const { normaliserStation, lireHoraires, joliTexte } = await import("@/lib/api");

const brut = {
  id: 34150003,
  cp: "34150",
  pop: "R",
  adresse: "Route de Pézenas",
  ville: "Gignac",
  horaires:
    '{"@automate-24-24": "1", "jour": [{"@id": "1", "@nom": "Lundi", "@ferme": "1", "horaire": {"@ouverture": "01.00", "@fermeture": "01.00"}}, {"@id": "2", "@nom": "Mardi", "@ferme": "", "horaire": [{"@ouverture": "07.00", "@fermeture": "12.00"}, {"@ouverture": "14.00", "@fermeture": "19.30"}]}]}',
  geom: { lon: 3.547, lat: 43.651 },
  gazole_maj: "2026-12-05T08:30:00+00:00",
  gazole_prix: 1.975,
  sp95_maj: null,
  sp95_prix: null,
  sp95_rupture_type: "definitive",
  e10_prix: 1.857,
  e10_maj: "2026-12-05T08:30:00+00:00",
  horaires_automate_24_24: "Oui",
  services_service: ["Bar", "Station de gonflage"],
};

describe("lecture du jeu de données", () => {
  it("normalise une station", () => {
    const s = normaliserStation(brut)!;
    expect(s.id).toBe("34150003");
    expect(s.lat).toBe(43.651);
    expect(s.automate24).toBe(true);
    expect(s.carburants.gazole).toEqual({ prix: 1.975, maj: "2026-12-05T08:30:00+00:00", rupture: null });
    expect(s.carburants.sp95).toEqual({ prix: null, maj: null, rupture: "definitive" });
    expect(s.carburants.e10.prix).toBe(1.857);
    expect(s.services).toContain("Station de gonflage");
  });

  it("ignore une station sans coordonnées", () => {
    expect(normaliserStation({ ...brut, geom: null })).toBeNull();
  });

  it("lit les horaires (plages multiples, valeur de remplissage ignorée)", () => {
    const h = lireHoraires(brut.horaires);
    expect(h[0]).toEqual({ jour: "Lundi", ferme: true, plages: [] });
    expect(h[1].plages).toEqual([
      { ouverture: "07:00", fermeture: "12:00" },
      { ouverture: "14:00", fermeture: "19:30" },
    ]);
    expect(lireHoraires("pas du json")).toEqual([]);
  });

  it("met en forme les adresses en majuscules", () => {
    expect(joliTexte("79 RUE DE LA REPUBLIQUE")).toBe("79 Rue de la Republique");
    expect(joliTexte("Route de Pézenas")).toBe("Route de Pézenas");
  });
});
