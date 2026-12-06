"use client";
// Saisie du trajet : départ, arrivée et écart maximal autour de l'itinéraire.
import { ArrowDownUp, Route } from "lucide-react";
import type { Position } from "@/lib/types";
import { RechercheLieu } from "./RechercheLieu";

export const COULOIRS = [1, 2, 5, 10];

export function PanneauTrajet({
  depart,
  arrivee,
  couloir,
  onDepart,
  onArrivee,
  onCouloir,
  onMaPosition,
  onInverser,
  onChercher,
  enCours,
}: {
  depart: Position | null;
  arrivee: Position | null;
  couloir: number;
  onDepart: (p: Position) => void;
  onArrivee: (p: Position) => void;
  onCouloir: (km: number) => void;
  onMaPosition: () => void;
  onInverser: () => void;
  onChercher: () => void;
  enCours: boolean;
}) {
  return (
    <form
      className="space-y-3 px-4 pb-3"
      onSubmit={(e) => {
        e.preventDefault();
        onChercher();
      }}
    >
      <div className="relative space-y-2">
        <RechercheLieu
          key={`d-${depart?.lat}-${depart?.libelle}`}
          libelle="Départ"
          placeholder="Départ"
          valeurInitiale={depart?.libelle ?? ""}
          onChoix={onDepart}
          avecMaPosition
          onMaPosition={onMaPosition}
        />
        <RechercheLieu key={`a-${arrivee?.lat}-${arrivee?.libelle}`} libelle="Arrivée" placeholder="Arrivée" valeurInitiale={arrivee?.libelle ?? ""} onChoix={onArrivee} />
        <button
          type="button"
          onClick={onInverser}
          aria-label="Inverser départ et arrivée"
          className="absolute top-1/2 right-12 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-bordure bg-surface-forte"
        >
          <ArrowDownUp aria-hidden className="size-4" />
        </button>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-texte-2">Écart maximal autour de l&apos;itinéraire</legend>
        <div className="flex gap-2">
          {COULOIRS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={couloir === c}
              onClick={() => onCouloir(c)}
              className={`chiffres min-h-10 flex-1 rounded-full border text-sm font-semibold ${
                couloir === c ? "border-transparent degrade-aurore text-white" : "border-bordure text-texte-2"
              }`}
            >
              {c} km
            </button>
          ))}
        </div>
      </fieldset>
      <button
        type="submit"
        disabled={!depart || !arrivee || enCours}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl degrade-aurore font-semibold text-white shadow-douce disabled:opacity-50"
      >
        <Route aria-hidden className="size-5" /> {enCours ? "Calcul de l'itinéraire…" : "Trouver les stations sur ma route"}
      </button>
    </form>
  );
}
