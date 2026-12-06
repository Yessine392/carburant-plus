"use client";
// États de l'interface : chargement (squelettes), aucun résultat, erreurs…
// Chaque état a un message humain et propose une action.
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";

export function Squelettes({ nombre = 5 }: { nombre?: number }) {
  return (
    <ul aria-busy="true" aria-label="Chargement des stations" className="space-y-3 px-4 py-2">
      {Array.from({ length: nombre }, (_, i) => (
        <li key={i} className="flex items-center gap-4 rounded-[22px] border border-bordure bg-surface-forte/60 p-4">
          <div className="squelette h-12 w-20 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <div className="squelette h-4 w-3/4 rounded-full" />
            <div className="squelette h-3 w-1/2 rounded-full" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export interface ActionEtat {
  libelle: string;
  onClick: () => void;
  icone?: LucideIcon;
  secondaire?: boolean;
}

export function MessageEtat({
  icone: Icone,
  titre,
  texte,
  actions = [],
}: {
  icone: LucideIcon;
  titre: string;
  texte: string;
  actions?: ActionEtat[];
}) {
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-4 my-4 flex flex-col items-center rounded-[24px] border border-bordure bg-surface-forte/70 px-6 py-8 text-center"
    >
      <div className="mb-4 grid size-14 place-items-center rounded-2xl degrade-aurore text-white shadow-douce">
        <Icone aria-hidden className="size-7" />
      </div>
      <h2 className="text-lg font-semibold">{titre}</h2>
      <p className="mt-1 max-w-sm text-[0.9375rem] text-texte-2">{texte}</p>
      {actions.length > 0 && (
        <div className="mt-5 flex w-full max-w-xs flex-col gap-2">
          {actions.map(({ libelle, onClick, icone: I, secondaire }) => (
            <button
              key={libelle}
              onClick={onClick}
              className={
                secondaire
                  ? "flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-bordure px-4 font-medium"
                  : "flex min-h-12 items-center justify-center gap-2 rounded-2xl degrade-aurore px-4 font-semibold text-white shadow-douce"
              }
            >
              {I && <I aria-hidden className="size-5" />}
              {libelle}
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
