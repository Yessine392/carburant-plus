"use client";
// Choix du carburant : écran d'accueil au premier lancement, puis sélecteur compact.
import { Check } from "lucide-react";
import { motion } from "motion/react";
import { CARBURANTS } from "@/lib/carburants";
import { vibrer } from "@/lib/navigation";
import type { CodeCarburant } from "@/lib/types";
import { Logo } from "./Logo";
import { PiedDePage } from "./PiedDePage";

export function GrilleCarburants({
  valeur,
  onChoix,
}: {
  valeur: CodeCarburant | null;
  onChoix: (c: CodeCarburant) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Carburant" className="grid grid-cols-2 gap-3">
      {CARBURANTS.map((c, i) => {
        const actif = c.code === valeur;
        return (
          <motion.button
            key={c.code}
            type="button"
            role="radio"
            aria-checked={actif}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i, type: "spring", stiffness: 360, damping: 30 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              vibrer();
              onChoix(c.code);
            }}
            className={`relative flex min-h-[5.5rem] flex-col items-start justify-center rounded-[22px] border p-4 text-left transition-colors ${
              actif ? "border-transparent degrade-aurore text-white shadow-douce" : "border-bordure bg-surface-forte/80"
            }`}
          >
            <span className="text-xl font-bold">{c.nom}</span>
            <span className={`text-sm ${actif ? "text-white/90" : "text-texte-2"}`}>{c.aide}</span>
            {actif && <Check aria-hidden className="absolute top-3 right-3 size-5" />}
          </motion.button>
        );
      })}
    </div>
  );
}

/** Écran affiché une seule fois, au premier lancement. */
export function AccueilPremierLancement({ onChoix }: { onChoix: (c: CodeCarburant) => void }) {
  return (
    <main className="lueur-aurore flex min-h-dvh flex-col px-5 pt-[max(env(safe-area-inset-top),2.5rem)]">
      <div className="mx-auto w-full max-w-md flex-1">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mb-6">
          <Logo className="size-14" />
        </motion.div>
        <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight">
          Le plein, <span className="texte-aurore">au meilleur prix.</span>
        </h1>
        <p className="mt-2 text-texte-2">
          Choisissez votre carburant. On s&apos;en souviendra sur cet appareil, et seulement ici.
        </p>
        <div className="mt-8">
          <GrilleCarburants valeur={null} onChoix={onChoix} />
        </div>
      </div>
      <PiedDePage />
    </main>
  );
}
