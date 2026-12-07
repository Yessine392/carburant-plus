// Ouverture des stations d'après les horaires déclarés.
import type { Station } from "./types";

const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

/**
 * Vrai si la station est ouverte à l'instant donné, faux si elle est fermée,
 * null si les horaires ne sont pas connus (on ne la masque pas dans ce cas).
 * Une station avec automate 24h/24 est toujours considérée comme ouverte.
 */
export function estOuverte(s: Pick<Station, "automate24" | "horaires">, quand = new Date()): boolean | null {
  if (s.automate24) return true;
  if (!s.horaires.length) return null;
  const jour = s.horaires.find((j) => j.jour === JOURS[quand.getDay()]);
  if (!jour) return null;
  if (jour.ferme) return false;
  // Jour déclaré ouvert sans plage horaire : ouvert toute la journée.
  if (!jour.plages.length) return true;
  const t = quand.getHours() * 60 + quand.getMinutes();
  return jour.plages.some((p) => {
    const o = minutes(p.ouverture);
    const f = minutes(p.fermeture);
    // Plage qui passe minuit (ex. 06:00 → 01:00).
    return f > o ? t >= o && t < f : t >= o || t < f;
  });
}
