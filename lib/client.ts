"use client";
// Appels de l'interface vers nos propres routes API (jamais vers des tiers).
import type { CodeCarburant, Position, ReponseBornes, ReponseStations, ReponseTrajet } from "./types";
import type { ResultatGeocodage } from "./api";
import type { ReponseTendance } from "./tendance";

export class ErreurReseau extends Error {
  constructor(
    message: string,
    public horsLigne = false,
  ) {
    super(message);
  }
}

async function obtenir<T>(url: string, signal?: AbortSignal): Promise<T> {
  let rep: Response;
  try {
    rep = await fetch(url, { signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ErreurReseau("Pas de connexion réseau.", true);
  }
  const json = await rep.json().catch(() => null);
  if (!rep.ok) throw new ErreurReseau(json?.erreur ?? "Les données sont momentanément indisponibles.");
  return json as T;
}

export const chargerStations = (p: Position, rayonKm: number, carburant: CodeCarburant, signal?: AbortSignal) =>
  obtenir<ReponseStations>(
    `/api/stations?lat=${p.lat.toFixed(4)}&lon=${p.lon.toFixed(4)}&rayon=${rayonKm}&carburant=${carburant}`,
    signal,
  );

export const chargerStationsParIds = (ids: string[], signal?: AbortSignal) =>
  obtenir<ReponseStations>(`/api/stations?ids=${ids.map(encodeURIComponent).join(",")}`, signal);

export const chargerTrajet = (de: Position, a: Position, couloirKm: number, carburant: CodeCarburant, signal?: AbortSignal) =>
  obtenir<ReponseTrajet>(
    `/api/trajet?de=${de.lon.toFixed(4)},${de.lat.toFixed(4)}&a=${a.lon.toFixed(4)},${a.lat.toFixed(4)}&couloir=${couloirKm}&carburant=${carburant}`,
    signal,
  );

export const geocoder = (q: string, signal?: AbortSignal) =>
  obtenir<ResultatGeocodage[]>(`/api/geocodage?q=${encodeURIComponent(q)}`, signal);

/** Position GPS, avec une erreur lisible si l'utilisateur refuse. */
export function demanderPosition(): Promise<Position> {
  return new Promise((ok, ko) => {
    if (!("geolocation" in navigator)) return ko(new Error("indisponible"));
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, libelle: "Autour de vous" }),
      (e) => ko(new Error(e.code === e.PERMISSION_DENIED ? "refusee" : "indisponible")),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 120_000 },
    );
  });
}

export const chargerTendance = (carburant: CodeCarburant, dep: string | null, signal?: AbortSignal) =>
  obtenir<ReponseTendance>(`/api/tendance?carburant=${carburant}${dep ? `&dep=${dep}` : ""}`, signal);

export const chargerBornes = (p: Position, rayonKm: number, signal?: AbortSignal) =>
  obtenir<ReponseBornes>(`/api/bornes?lat=${p.lat.toFixed(4)}&lon=${p.lon.toFixed(4)}&rayon=${rayonKm}`, signal);
