// Page « À propos » : mission, sources des données, vie privée.
import { ArrowLeft, Database, Heart, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PiedDePage } from "@/components/PiedDePage";

export const metadata: Metadata = {
  title: "À propos",
  description: "Mission, sources des données et vie privée de Carburant +, une application libre de Code Commun.",
};

function Bloc({ icone: I, titre, children }: { icone: typeof Heart; titre: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] border border-bordure bg-surface-forte/70 p-5">
      <h2 className="mb-2 flex items-center gap-2 text-lg font-bold">
        <I aria-hidden className="size-5 text-teal-500" /> {titre}
      </h2>
      <div className="space-y-2 text-[0.9375rem] leading-relaxed text-texte-2">{children}</div>
    </section>
  );
}

export default function APropos() {
  return (
    <main className="lueur-aurore min-h-dvh px-5 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <div className="mx-auto max-w-2xl space-y-5">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-bordure px-4 font-medium">
          <ArrowLeft aria-hidden className="size-4" /> Retour
        </Link>
        <header className="flex items-center gap-4">
          <Logo className="size-14" />
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Carburant +</h1>
            <p className="text-texte-2">Une application de la communauté Code Commun</p>
          </div>
        </header>

        <Bloc icone={Heart} titre="Notre mission">
          <p>
            Permettre à chacun, en moins de 10 secondes, de trouver la station la moins chère et la plus pratique autour de
            soi ou sur son trajet. Gratuitement, sans compte, sans publicité et sans pistage.
          </p>
          <p>
            Carburant + fait partie de Code Commun, « l&apos;encyclopédie libre des applications » : des applis utiles,
            créées et entretenues par la communauté.
          </p>
        </Bloc>

        <Bloc icone={Database} titre="D'où viennent les données ?">
          <p>
            <strong className="text-texte">Prix des carburants</strong> : jeu de données « Prix des carburants en France –
            Flux instantané – v2 » publié par le Ministère de l&apos;Économie (DGCCRF) sur data.economie.gouv.fr, sous
            Licence Ouverte (Etalab). Il est mis à jour toutes les 10 minutes à partir des déclarations des stations ; nous
            le relisons au plus toutes les 10 minutes.
          </p>
          <p>
            Un prix déclaré il y a plus de 48 heures est affiché en grisé : il peut ne plus être exact. En cas
            d&apos;écart sur place, signalez-le sur prix-carburants.gouv.fr.
          </p>
          <p>
            <strong className="text-texte">Recherche d&apos;adresses</strong> : Géoplateforme de l&apos;IGN (Base Adresse
            Nationale). <strong className="text-texte">Itinéraires</strong> : OSRM, à partir des données OpenStreetMap.
            <strong className="text-texte"> Carte</strong> : OpenFreeMap et © contributeurs OpenStreetMap (licence ODbL).
          </p>
          <p>
            <strong className="text-texte">Enseignes</strong> : jeu « Stations service » d&apos;OpenStreetMap France
            (licence ODbL). <strong className="text-texte">Bornes de recharge</strong> : base nationale IRVE consolidée
            (Licence Ouverte). <strong className="text-texte">Tendance 30 jours</strong> : fichiers quotidiens du
            Ministère de l&apos;Économie, moyennes calculées chaque nuit.{" "}
            <strong className="text-texte">Pays frontaliers</strong> : Weekly Oil Bulletin de la Commission européenne
            (CC BY 4.0), moyennes nationales hebdomadaires.
          </p>
        </Bloc>

        <Bloc icone={ShieldCheck} titre="Vie privée">
          <ul className="list-disc space-y-1 pl-5">
            <li>Aucun compte, aucun cookie, aucun outil de mesure d&apos;audience, aucune publicité.</li>
            <li>
              Votre position n&apos;est jamais enregistrée. Elle est arrondie à environ 1 km avant d&apos;interroger le
              service des prix, depuis notre serveur.
            </li>
            <li>
              Vos recherches d&apos;adresses et vos itinéraires passent par notre serveur : les services de l&apos;IGN et
              d&apos;OSRM ne voient pas votre adresse IP.
            </li>
            <li>
              Les fonds de carte sont chargés directement depuis OpenFreeMap, comme pour toute carte en ligne : ce service
              voit donc la zone affichée, sans savoir qui vous êtes.
            </li>
            <li>
              Votre carburant, vos réglages, vos favoris et vos derniers résultats restent sur votre téléphone (stockage
              local du navigateur). Effacer les données du site les supprime définitivement.
            </li>
            <li>
              Les alertes de prix n&apos;utilisent aucun serveur de notifications : votre seuil reste sur l&apos;appareil,
              qui vérifie lui-même les prix à l&apos;ouverture (et en arrière-plan si votre navigateur le permet).
            </li>
          </ul>
        </Bloc>
        <PiedDePage />
      </div>
    </main>
  );
}
