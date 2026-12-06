"use client";
// Stockage local (uniquement sur l'appareil) : préférences, favoris, derniers résultats.
// Rien n'est envoyé à un serveur ; aucun cookie n'est utilisé.
import { useCallback, useEffect, useState } from "react";
import type { CodeCarburant, ModeTri, Station } from "./types";

const PREFIXE = "carburant-plus:";

export type Theme = "systeme" | "sombre" | "clair";

export interface Preferences {
  carburant: CodeCarburant | null;
  rayonKm: number;
  tri: ModeTri;
  volume: number;
  theme: Theme;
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
