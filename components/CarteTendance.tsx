"use client";
// Carte « Tendance 30 jours » : courbe des prix moyens, conseil, et pays frontaliers.
import { Globe2, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { prixLitre } from "@/lib/economie";
import { analyserTendance, type ReponseTendance } from "@/lib/tendance";

const centimes = (v: number) => {
  const c = Math.round(v * 100);
  return c === 0 ? "stable" : `${c > 0 ? "+" : "−"}${Math.abs(c)} ct`;
};
const jourCourt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

function Courbe({ serie, couleur }: { serie: (number | null)[]; couleur: string }) {
  const pts = serie.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  if (pts.length < 2) return null;
  const min = Math.min(...pts.map((p) => p[1]));
  const max = Math.max(...pts.map((p) => p[1]));
  const L = 120;
  const H = 36;
  const x = (i: number) => (i / (serie.length - 1)) * L;
  const y = (v: number) => (max === min ? H / 2 : H - 3 - ((v - min) / (max - min)) * (H - 6));
  const d = pts.map(([i, v], k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const [di, dv] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${L} ${H}`} className="h-9 w-30 shrink-0 overflow-visible" aria-hidden>
      <path d={d} fill="none" stroke={couleur} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(di)} cy={y(dv)} r={3} fill={couleur} />
    </svg>
  );
}

export function CarteTendance({ donnees }: { donnees: ReponseTendance }) {
  const serie = donnees.departement?.prix ?? donnees.national;
  const a = analyserTendance(serie);
  const voisins = donnees.frontaliers.filter((p) => p.prix !== null);
  if (!a && !voisins.length) return null;
  const couleur = a?.direction === "hausse" ? "#f43f5e" : a?.direction === "baisse" ? "#10b981" : "#94a3b8";
  const Icone = a?.direction === "hausse" ? TrendingUp : a?.direction === "baisse" ? TrendingDown : Minus;
  const zone = donnees.departement ? `département ${donnees.departement.code}` : "France";
  return (
    <section aria-label="Tendance des prix" className="mx-4 mb-3 rounded-[22px] border border-bordure bg-surface-forte/70 p-3.5">
      {a && (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-texte-3 uppercase">
              <Icone aria-hidden className="size-3.5" style={{ color: couleur }} />
              Tendance 30 j · {zone}
            </p>
            <p className="chiffres mt-0.5 text-sm">
              <span className="font-bold">{prixLitre(a.dernier)} €</span>
              <span className="text-texte-2">
                {" "}
                · {centimes(a.variation7j)} en 7 j · {centimes(a.variationPeriode)} en 30 j
              </span>
            </p>
          </div>
          <Courbe serie={serie} couleur={couleur} />
        </div>
      )}
      {a && <p className="mt-1.5 text-sm font-medium">{a.conseil}</p>}
      {voisins.length > 0 && (
        <div className={a ? "mt-3 border-t border-bordure pt-2.5" : ""}>
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-texte-3 uppercase">
            <Globe2 aria-hidden className="size-3.5" /> De l&apos;autre côté de la frontière
          </p>
          <ul className="chiffres mt-1 space-y-0.5 text-sm">
            {voisins.map((v) => {
              const ecart = donnees.franceSemaine !== null && v.prix !== null ? v.prix - donnees.franceSemaine : null;
              return (
                <li key={v.code} className="flex justify-between gap-2">
                  <span>{v.nom}</span>
                  <span>
                    <span className="font-semibold">{prixLitre(v.prix!)} €</span>
                    {ecart !== null && (
                      <span className={ecart < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                        {" "}
                        ({centimes(ecart)} vs France)
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-xs text-texte-3">
            Moyennes nationales, semaine du {donnees.semaine ? jourCourt(donnees.semaine) : "—"} (Commission européenne).
          </p>
        </div>
      )}
    </section>
  );
}
