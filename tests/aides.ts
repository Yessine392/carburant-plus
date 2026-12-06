// Fabrique de stations pour les tests.
import { CODES_CARBURANTS } from "@/lib/carburants";
import type { CodeCarburant, PrixCarburant, StationAffichee } from "@/lib/types";

export function station(
  id: string,
  prix: Partial<Record<CodeCarburant, number | null>>,
  distanceKm: number,
  extra: Partial<Record<CodeCarburant, Partial<PrixCarburant>>> = {},
): StationAffichee {
  const carburants = Object.fromEntries(
    CODES_CARBURANTS.map((c) => [c, { prix: prix[c] ?? null, maj: "2026-12-06T08:00:00Z", rupture: null, ...extra[c] }]),
  ) as StationAffichee["carburants"];
  return {
    id,
    adresse: `Station ${id}`,
    ville: "Ville",
    cp: "00000",
    lat: 45,
    lon: 5,
    type: "route",
    automate24: false,
    services: [],
    horaires: [],
    carburants,
    distanceKm,
    detourKm: distanceKm * 2.6,
    detourMin: ((distanceKm * 2.6) / 40) * 60,
  };
}
