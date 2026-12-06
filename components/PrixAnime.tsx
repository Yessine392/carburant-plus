"use client";
// Prix qui « défile » jusqu'à sa nouvelle valeur lors d'une mise à jour.
import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { prixLitre } from "@/lib/economie";

export function PrixAnime({ valeur, className }: { valeur: number; className?: string }) {
  const [affiche, setAffiche] = useState(valeur);
  const precedent = useRef(valeur);
  const reduit = useReducedMotion();

  useEffect(() => {
    const depart = precedent.current;
    precedent.current = valeur;
    if (reduit || depart === valeur) {
      setAffiche(valeur);
      return;
    }
    const controle = animate(depart, valeur, { duration: 0.6, ease: [0.2, 0.8, 0.2, 1], onUpdate: setAffiche });
    return () => controle.stop();
  }, [valeur, reduit]);

  return <span className={`chiffres ${className ?? ""}`}>{prixLitre(affiche)}</span>;
}
