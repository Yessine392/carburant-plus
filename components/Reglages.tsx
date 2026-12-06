"use client";
// Réglages : carburant, volume du plein, thème. Tout reste sur l'appareil.
import { Info, Monitor, Moon, Sun } from "lucide-react";
import Link from "next/link";
import type { Preferences, Theme } from "@/lib/stockage";
import { GrilleCarburants } from "./ChoixCarburant";

export function Reglages({
  prefs,
  onChange,
}: {
  prefs: Preferences;
  onChange: (p: Partial<Preferences>) => void;
}) {
  const themes: { v: Theme; l: string; I: typeof Sun }[] = [
    { v: "systeme", l: "Système", I: Monitor },
    { v: "sombre", l: "Sombre", I: Moon },
    { v: "clair", l: "Clair", I: Sun },
  ];
  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-3 text-sm font-semibold text-texte-2">Mon carburant</h3>
        <GrilleCarburants valeur={prefs.carburant} onChoix={(carburant) => onChange({ carburant })} />
      </section>

      <section>
        <label htmlFor="volume" className="mb-2 flex items-baseline justify-between text-sm font-semibold text-texte-2">
          Volume d&apos;un plein
          <span className="chiffres text-2xl font-bold text-texte">{prefs.volume} L</span>
        </label>
        <input
          id="volume"
          type="range"
          min={10}
          max={120}
          step={5}
          value={prefs.volume}
          onChange={(e) => onChange({ volume: Number(e.target.value) })}
          className="h-11 w-full accent-teal-500"
        />
        <p className="text-xs text-texte-3">Sert à calculer l&apos;économie réalisée par rapport à la moyenne locale.</p>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-texte-2">Apparence</h3>
        <div role="radiogroup" aria-label="Thème" className="grid grid-cols-3 gap-2 rounded-2xl border border-bordure p-1">
          {themes.map(({ v, l, I }) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={prefs.theme === v}
              onClick={() => onChange({ theme: v })}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium ${
                prefs.theme === v ? "degrade-aurore text-white" : "text-texte-2"
              }`}
            >
              <I aria-hidden className="size-4" /> {l}
            </button>
          ))}
        </div>
      </section>

      <Link
        href="/a-propos"
        className="flex min-h-12 items-center gap-3 rounded-2xl border border-bordure px-4 font-medium"
      >
        <Info aria-hidden className="size-5 text-teal-500" /> À propos, sources et vie privée
      </Link>
    </div>
  );
}
