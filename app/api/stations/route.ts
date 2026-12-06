// GET /api/stations?lat=…&lon=…&rayon=5&carburant=gazole
// GET /api/stations?ids=12345678,87654321   (favoris, lien partagé)
import type { NextRequest } from "next/server";
import { stationsAutour, stationsParIds } from "@/lib/api";
import { estCodeCarburant } from "@/lib/carburants";
import { arrondirCoord } from "@/lib/geo";
import { erreur, erreurDepuis, json, nombreBorne } from "@/lib/reponses";

const RAYONS = [2, 5, 10, 20];

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  try {
    const ids = p.get("ids");
    if (ids) return json(await stationsParIds(ids.split(",")));

    const lat = nombreBorne(p.get("lat"), -90, 90);
    const lon = nombreBorne(p.get("lon"), -180, 180);
    const rayon = Number(p.get("rayon") ?? 5);
    const carburant = p.get("carburant") ?? "gazole";
    if (lat === null || lon === null) return erreur("Position manquante ou invalide.");
    if (!RAYONS.includes(rayon)) return erreur("Rayon non pris en charge.");
    if (!estCodeCarburant(carburant)) return erreur("Carburant inconnu.");

    return json(await stationsAutour(arrondirCoord(lat), arrondirCoord(lon), rayon, carburant));
  } catch (e) {
    return erreurDepuis(e);
  }
}
