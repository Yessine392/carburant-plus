"use client";
// Panneau glissant (mobile) à trois positions : replié, mi-hauteur, plein écran.
// On le déplace par sa poignée (ou au clavier) ; la liste défile normalement à l'intérieur.
import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from "motion/react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { vibrer } from "@/lib/navigation";

export type PositionPanneau = "replie" | "milieu" | "plein";

const HAUT_PLEIN = 72; // marge sous la barre du haut en plein écran
const HAUTEUR_REPLIE = 188; // poignée + résumé + barre d'actions

function positions(h: number): Record<PositionPanneau, number> {
  return { plein: HAUT_PLEIN, milieu: Math.round(h * 0.5), replie: Math.max(HAUT_PLEIN, h - HAUTEUR_REPLIE) };
}

export function BottomSheet({
  entete,
  children,
  position,
  onPosition,
  basDePage = 0,
}: {
  entete: ReactNode;
  children: ReactNode;
  position: PositionPanneau;
  onPosition: (p: PositionPanneau) => void;
  /** Hauteur réservée en bas (barre d'actions fixe). */
  basDePage?: number;
}) {
  const [hauteur, setHauteur] = useState(800);
  const y = useMotionValue(0);
  const controles = useDragControls();
  const reduit = useReducedMotion();
  const pos = positions(hauteur);

  useEffect(() => {
    const maj = () => setHauteur(window.innerHeight);
    maj();
    window.addEventListener("resize", maj);
    return () => window.removeEventListener("resize", maj);
  }, []);

  // Animation « à ressort » vers la position demandée.
  useEffect(() => {
    const cible = positions(hauteur)[position] - HAUT_PLEIN;
    const c = animate(y, cible, reduit ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 42, mass: 0.9 });
    return () => c.stop();
  }, [position, hauteur, y, reduit]);

  const finGlisser = useCallback(
    (_: unknown, info: { velocity: { y: number } }) => {
      const projete = y.get() + HAUT_PLEIN + info.velocity.y * 0.18;
      const candidats = (Object.entries(pos) as [PositionPanneau, number][]).sort(
        (a, b) => Math.abs(a[1] - projete) - Math.abs(b[1] - projete),
      );
      const choisi = candidats[0][0];
      vibrer();
      if (choisi === position) {
        // Même cible : on relance l'animation de retour.
        animate(y, pos[choisi] - HAUT_PLEIN, { type: "spring", stiffness: 420, damping: 42 });
      }
      onPosition(choisi);
    },
    [onPosition, pos, position, y],
  );

  const suivante: Record<PositionPanneau, PositionPanneau> = { replie: "milieu", milieu: "plein", plein: "replie" };
  const decalage = pos[position] - HAUT_PLEIN;

  return (
    <motion.section
      aria-label="Liste des stations"
      className="verre fixed inset-x-0 z-20 flex flex-col rounded-t-[28px] shadow-douce"
      // En plein écran, fond opaque : sinon la carte (pastilles de prix, messages)
      // reste visible à travers le verre dépoli et se mélange à la liste.
      style={{
        top: HAUT_PLEIN,
        height: hauteur - HAUT_PLEIN,
        y,
        ...(position === "plein" ? { background: "var(--fond)", backdropFilter: "none", WebkitBackdropFilter: "none" } : {}),
      }}
      data-position={position}
      drag="y"
      dragListener={false}
      dragControls={controles}
      dragConstraints={{ top: 0, bottom: pos.replie - HAUT_PLEIN }}
      dragElastic={0.08}
      dragMomentum={false}
      onDragEnd={finGlisser}
    >
      <div
        className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(e) => controles.start(e)}
      >
        <button
          type="button"
          onClick={() => onPosition(suivante[position])}
          aria-label={position === "plein" ? "Réduire la liste" : "Agrandir la liste"}
          className="mx-auto flex h-6 w-full items-center justify-center"
        >
          <span className="h-1.5 w-10 rounded-full bg-texte-3/50" />
        </button>
        {entete}
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        style={{ paddingBottom: decalage + basDePage + 16 }}
      >
        {children}
      </div>
    </motion.section>
  );
}
