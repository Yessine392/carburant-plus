"use client";
// Bornes de recharge électrique : élément de liste et fiche détaillée.
import { ArrowLeft, BatteryCharging, Clock, Euro, Navigation, PlugZap, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { LIBELLE_VITESSE, prisesLisibles, puissance, vitesse } from "@/lib/bornes";
import { lienItineraire, vibrer } from "@/lib/navigation";
import type { Borne, BorneAffichee } from "@/lib/types";
import { km } from "./CarteStation";

const COULEUR: Record<ReturnType<typeof vitesse>, string> = {
  ultra: "bg-violet-600",
  rapide: "bg-blue-600",
  normale: "bg-cyan-700",
};

export function CarteBorne({
  borne: b,
  rang,
  active,
  onOuvrir,
}: {
  borne: BorneAffichee;
  rang: number;
  active: boolean;
  onOuvrir: () => void;
}) {
  const v = vitesse(b.puissanceKw);
  const prises = prisesLisibles(b);
  return (
    <motion.li
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(rang, 8) * 0.03 }}
    >
      <button
        type="button"
        onClick={onOuvrir}
        aria-label={[
          b.enseigne,
          b.nom,
          `${puissance(b.puissanceKw)}, recharge ${LIBELLE_VITESSE[v].toLowerCase()}`,
          `${b.pointsDeCharge} point${b.pointsDeCharge > 1 ? "s" : ""} de charge`,
          `à ${km(b.distanceKm)}`,
          b.gratuit ? "gratuite" : "",
        ]
          .filter(Boolean)
          .join(", ")}
        className={`flex w-full items-center gap-4 rounded-[22px] border p-3.5 text-left transition-colors ${
          active ? "border-teal-500 bg-surface-forte" : "border-bordure bg-surface-forte/70"
        }`}
      >
        <div className={`grid h-14 w-20 shrink-0 place-items-center rounded-2xl text-white ${COULEUR[v]}`}>
          <span className="chiffres text-lg leading-none font-bold">{Math.round(b.puissanceKw)}</span>
          <span className="text-[0.6875rem] leading-none font-semibold opacity-90">kW</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{b.enseigne}</p>
          <p className="truncate text-sm text-texte-2">
            {b.adresse || b.nom} · <span className="chiffres">{km(b.distanceKm)}</span>
          </p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-texte-3">
            <span>{LIBELLE_VITESSE[v]}</span>
            <span className="chiffres">
              {b.pointsDeCharge} point{b.pointsDeCharge > 1 ? "s" : ""}
            </span>
            {prises.length > 0 && <span className="truncate">{prises.join(", ")}</span>}
            {b.gratuit && <span className="font-semibold text-emerald-600 dark:text-emerald-400">Gratuit</span>}
          </p>
        </div>
      </button>
    </motion.li>
  );
}

export function FicheBorne({ borne: b, onFermer }: { borne: Borne & { distanceKm?: number }; onFermer: () => void }) {
  const v = vitesse(b.puissanceKw);
  const lignes = [
    { I: PlugZap, t: "Prises", v: prisesLisibles(b).join(", ") || "Non précisé" },
    { I: BatteryCharging, t: "Points de charge", v: String(b.pointsDeCharge) },
    { I: Euro, t: "Tarif", v: b.gratuit ? "Gratuit" : b.tarif || "Non communiqué" },
    { I: Clock, t: "Horaires", v: b.horaires === "24/7" ? "24h/24, 7j/7" : b.horaires || "Non communiqués" },
    { I: ShieldCheck, t: "Accès", v: b.acces || "Non précisé" },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-3 pb-2">
        <button
          type="button"
          onClick={onFermer}
          className="grid size-11 place-items-center rounded-full border border-bordure bg-surface-forte"
          aria-label="Retour à la liste"
        >
          <ArrowLeft aria-hidden className="size-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-32">
        <header>
          <p className="text-xs font-semibold tracking-wide text-texte-3 uppercase">
            Recharge {LIBELLE_VITESSE[v].toLowerCase()} · {puissance(b.puissanceKw)}
          </p>
          <h2 className="text-2xl leading-tight font-bold">{b.enseigne}</h2>
          <p className="text-texte-2">
            {b.nom}
            {b.adresse && ` · ${b.adresse}`}
            {b.distanceKm !== undefined && <span className="chiffres"> · {km(b.distanceKm)}</span>}
          </p>
        </header>
        <a
          href={lienItineraire({ lat: b.lat, lon: b.lon, adresse: b.adresse || b.nom, ville: "" })}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => vibrer()}
          className="flex min-h-14 items-center justify-center gap-2 rounded-2xl degrade-aurore text-lg font-semibold text-white shadow-douce"
        >
          <Navigation aria-hidden className="size-5" /> Y aller
        </a>
        <section className="rounded-[24px] border border-bordure bg-surface-forte/70 p-4">
          <dl className="divide-y divide-bordure">
            {lignes.map(({ I, t, v: val }) => (
              <div key={t} className="flex gap-3 py-2.5">
                <I aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-500" />
                <dt className="w-32 shrink-0 text-sm text-texte-2">{t}</dt>
                <dd className="min-w-0 text-sm font-medium break-words">{val}</dd>
              </div>
            ))}
          </dl>
        </section>
        <p className="px-2 text-center text-xs text-texte-3">
          Source : base nationale des infrastructures de recharge (IRVE), déclarée par les opérateurs
          {b.maj ? `, mise à jour le ${new Date(b.maj).toLocaleDateString("fr-FR")}` : ""}. Disponibilité en temps réel non
          garantie.
        </p>
      </div>
    </div>
  );
}
