"use client";
// Courbe des prix de la station sur les 30 derniers jours, dans la fiche station.
import { History } from "lucide-react";
import { useEffect, useState } from "react";
import { prixLitre } from "@/lib/economie";
import { chargerHistorique, type HistoriqueStation, phraseHistorique, serieStation } from "@/lib/historique";
import type { CodeCarburant } from "@/lib/types";

const jourCourt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function Courbe({ h }: { h: HistoriqueStation }) {
  const L = 300;
  const H = 80;
  const n = h.prix.length;
  const x = (i: number) => (i / (n - 1)) * L;
  const y = (v: number) => (h.max === h.min ? H / 2 : H - 6 - ((v - h.min) / (h.max - h.min)) * (H - 12));
  // Marches d'escalier : un prix reste valable jusqu'au changement suivant.
  let d = "";
  let precedent: number | null = null;
  h.prix.forEach((v, i) => {
    if (v === null) return;
    if (precedent === null) d += `M${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    else d += `L${x(i).toFixed(1)},${y(precedent).toFixed(1)}L${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    precedent = v;
  });
  const dernier = h.prix[n - 1];
  return (
    <svg viewBox={`0 0 ${L} ${H}`} preserveAspectRatio="none" className="h-20 w-full overflow-visible" aria-hidden>
      <line x1={0} x2={L} y1={y(h.min)} y2={y(h.min)} className="stroke-bordure" strokeDasharray="3 4" />
      <line x1={0} x2={L} y1={y(h.max)} y2={y(h.max)} className="stroke-bordure" strokeDasharray="3 4" />
      <path d={d} fill="none" stroke="#14b8a6" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {dernier !== null && <circle cx={x(n - 1)} cy={y(dernier)} r={4} fill="#14b8a6" />}
    </svg>
  );
}

export function HistoriquePrix({
  idStation,
  cp,
  carburant,
  prixActuel,
}: {
  idStation: string;
  cp: string;
  carburant: CodeCarburant;
  prixActuel: number | null;
}) {
  const [h, setH] = useState<HistoriqueStation | null>(null);

  useEffect(() => {
    let actif = true;
    chargerHistorique(cp).then((f) => {
      if (actif) setH(f ? serieStation(f, idStation, carburant) : null);
    });
    return () => {
      actif = false;
    };
  }, [cp, idStation, carburant]);

  // Pas de données (station récente, département absent) : on n'affiche rien.
  if (!h) return null;
  const actuel = prixActuel ?? h.prix[h.prix.length - 1]!;
  return (
    <section aria-labelledby="titre-historique" className="rounded-[24px] border border-bordure bg-surface-forte/70 p-4">
      <h3 id="titre-historique" className="mb-1 flex items-center gap-2 font-semibold">
        <History aria-hidden className="size-4 text-teal-500" /> Prix sur 30 jours
      </h3>
      <p className="mb-3 text-sm text-texte-2">
        {phraseHistorique(h, actuel)}{" "}
        {h.changements === 0 ? "Aucun changement." : `${h.changements} changement${h.changements > 1 ? "s" : ""} de prix.`}
      </p>
      <Courbe h={h} />
      <div className="chiffres mt-1 flex justify-between text-xs text-texte-3">
        <span>{jourCourt(h.jours[0])}</span>
        <span>{jourCourt(h.jours[h.jours.length - 1])}</span>
      </div>
      <dl className="chiffres mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-fond-2/60 px-3 py-2">
          <dt className="text-xs text-texte-3">Plus bas</dt>
          <dd className="font-bold">{prixLitre(h.min)} €</dd>
        </div>
        <div className="rounded-2xl bg-fond-2/60 px-3 py-2">
          <dt className="text-xs text-texte-3">Plus haut</dt>
          <dd className="font-bold">{prixLitre(h.max)} €</dd>
        </div>
      </dl>
    </section>
  );
}
