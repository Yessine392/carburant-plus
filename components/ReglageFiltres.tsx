"use client";
// Filtres de la liste et de la carte (enregistrés sur l'appareil).
import type { Filtres } from "@/lib/stockage";

function Interrupteur({
  id,
  titre,
  detail,
  actif,
  onChange,
}: {
  id: string;
  titre: string;
  detail: string;
  actif: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <label htmlFor={id} className="min-w-0">
        <span className="block font-semibold">{titre}</span>
        <span className="block text-sm text-texte-2">{detail}</span>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={actif}
        onClick={() => onChange(!actif)}
        className={`relative h-8 w-13 shrink-0 rounded-full transition-colors ${actif ? "degrade-aurore" : "bg-surface-forte ring-1 ring-bordure"}`}
      >
        <span
          aria-hidden
          className={`absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform ${actif ? "translate-x-5" : ""}`}
        />
      </button>
    </div>
  );
}

export function ReglageFiltres({
  filtres,
  onChange,
  resultat,
}: {
  filtres: Filtres;
  onChange: (f: Partial<Filtres>) => void;
  resultat: string;
}) {
  const choix: { v: Filtres["autoroute"]; l: string }[] = [
    { v: "toutes", l: "Toutes" },
    { v: "sans", l: "Sans autoroute" },
    { v: "seulement", l: "Autoroute" },
  ];
  return (
    <div>
      <div className="divide-y divide-bordure">
        <Interrupteur
          id="f-ouvert"
          titre="Ouvertes maintenant"
          detail="D'après les horaires déclarés par la station."
          actif={filtres.ouvert}
          onChange={(ouvert) => onChange({ ouvert })}
        />
        <Interrupteur
          id="f-automate"
          titre="Automate 24h/24"
          detail="Paiement par carte à toute heure."
          actif={filtres.automate}
          onChange={(automate) => onChange({ automate })}
        />
        <Interrupteur
          id="f-recents"
          titre="Prix récents uniquement"
          detail="Masque les prix non mis à jour depuis plus de 48 h."
          actif={filtres.recents}
          onChange={(recents) => onChange({ recents })}
        />
      </div>
      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-semibold text-texte-2">Stations d&apos;autoroute</legend>
        <div className="grid grid-cols-3 gap-2">
          {choix.map((c) => (
            <button
              key={c.v}
              type="button"
              aria-pressed={filtres.autoroute === c.v}
              onClick={() => onChange({ autoroute: c.v })}
              className={`min-h-11 rounded-2xl border px-2 text-sm font-semibold ${
                filtres.autoroute === c.v ? "border-transparent degrade-aurore text-white" : "border-bordure text-texte-2"
              }`}
            >
              {c.l}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="chiffres mt-5 text-center text-sm text-texte-2" aria-live="polite">
        {resultat}
      </p>
    </div>
  );
}
