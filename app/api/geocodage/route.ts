// GET /api/geocodage?q=Lyon  → propositions d'adresses et de villes (IGN Géoplateforme)
import type { NextRequest } from "next/server";
import { geocoder } from "@/lib/api";
import { erreur, erreurDepuis, json } from "@/lib/reponses";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 3) return erreur("Saisissez au moins 3 caractères.");
  try {
    return json(await geocoder(q.toLowerCase()), "public, s-maxage=86400");
  } catch (e) {
    return erreurDepuis(e);
  }
}
