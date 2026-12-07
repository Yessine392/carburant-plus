"use client";
// Stockage local (uniquement sur l'appareil) : préférences, favoris, derniers résultats.
// Rien n'est envoyé à un serveur ; aucun cookie n'est utilisé.
import { useCallback, useEffect, useState } from "react";
import type { Alerte } from "./alertes";
import type { CodeCarburant, ModeTri, Station } from "./types";

const PREFIXE = "carburant-plus:";

export type Theme = "systeme" | "sombre" | "clair";

export interface Filtres {
  /** Masquer les stations fermées à l'heure actuelle. */
  ouvert: boolean;
  /** Seulement les stations avec automate 24h/24 (carte bancaire). */
  automate: boolean;
  /** Stations d'autoroute : toutes, exclues, ou seulement elles. */
  autoroute: "toutes" | "sans" | "seulement";
  /** Masquer les prix non mis à jour depuis plus de 48 h. */
  recents: boolean;
}

export const FILTRES_DEFAUT: Filtres = { ouvert: false, automate: false, autoroute: "toutes", recents: false };

export interface Preferences {
  carburant: CodeCarburant | null;
  rayonKm: number;
  tri: ModeTri;
  volume: number;
  theme: Theme;
  filtres?: Filtres;
  /** Autonomie restante (km) pour le mode trajet, si renseignée. */
  autonomieKm?: number | null;
  /** Filtres du mode « Recharge ». */
  bornes?: { puissanceMin: number; ccs: boolean };
}

export const PREFERENCES_DEFAUT: Preferences = {
  carburant: null,
  rayonKm: 5,
  tri: "prix",
  volume: 50,
  theme: "systeme",
};

export interface Favori {
  id: string;
  /** Étiquette libre : « Domicile », « Travail »… */
  etiquette: string;
  /** Dernière version connue de la station (affichage immédiat, même hors ligne). */
  station: Station;
  vuLe: string;
  /** Alerte de prix facultative (seuil en €/L). */
  alerte?: Alerte | null;
}

export function lire<T>(cle: string, defaut: T): T {
  if (typeof window === "undefined") return defaut;
  try {
    const v = window.localStorage.getItem(PREFIXE + cle);
    return v ? (JSON.parse(v) as T) : defaut;
  } catch {
    return defaut;
  }
}

export function ecrire<T>(cle: string, valeur: T) {
  try {
    window.localStorage.setItem(PREFIXE + cle, JSON.stringify(valeur));
    window.dispatchEvent(new CustomEvent("carburant-plus:stockage", { detail: cle }));
  } catch {
    /* stockage plein ou désactivé : l'appli reste utilisable */
  }
}

/**
 * État React synchronisé avec localStorage (et entre composants).
 * `charge` passe à vrai une fois la valeur réelle lue (évite les clignotements).
 */
export function useStockage<T>(cle: string, defaut: T) {
  const [valeur, setValeur] = useState<T>(defaut);
  const [charge, setCharge] = useState(false);

  useEffect(() => {
    // Lecture différée : localStorage n'existe pas pendant le rendu serveur.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValeur(lire(cle, defaut));
    setCharge(true);
    const maj = (e: Event) => {
      if ((e as CustomEvent).detail === cle) setValeur(lire(cle, defaut));
    };
    window.addEventListener("carburant-plus:stockage", maj);
    return () => window.removeEventListener("carburant-plus:stockage", maj);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const modifier = useCallback(
    (v: T | ((ancien: T) => T)) => {
      const nouvelle = typeof v === "function" ? (v as (a: T) => T)(lire(cle, defaut)) : v;
      setValeur(nouvelle);
      ecrire(cle, nouvelle);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cle],
  );

  return [valeur, modifier, charge] as const;
}

/** Derniers résultats d'une recherche, consultables hors ligne. */
export interface ResultatsMemorises<T> {
  cle: string;
  donnees: T;
  enregistreLe: string;
}

export function memoriserResultats<T>(cle: string, donnees: T) {
  ecrire<ResultatsMemorises<T>>("derniers-resultats", { cle, donnees, enregistreLe: new Date().toISOString() });
}

export function derniersResultats<T>(): ResultatsMemorises<T> | null {
  return lire<ResultatsMemorises<T> | null>("derniers-resultats", null);
}
