// GET /api/trajet?de=lon,lat&a=lon,lat&couloir=5&carburant=gazole
import type { NextRequest } from "next/server";
import { stationsSurTrajet } from "@/lib/api";
import { estCodeCarburant } from "@/lib/carburants";
import { arrondirCoord } from "@/lib/geo";
import { erreur, erreurDepuis, json } from "@/lib/reponses";

const COULOIRS = [1, 2, 5, 10];

function lirePoint(v: string | null) {
  const [lon, lat] = (v ?? "").split(",").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  // Arrondi ≈ 100 m : suffisant pour l'itinéraire, et l'adresse exacte n'est pas transmise.
  return { lat: arrondirCoord(lat, 0.001), lon: arrondirCoord(lon, 0.001) };
}

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const depart = lirePoint(p.get("de"));
  const arrivee = lirePoint(p.get("a"));
  const couloir = Number(p.get("couloir") ?? 5);
  const carburant = p.get("carburant") ?? "gazole";
  if (!depart || !arrivee) return erreur("Départ ou arrivée invalide.");
  if (!COULOIRS.includes(couloir)) return erreur("Écart maximal non pris en charge.");
  if (!estCodeCarburant(carburant)) return erreur("Carburant inconnu.");
  try {
    return json(await stationsSurTrajet(depart, arrivee, couloir, carburant));
  } catch (e) {
    return erreurDepuis(e);
  }
}
