// GET /api/tendance?carburant=gazole&dep=69
// Moyennes quotidiennes sur 30 jours (France et département) et prix dans les pays
// frontaliers. Données préparées chaque nuit par la tâche « Données quotidiennes ».
import type { NextRequest } from "next/server";
import europe from "@/donnees/europe.json";
import tendance from "@/donnees/tendance.json";
import { estCodeCarburant } from "@/lib/carburants";
import { erreur, json } from "@/lib/reponses";
import { codeBulletin, type ReponseTendance, VOISINS } from "@/lib/tendance";

type Moyennes = Record<string, Record<string, number>>;
const T = tendance as { jours: string[]; brut: Record<string, Moyennes> };
const E = europe as {
  semaine: string;
  pays: Record<string, { nom: string } & Record<string, number | null | string>>;
};

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const carburant = p.get("carburant") ?? "";
  const dep = p.get("dep");
  if (!estCodeCarburant(carburant)) return erreur("Carburant inconnu.");
  if (dep !== null && !/^\d{2,3}$/.test(dep)) return erreur("Département invalide.");

  const serie = (zone: string) => T.jours.map((j) => T.brut[j]?.[zone]?.[carburant] ?? null);
  const code = codeBulletin(carburant);
  const prixPays = (pays: string) => {
    const v = code ? E.pays?.[pays]?.[code] : null;
    return typeof v === "number" ? v : null;
  };
  const reponse: ReponseTendance = {
    carburant,
    jours: T.jours ?? [],
    national: serie("FR"),
    departement: dep && T.jours?.some((j) => T.brut[j]?.[dep]) ? { code: dep, prix: serie(dep) } : null,
    frontaliers: (dep ? (VOISINS[dep] ?? []) : []).map((c) => ({ code: c, nom: E.pays?.[c]?.nom ?? c, prix: prixPays(c) })),
    franceSemaine: prixPays("FR"),
    semaine: E.semaine ?? null,
  };
  // Les données changent une fois par jour : cache CDN de 6 h.
  return json(reponse, "public, s-maxage=21600, stale-while-revalidate=3600");
}
