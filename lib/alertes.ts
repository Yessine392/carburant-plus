// Alertes de prix sur les favoris, sans compte ni serveur : les seuils restent sur
// l'appareil. La vérification a lieu à l'ouverture de l'appli et, quand le navigateur
// le permet (appli installée sur Android), en arrière-plan via le service worker.
import type { CodeCarburant, Station } from "./types";

export interface Alerte {
  carburant: CodeCarburant;
  /** Prix (€/L) en dessous duquel prévenir (inclus). */
  seuil: number;
  /** Dernier prix ayant déjà donné lieu à une notification (évite les répétitions). */
  dernierPrixNotifie?: number | null;
}

export interface AlerteDeclenchee {
  id: string;
  etiquette: string;
  station: Station;
  carburant: CodeCarburant;
  prix: number;
  seuil: number;
}

/**
 * Alertes à signaler : prix disponible, sous le seuil, et différent du dernier prix
 * déjà notifié. Une remontée au-dessus du seuil « réarme » l'alerte.
 */
export function alertesDeclenchees(
  favoris: { id: string; etiquette: string; station: Station; alerte?: Alerte | null }[],
): AlerteDeclenchee[] {
  const resultat: AlerteDeclenchee[] = [];
  for (const f of favoris) {
    const a = f.alerte;
    if (!a) continue;
    const p = f.station.carburants[a.carburant];
    if (!p || p.rupture || p.prix === null) continue;
    if (p.prix <= a.seuil && p.prix !== a.dernierPrixNotifie) {
      resultat.push({ id: f.id, etiquette: f.etiquette, station: f.station, carburant: a.carburant, prix: p.prix, seuil: a.seuil });
    }
  }
  return resultat;
}

/** Après vérification : mémorise le prix notifié, ou réarme si le prix est repassé au-dessus du seuil. */
export function majApresVerification(a: Alerte, prix: number | null): Alerte {
  if (prix === null) return a;
  if (prix > a.seuil) return { ...a, dernierPrixNotifie: null };
  return { ...a, dernierPrixNotifie: prix };
}
