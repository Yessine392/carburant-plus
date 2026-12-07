"use client";
// Feuille modale (glisse du bas sur mobile, centrée sur ordinateur). Échap pour fermer.
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";

export function Modale({
  ouverte,
  titre,
  onFermer,
  children,
}: {
  ouverte: boolean;
  titre: string;
  onFermer: () => void;
  children: ReactNode;
}) {
  const boite = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouverte) return;
    const avant = document.activeElement as HTMLElement | null;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", echap);
    // Focus sur le champ de saisie s'il y en a un (recherche), sinon sur le premier bouton.
    setTimeout(() => {
      const b = boite.current;
      if (!b || b.contains(document.activeElement)) return;
      (b.querySelector<HTMLElement>("input:not([type=range]), textarea") ?? b.querySelector<HTMLElement>("button, a"))?.focus();
    }, 50);
    return () => {
      window.removeEventListener("keydown", echap);
      avant?.focus?.();
    };
  }, [ouverte, onFermer]);

  return (
    <AnimatePresence>
      {ouverte && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            className="absolute inset-0 bg-black/45"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onFermer}
            aria-hidden
          />
          <motion.div
            ref={boite}
            role="dialog"
            aria-modal="true"
            aria-label={titre}
            className="relative max-h-[88dvh] w-full overflow-y-auto rounded-t-[28px] border border-bordure bg-fond-2 p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-douce sm:max-w-lg sm:rounded-[28px]"
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">{titre}</h2>
              <button
                type="button"
                onClick={onFermer}
                aria-label="Fermer"
                className="grid size-10 place-items-center rounded-full border border-bordure"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
