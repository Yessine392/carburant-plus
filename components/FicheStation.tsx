"use client";
// Fiche détaillée d'une station : tous les prix et leur fraîcheur, horaires, services,
// « Y aller », partager, favori, historique 30 jours et signalement d'un prix faux.
import {
  ArrowLeft,
  Bell,
  BellOff,
  Briefcase,
  Car,
  Clock,
  Droplets,
  Flag,
  Heart,
  Home,
  Navigation,
  PlugZap,
  Share2,
  ShoppingBag,
  Sparkles,
  Star,
  TriangleAlert,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import type { Alerte } from "@/lib/alertes";
import { CARBURANTS, infoCarburant } from "@/lib/carburants";
import { phraseEconomie } from "@/lib/economie";
import { estPerime, libelleFraicheur } from "@/lib/fraicheur";
import { texteSignalement, URL_CONTACT_PRIX_CARBURANTS } from "@/lib/historique";
import { lienItineraire, vibrer } from "@/lib/navigation";
import type { CodeCarburant, Station, StationAffichee } from "@/lib/types";
import type { Niveau } from "@/lib/couleurs";
import { km, minutes } from "./CarteStation";
import { HistoriquePrix } from "./HistoriquePrix";
import { PrixAnime } from "./PrixAnime";

const COULEUR: Record<Niveau, string> = { bon: "bg-bon", moyen: "bg-moyen", cher: "bg-cher", inconnu: "bg-slate-600" };

/** Icône associée à un service (correspondance approximative sur le libellé officiel). */
function iconeService(nom: string): LucideIcon {
  const n = nom.toLowerCase();
  if (n.includes("lavage")) return Droplets;
  if (n.includes("gonflage")) return Wind;
  if (n.includes("boutique") || n.includes("alimentaire")) return ShoppingBag;
  if (n.includes("électrique") || n.includes("electrique") || n.includes("recharge")) return PlugZap;
  if (n.includes("location") || n.includes("véhicule")) return Car;
  return Sparkles;
}

const ORDRE_JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

function Horaires({ station }: { station: Station }) {
  const jours = [...station.horaires].sort((a, b) => ORDRE_JOURS.indexOf(a.jour) - ORDRE_JOURS.indexOf(b.jour));
  const avecPlages = jours.some((j) => j.plages.length > 0 || j.ferme);
  const aujourdHui = ORDRE_JOURS[(new Date().getDay() + 6) % 7];
  return (
    <section aria-labelledby="titre-horaires" className="rounded-[24px] border border-bordure bg-surface-forte/70 p-4">
      <h3 id="titre-horaires" className="mb-2 flex items-center gap-2 font-semibold">
        <Clock aria-hidden className="size-4 text-teal-500" /> Horaires
      </h3>
      {station.automate24 && (
        <p className="mb-2 text-sm font-medium text-emerald-600 dark:text-emerald-400">Automate carte bancaire 24 h/24</p>
      )}
      {avecPlages ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {jours.map((j) => (
            <div key={j.jour} className={`contents ${j.jour === aujourdHui ? "font-semibold" : "text-texte-2"}`}>
              <dt>{j.jour}</dt>
              <dd className="chiffres text-right">
                {j.ferme ? "Fermé" : j.plages.length ? j.plages.map((p) => `${p.ouverture} – ${p.fermeture}`).join(", ") : "Non communiqué"}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-texte-2">Horaires non communiqués par la station.</p>
      )}
    </section>
  );
}

export function FicheStation({
  station: s,
  carburant,
  niveau,
  moyenne,
  volume,
  favori,
  onFavori,
  onAlerte,
  onFermer,
}: {
  station: Station & Partial<Pick<StationAffichee, "distanceKm" | "detourMin">>;
  carburant: CodeCarburant;
  niveau: Niveau;
  moyenne: number | null;
  volume: number;
  favori: { etiquette: string; alerte?: Alerte | null } | null;
  onFavori: (etiquette: string | null) => void;
  /** Crée, modifie ou supprime (null) l'alerte de prix du favori. */
  onAlerte: (a: Alerte | null) => void;
  onFermer: () => void;
}) {
  const [choixEtiquette, setChoixEtiquette] = useState(false);
  const [partage, setPartage] = useState<string | null>(null);
  const principal = s.carburants[carburant];
  const prix = principal.rupture ? null : principal.prix;
  const phrase = prix !== null ? phraseEconomie(prix, moyenne, volume) : null;

  async function partager() {
    vibrer();
    const url = `${window.location.origin}/?station=${s.id}`;
    const texte = `${s.adresse}, ${s.ville}${prix !== null ? ` : ${prix.toLocaleString("fr-FR")} €/L` : ""} — via Carburant +`;
    try {
      if (navigator.share) await navigator.share({ title: "Carburant +", text: texte, url });
      else {
        await navigator.clipboard.writeText(`${texte} ${url}`);
        setPartage("Lien copié");
      }
    } catch {
      /* partage annulé */
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
        <button
          type="button"
          onClick={onFermer}
          className="grid size-11 place-items-center rounded-full border border-bordure bg-surface-forte"
          aria-label="Retour à la liste"
        >
          <ArrowLeft aria-hidden className="size-5" />
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              vibrer();
              if (favori) onFavori(null);
              else setChoixEtiquette(true);
            }}
            aria-pressed={!!favori}
            aria-label={favori ? "Retirer des favoris" : "Ajouter aux favoris"}
            className="grid size-11 place-items-center rounded-full border border-bordure bg-surface-forte"
          >
            <Heart aria-hidden className={`size-5 ${favori ? "fill-rose-500 text-rose-500" : ""}`} />
          </button>
          <button
            type="button"
            onClick={partager}
            aria-label="Partager cette station"
            className="grid size-11 place-items-center rounded-full border border-bordure bg-surface-forte"
          >
            <Share2 aria-hidden className="size-5" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-32">
        {choixEtiquette && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[20px] border border-bordure bg-surface-forte p-3"
          >
            <p className="mb-2 text-sm font-medium">Enregistrer comme…</p>
            <div className="flex flex-wrap gap-2">
              {[
                { e: "Domicile", I: Home },
                { e: "Travail", I: Briefcase },
                { e: "Favori", I: Star },
              ].map(({ e, I }) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    onFavori(e);
                    setChoixEtiquette(false);
                  }}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-bordure px-4 text-sm font-medium"
                >
                  <I aria-hidden className="size-4" /> {e}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        <header>
          {favori && <p className="text-xs font-semibold tracking-wide text-rose-500 uppercase">{favori.etiquette}</p>}
          <h2 className="text-2xl leading-tight font-bold">{s.enseigne || s.adresse || "Station"}</h2>
          <p className="text-texte-2">
            {s.enseigne && `${s.adresse}, `}
            {s.cp} {s.ville}
            {s.type === "autoroute" && " · Autoroute"}
            {s.distanceKm !== undefined && <span className="chiffres"> · {km(s.distanceKm)}</span>}
            {s.detourMin !== undefined && (
              <span className="chiffres">
                {" "}
                · détour {(s as { detourReel?: boolean }).detourReel ? "par la route" : "≈"} {minutes(s.detourMin)}
              </span>
            )}
          </p>
        </header>

        <motion.div
          layoutId={`prix-${s.id}`}
          className={`rounded-[28px] p-5 text-white shadow-douce ${prix === null ? "bg-slate-600" : COULEUR[niveau]}`}
        >
          <p className="text-sm font-semibold opacity-90">{CARBURANTS.find((c) => c.code === carburant)?.nom}</p>
          {prix === null ? (
            <p className="mt-1 flex items-center gap-2 text-3xl font-bold">
              <TriangleAlert aria-hidden className="size-7" /> En rupture
            </p>
          ) : (
            <p className="mt-1 text-5xl font-extrabold tracking-tight">
              <PrixAnime valeur={prix} /> <span className="text-xl font-semibold opacity-90">€/L</span>
            </p>
          )}
          <p className={`mt-1 text-sm ${estPerime(principal.maj) ? "opacity-70" : "opacity-90"}`}>
            Mis à jour {libelleFraicheur(principal.maj)}
            {estPerime(principal.maj) && " · prix possiblement ancien"}
          </p>
          {phrase && <p className="mt-3 rounded-2xl bg-black/15 px-3 py-2 text-[0.9375rem] font-medium">{phrase}</p>}
        </motion.div>

        <div className="grid grid-cols-2 gap-3">
          <a
            href={lienItineraire(s)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => vibrer()}
            className="col-span-2 flex min-h-14 items-center justify-center gap-2 rounded-2xl degrade-aurore text-lg font-semibold text-white shadow-douce"
          >
            <Navigation aria-hidden className="size-5" /> Y aller
          </a>
          {partage && (
            <p role="status" className="col-span-2 text-center text-sm text-texte-2">
              {partage}
            </p>
          )}
        </div>

        {favori && (
          <ReglageAlerte
            alerte={favori.alerte ?? null}
            carburant={carburant}
            prixActuel={prix}
            onAlerte={onAlerte}
          />
        )}
        {!favori && (
          <p className="flex items-center gap-2 px-1 text-sm text-texte-2">
            <Bell aria-hidden className="size-4 shrink-0" /> Ajoutez cette station à vos favoris pour être prévenu quand son
            prix baisse.
          </p>
        )}

        <HistoriquePrix idStation={s.id} cp={s.cp} carburant={carburant} prixActuel={prix} />

        <section aria-labelledby="titre-prix" className="rounded-[24px] border border-bordure bg-surface-forte/70 p-4">
          <h3 id="titre-prix" className="mb-2 font-semibold">
            Tous les carburants
          </h3>
          <ul className="divide-y divide-bordure">
            {CARBURANTS.map((c) => {
              const p = s.carburants[c.code];
              if (p.prix === null && !p.rupture) return null;
              const ancien = estPerime(p.maj);
              return (
                <li key={c.code} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className={`font-medium ${c.code === carburant ? "text-teal-600 dark:text-teal-400" : ""}`}>{c.nom}</p>
                    <p className="text-xs text-texte-3">
                      {p.rupture
                        ? `Rupture ${p.rupture === "definitive" ? "définitive" : "temporaire"}`
                        : `Mis à jour ${libelleFraicheur(p.maj)}`}
                    </p>
                  </div>
                  <p className={`chiffres text-xl font-bold ${ancien || p.rupture ? "text-texte-3" : ""}`}>
                    {p.rupture ? (
                      <span className="flex items-center gap-1 text-base text-amber-600 dark:text-amber-400">
                        <TriangleAlert aria-hidden className="size-4" /> Rupture
                      </span>
                    ) : (
                      <>
                        {p.prix?.toLocaleString("fr-FR", { minimumFractionDigits: 3 })} <span className="text-sm font-medium">€</span>
                      </>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        <Horaires station={s} />

        {s.services.length > 0 && (
          <section aria-labelledby="titre-services" className="rounded-[24px] border border-bordure bg-surface-forte/70 p-4">
            <h3 id="titre-services" className="mb-3 font-semibold">
              Services
            </h3>
            <ul className="flex flex-wrap gap-2">
              {s.services.map((sv) => {
                const I = iconeService(sv);
                return (
                  <li key={sv} className="flex items-center gap-1.5 rounded-full border border-bordure px-3 py-1.5 text-sm text-texte-2">
                    <I aria-hidden className="size-4 text-teal-500" /> {sv}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <SignalerPrix station={s} carburant={carburant} prix={prix} />
      </div>
    </div>
  );
}

/** Copie un message prérempli puis ouvre le formulaire de contact officiel. */
function SignalerPrix({ station: s, carburant, prix }: { station: Station; carburant: CodeCarburant; prix: number | null }) {
  const [copie, setCopie] = useState(false);
  async function signaler() {
    vibrer();
    const texte = texteSignalement({ ...s, carburant: infoCarburant(carburant).nom, prixAffiche: prix });
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
    } catch {
      /* presse-papiers indisponible : le formulaire s'ouvre quand même */
    }
  }
  return (
    <div className="px-1 text-center">
      <a
        href={URL_CONTACT_PRIX_CARBURANTS}
        target="_blank"
        rel="noopener noreferrer"
        onClick={signaler}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-bordure px-4 text-sm font-medium text-texte-2"
      >
        <Flag aria-hidden className="size-4" /> Signaler un prix faux
      </a>
      <p role="status" className="mt-1.5 text-xs text-texte-3">
        {copie
          ? "Message copié : collez-le dans le formulaire de prix-carburants.gouv.fr et indiquez le prix constaté."
          : "Ouvre le formulaire officiel de prix-carburants.gouv.fr avec un message prêt à coller."}
      </p>
    </div>
  );
}

function ReglageAlerte({
  alerte,
  carburant,
  prixActuel,
  onAlerte,
}: {
  alerte: Alerte | null;
  carburant: CodeCarburant;
  prixActuel: number | null;
  onAlerte: (a: Alerte | null) => void;
}) {
  const proposition = alerte?.seuil ?? (prixActuel !== null ? Math.floor((prixActuel - 0.03) * 100) / 100 : 1.8);
  const [seuil, setSeuil] = useState(proposition.toFixed(2).replace(".", ","));
  const [message, setMessage] = useState<string | null>(null);
  const valeur = Number(seuil.replace(",", "."));
  const valide = Number.isFinite(valeur) && valeur > 0.3 && valeur < 4;
  const nom = infoCarburant(alerte?.carburant ?? carburant).nom;

  async function activer() {
    if (!valide) return;
    vibrer();
    onAlerte({ carburant: alerte?.carburant ?? carburant, seuil: valeur, dernierPrixNotifie: null });
    const { demanderPermission } = await import("@/lib/notifications");
    const permission = await demanderPermission();
    setMessage(
      permission === "granted"
        ? "Alerte enregistrée. Vous serez prévenu à l'ouverture de l'appli, et en arrière-plan si votre téléphone le permet (appli installée sur Android)."
        : "Alerte enregistrée. Les notifications n'étant pas autorisées, l'alerte s'affichera à l'ouverture de l'appli.",
    );
  }

  return (
    <section aria-labelledby="titre-alerte" className="rounded-[24px] border border-bordure bg-surface-forte/70 p-4">
      <h3 id="titre-alerte" className="mb-1 flex items-center gap-2 font-semibold">
        <Bell aria-hidden className="size-4 text-teal-500" /> Alerte de prix
      </h3>
      <p className="mb-3 text-sm text-texte-2">
        {alerte
          ? `Active : prévenez-moi quand le ${nom} passe sous ${alerte.seuil.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €.`
          : `Être prévenu quand le ${nom} passe sous un seuil. Rien ne quitte votre appareil.`}
      </p>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          activer();
        }}
      >
        <label htmlFor="seuil-alerte" className="sr-only">
          Seuil en euros par litre
        </label>
        <div className="relative w-32">
          <input
            id="seuil-alerte"
            inputMode="decimal"
            value={seuil}
            onChange={(e) => setSeuil(e.target.value)}
            aria-invalid={!valide}
            className="chiffres min-h-11 w-full rounded-2xl border border-bordure bg-fond pr-10 pl-3 text-right font-semibold"
          />
          <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-texte-3">
            €/L
          </span>
        </div>
        <button
          type="submit"
          disabled={!valide}
          className="min-h-11 flex-1 rounded-2xl degrade-aurore px-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {alerte ? "Mettre à jour" : "Activer"}
        </button>
        {alerte && (
          <button
            type="button"
            onClick={() => {
              onAlerte(null);
              setMessage("Alerte supprimée.");
            }}
            aria-label="Supprimer l'alerte"
            className="grid size-11 shrink-0 place-items-center rounded-2xl border border-bordure"
          >
            <BellOff aria-hidden className="size-4" />
          </button>
        )}
      </form>
      {message && (
        <p role="status" className="mt-2 text-sm text-texte-2">
          {message}
        </p>
      )}
    </section>
  );
}
