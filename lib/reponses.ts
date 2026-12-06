// Petites aides pour les routes API : en-têtes de cache et erreurs lisibles.
import "server-only";
import { ErreurSource } from "./api";

/** Cache CDN (Vercel) de 10 minutes, avec 5 minutes de contenu périmé toléré pendant la mise à jour. */
export const CACHE_10_MIN = "public, s-maxage=600, stale-while-revalidate=300";

export function json(data: unknown, cache = CACHE_10_MIN) {
  return Response.json(data, { headers: { "Cache-Control": cache } });
}

export function erreur(message: string, statut = 400) {
  return Response.json({ erreur: message }, { status: statut, headers: { "Cache-Control": "no-store" } });
}

/** Transforme une exception en réponse d'erreur humaine. */
export function erreurDepuis(e: unknown) {
  if (e instanceof ErreurSource) return erreur(e.message, e.statut);
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError"))
    return erreur("Le service des données met trop de temps à répondre.", 504);
  console.error(e);
  return erreur("Les données sont momentanément indisponibles.", 502);
}

/** Lit un nombre dans les paramètres, borné. */
export function nombreBorne(v: string | null, min: number, max: number): number | null {
  if (v === null) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}
