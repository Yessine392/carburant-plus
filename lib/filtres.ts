// Filtres de la liste : ouverture, automate, autoroute, fraîcheur du prix.
import { estPerime } from "./fraicheur";
import { estOuverte } from "./horaires";
import type { CodeCarburant, Station } from "./types";

export interface OptionsFiltres {
  ouvert: boolean;
  automate: boolean;
  autoroute: "toutes" | "sans" | "seulement";
  recents: boolean;
}

export function filtrerStations<T extends Station>(
  stations: T[],
  carburant: CodeCarburant,
  f: OptionsFiltres,
  quand?: Date,
): T[] {
  // Date lue seulement si un filtre en dépend (et jamais pendant le pré-rendu, liste vide).
  if (!stations.length || !(f.ouvert || f.automate || f.recents || f.autoroute !== "toutes")) return stations;
  const t = quand ?? new Date();
  return stations.filter((s) => {
    if (f.ouvert && estOuverte(s, t) === false) return false;
    if (f.automate && !s.automate24) return false;
    if (f.autoroute === "sans" && s.type === "autoroute") return false;
    if (f.autoroute === "seulement" && s.type !== "autoroute") return false;
    if (f.recents && estPerime(s.carburants[carburant]?.maj, t)) return false;
    return true;
  });
}

/** Nombre de filtres actifs (pour le badge du bouton). */
export const nombreFiltresActifs = (f: OptionsFiltres) =>
  Number(f.ouvert) + Number(f.automate) + Number(f.autoroute !== "toutes") + Number(f.recents);
