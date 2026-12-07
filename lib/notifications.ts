"use client";
// Notifications des alertes de prix (aucun serveur de push : tout se passe sur l'appareil).
import type { AlerteDeclenchee } from "./alertes";
import { infoCarburant } from "./carburants";
import { prixLitre } from "./economie";
import type { Favori } from "./stockage";

export const notificationsPossibles = () => typeof window !== "undefined" && "Notification" in window;

export async function demanderPermission(): Promise<NotificationPermission | "indisponible"> {
  if (!notificationsPossibles()) return "indisponible";
  if (Notification.permission !== "default") return Notification.permission;
  return Notification.requestPermission();
}

export function texteAlerte(a: AlerteDeclenchee) {
  return {
    titre: `${infoCarburant(a.carburant).nom} à ${prixLitre(a.prix)} € · ${a.etiquette}`,
    corps: `${a.station.enseigne ?? a.station.adresse}, ${a.station.ville} : sous votre seuil de ${prixLitre(a.seuil)} €.`,
  };
}

/**
 * Transmet les alertes au service worker (qui les garde dans son cache) et demande une
 * vérification périodique en arrière-plan quand le navigateur le permet.
 */
export async function synchroniserAlertes(favoris: Favori[]) {
  if (!("serviceWorker" in navigator)) return;
  // Attend que le service worker soit actif (il ne l'est jamais en développement).
  const reg = await navigator.serviceWorker.ready;
  if (!reg.active) return;
  const alertes = favoris
    .filter((f) => f.alerte)
    .map((f) => ({ id: f.id, etiquette: f.etiquette, ...f.alerte! }));
  reg.active.postMessage({ type: "alertes", alertes });
  const periodique = (reg as ServiceWorkerRegistration & {
    periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void>; unregister: (tag: string) => Promise<void> };
  }).periodicSync;
  if (!periodique) return;
  try {
    if (alertes.length && Notification.permission === "granted") {
      await periodique.register("verifier-alertes", { minInterval: 6 * 3600 * 1000 });
    } else await periodique.unregister("verifier-alertes");
  } catch {
    /* non autorisé (appli non installée) : vérification à l'ouverture seulement */
  }
}
