"use client";
// Élément de la liste : prix en grand, adresse, distance/détour, économie.
import { Clock, Heart, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import type { Niveau } from "@/lib/couleurs";
import { economiePlein, euros } from "@/lib/economie";
import { estPerime, libelleFraicheur } from "@/lib/fraicheur";
import { estOuverte } from "@/lib/horaires";
import type { CodeCarburant, StationAffichee } from "@/lib/types";
import { PrixAnime } from "./PrixAnime";

const COULEUR: Record<Niveau, string> = {
  bon: "bg-bon",
  moyen: "bg-moyen",
  cher: "bg-cher",
  inconnu: "bg-slate-600",
};
const LIBELLE_NIVEAU: Record<Niveau, string> = {
  bon: "bon prix",
  moyen: "prix moyen",
  cher: "prix élevé",
  inconnu: "",
};

export const km = (v: number) => (v < 1 ? `${Math.round(v * 1000)} m` : `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`);
export const minutes = (v: number) => (v < 1 ? "< 1 min" : `${Math.round(v)} min`);

export function CarteStation({
  station: s,
  carburant,
  niveau,
  moyenne,
  volume,
  rang,
  active,
  favori,
  modeTrajet,
  mention,
  onOuvrir,
}: {
  station: StationAffichee & { positionKm?: number; detourReel?: boolean };
  /** Badge mis en avant (ex. « Arrêt conseillé »). */
  mention?: string;
  carburant: CodeCarburant;
  niveau: Niveau;
  moyenne: number | null;
  volume: number;
  rang: number;
  active: boolean;
  favori: boolean;
  modeTrajet: boolean;
  onOuvrir: () => void;
}) {
  const info = s.carburants[carburant];
  const prix = info.rupture ? null : info.prix;
  const perime = estPerime(info.maj);
  const ouverte = estOuverte(s);
  const economie = prix !== null && moyenne !== null ? economiePlein(prix, moyenne, volume) : null;

  const resume = [
    prix !== null ? `${prix.toLocaleString("fr-FR")} euros le litre, ${LIBELLE_NIVEAU[niveau]}` : "en rupture",
    mention ?? "",
    [s.enseigne, s.adresse, s.ville].filter(Boolean).join(", "),
    ouverte === false ? "fermée en ce moment" : "",
    modeTrajet ? `détour d'environ ${minutes(s.detourMin)}` : `à ${km(s.distanceKm)}`,
    economie !== null && economie > 0.05 ? `économie de ${euros(economie)} sur ${volume} litres` : "",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(rang, 10) * 0.035, type: "spring", stiffness: 380, damping: 32 }}
      layout="position"
    >
      <button
        type="button"
        onClick={onOuvrir}
        aria-label={resume}
        className={`group flex w-full items-center gap-4 rounded-[22px] border p-3.5 text-left transition-colors ${
          active ? "border-teal-400/60 bg-teal-500/10" : "border-bordure bg-surface-forte/70 hover:bg-surface-forte"
        }`}
      >
        <motion.div
          layoutId={`prix-${s.id}`}
          className={`flex min-w-[5.75rem] flex-col items-center justify-center rounded-2xl px-2.5 py-2 text-white ${
            prix === null ? "bg-slate-600" : COULEUR[niveau]
          } ${perime ? "opacity-60" : ""}`}
        >
          {prix === null ? (
            <span className="flex items-center gap-1 text-sm font-semibold">
              <TriangleAlert aria-hidden className="size-4" /> Rupture
            </span>
          ) : (
            <>
              <span className="text-[1.375rem] leading-none font-bold tracking-tight">
                <PrixAnime valeur={prix} />
              </span>
              <span className="mt-0.5 text-[0.6875rem] font-medium opacity-90">€ / L</span>
            </>
          )}
        </motion.div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {rang === 0 && prix !== null && !mention && (
              <span className="rounded-full degrade-aurore px-2 py-0.5 text-[0.6875rem] font-bold text-white">
                Top
              </span>
            )}
            {mention && (
              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[0.6875rem] font-bold text-emerald-700 dark:text-emerald-300">
                {mention}
              </span>
            )}
            <span className="truncate">{s.enseigne || s.adresse || "Adresse non communiquée"}</span>
            {favori && <Heart aria-hidden className="size-3.5 shrink-0 fill-rose-500 text-rose-500" />}
          </p>
          <p className="truncate text-sm text-texte-2">
            {s.enseigne ? `${s.adresse}, ${s.ville}` : s.ville}
            {ouverte === false && <span className="font-semibold text-rose-600 dark:text-rose-400"> · Fermée</span>}
            {" · "}
            <span className="chiffres">
              {modeTrajet
                ? `+${minutes(s.detourMin)} de détour${s.detourReel ? "" : " (estimé)"}${s.positionKm !== undefined ? ` · km ${Math.round(s.positionKm)}` : ""}`
                : km(s.distanceKm)}
            </span>
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {economie !== null && economie > 0.05 && (
              <span className="chiffres font-semibold text-emerald-600 dark:text-emerald-400">
                −{euros(economie)} sur {volume} L
              </span>
            )}
            <span className={`flex items-center gap-1 ${perime ? "text-texte-3 line-through decoration-1" : "text-texte-3"}`}>
              <Clock aria-hidden className="size-3" />
              {libelleFraicheur(info.maj)}
            </span>
          </div>
        </div>
      </button>
    </motion.li>
  );
}
