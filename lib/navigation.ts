// Liens « Y aller » vers l'appli de navigation du téléphone.
import type { Station } from "./types";

export type Plateforme = "ios" | "android" | "autre";

export function detecterPlateforme(ua = typeof navigator !== "undefined" ? navigator.userAgent : ""): Plateforme {
  if (/iPad|iPhone|iPod|Macintosh.*Mobile/.test(ua)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "autre";
}

/** Lien d'itinéraire adapté à la plateforme (Apple Plans, geo:, Google Maps). */
export function lienItineraire(s: Pick<Station, "lat" | "lon" | "adresse" | "ville">, plateforme = detecterPlateforme()): string {
  const libelle = encodeURIComponent(`${s.adresse}, ${s.ville}`);
  if (plateforme === "ios") return `https://maps.apple.com/?daddr=${s.lat},${s.lon}&q=${libelle}`;
  if (plateforme === "android") return `geo:${s.lat},${s.lon}?q=${s.lat},${s.lon}(${libelle})`;
  return `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;
}

/** Retour haptique discret, si le navigateur le permet et que l'utilisateur n'a pas réduit les animations. */
export function vibrer(ms = 8) {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* ignoré */
  }
}
