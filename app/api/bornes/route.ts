// GET /api/bornes?lat=45.76&lon=4.84&rayon=5
import type { NextRequest } from "next/server";
import { bornesAutour } from "@/lib/api";
import { arrondirCoord } from "@/lib/geo";
import { erreur, erreurDepuis, json, nombreBorne } from "@/lib/reponses";

const RAYONS = [2, 5, 10, 20];

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const lat = nombreBorne(p.get("lat"), -90, 90);
  const lon = nombreBorne(p.get("lon"), -180, 180);
  const rayon = Number(p.get("rayon") ?? 5);
  if (lat === null || lon === null) return erreur("Position invalide.");
  if (!RAYONS.includes(rayon)) return erreur("Rayon non pris en charge.");
  try {
    // Même arrondi (~1 km) que pour les prix : la position exacte ne quitte pas notre serveur.
    return json(await bornesAutour(arrondirCoord(lat), arrondirCoord(lon), rayon), "public, s-maxage=3600, stale-while-revalidate=600");
  } catch (e) {
    return erreurDepuis(e);
  }
}
