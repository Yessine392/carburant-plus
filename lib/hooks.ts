"use client";
// Petits crochets React partagés.
import { useEffect, useState } from "react";
import type { Theme } from "./stockage";

/** Vrai si la requête média correspond (faux pendant le rendu serveur). */
export function useMediaQuery(requete: string): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(requete);
    const maj = () => setOk(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, [requete]);
  return ok;
}

/** Applique le thème choisi (ou celui du système) sur <html> et renvoie le thème effectif. */
export function useThemeEffectif(theme: Theme): "sombre" | "clair" {
  const systemeClair = useMediaQuery("(prefers-color-scheme: light)");
  const effectif = theme === "systeme" ? (systemeClair ? "clair" : "sombre") : theme;
  useEffect(() => {
    document.documentElement.dataset.theme = effectif;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) =>
      m.setAttribute("content", effectif === "sombre" ? "#05070d" : "#f3f5f9"),
    );
  }, [effectif]);
  return effectif;
}

/** Suit l'état de la connexion réseau. */
export function useEnLigne(): boolean {
  const [enLigne, setEnLigne] = useState(true);
  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine);
    maj();
    window.addEventListener("online", maj);
    window.addEventListener("offline", maj);
    return () => {
      window.removeEventListener("online", maj);
      window.removeEventListener("offline", maj);
    };
  }, []);
  return enLigne;
}
