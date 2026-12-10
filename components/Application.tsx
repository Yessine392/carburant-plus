"use client";
// Cœur de l'application : état, chargement des données et mise en page
// (carte plein écran + panneau glissant sur mobile, colonne latérale sur ordinateur).
import {
  ArrowDownWideNarrow,
  BellRing,
  X,
  ChevronDown,
  CloudOff,
  Fuel,
  Heart,
  LocateFixed,
  LocateOff,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Search,
  Settings2,
  SlidersHorizontal,
  TriangleAlert,
  WifiOff,
  Zap,
} from "lucide-react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { infoCarburant } from "@/lib/carburants";
import {
  chargerBornes,
  chargerStations,
  chargerStationsParIds,
  chargerTendance,
  chargerTrajet,
  demanderPosition,
  ErreurReseau,
} from "@/lib/client";
import { departementDepuisCp, type ReponseTendance } from "@/lib/tendance";
import { echellePrix } from "@/lib/couleurs";
import { type AlerteDeclenchee, alertesDeclenchees, majApresVerification } from "@/lib/alertes";
import { type PlanArret, planifierArrets } from "@/lib/autonomie";
import { filtrerBornes, PUISSANCES_MIN, puissance, vitesse } from "@/lib/bornes";
import { filtrerStations, nombreFiltresActifs } from "@/lib/filtres";
import { euros, moyenne, prixLitre } from "@/lib/economie";
import { distanceKm, estimerDetour } from "@/lib/geo";
import { useEnLigne, useMediaQuery, useThemeEffectif } from "@/lib/hooks";
import { vibrer } from "@/lib/navigation";
import {
  derniersResultats,
  type Favori,
  FILTRES_DEFAUT,
  memoriserResultats,
  type Preferences,
  PREFERENCES_DEFAUT,
  useStockage,
} from "@/lib/stockage";
import { prixDisponible, trierStations } from "@/lib/tri";
import type {
  BorneAffichee,
  ModeTri,
  Position,
  ReponseBornes,
  ReponseStations,
  ReponseTrajet,
  Station,
  StationAffichee,
} from "@/lib/types";
import { BottomSheet, type PositionPanneau } from "./BottomSheet";
import { CarteBorne, FicheBorne } from "./Bornes";
import type { PointCarte } from "./Carte";
import { CarteStation, km } from "./CarteStation";
import { CarteTendance } from "./CarteTendance";
import { AccueilPremierLancement } from "./ChoixCarburant";
import { MessageEtat, Squelettes } from "./Etats";
import { FicheStation } from "./FicheStation";
import { Logo } from "./Logo";
import { Modale } from "./Modale";
import { PanneauTrajet } from "./PanneauTrajet";
import { PiedDePage } from "./PiedDePage";
import { RechercheLieu } from "./RechercheLieu";
import { Reglages } from "./Reglages";
import { ReglageFiltres } from "./ReglageFiltres";

// La carte (MapLibre, ~250 ko) est chargée à part, après le premier affichage.
const Carte = dynamic(() => import("./Carte"), {
  ssr: false,
  loading: () => <div className="lueur-aurore absolute inset-0" aria-hidden />,
});

type Mode = "autour" | "trajet" | "bornes";
type EtatChargement = "repos" | "chargement" | "ok" | "erreur";
type StationListe = StationAffichee & { positionKm?: number };

const RAYONS = [2, 5, 10, 20];
const TRIS: { v: ModeTri; l: string }[] = [
  { v: "prix", l: "Prix" },
  { v: "distance", l: "Distance" },
  { v: "compromis", l: "Compromis" },
];

const dateCourte = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function Application({ modeInitial = "autour" }: { modeInitial?: Mode }) {
  // --- Préférences et favoris (stockés uniquement sur l'appareil) ---
  const [prefs, setPrefs, prefsChargees] = useStockage<Preferences>("preferences", PREFERENCES_DEFAUT);
  const majPrefs = useCallback((p: Partial<Preferences>) => setPrefs((a) => ({ ...a, ...p })), [setPrefs]);
  const [favoris, setFavoris] = useStockage<Favori[]>("favoris", []);
  const theme = useThemeEffectif(prefs.theme);
  const grandEcran = useMediaQuery("(min-width: 1024px)");
  const enLigne = useEnLigne();
  const carburant = prefs.carburant ?? "gazole";
  const filtres = useMemo(() => ({ ...FILTRES_DEFAUT, ...prefs.filtres }), [prefs.filtres]);

  // --- Recherche autour d'un point ---
  const [mode, setMode] = useState<Mode>(modeInitial);
  const [position, setPosition] = useState<Position | null>(null);
  const [etatPosition, setEtatPosition] = useState<"inconnu" | "demande" | "refusee" | "ok">("inconnu");
  const [donnees, setDonnees] = useState<(ReponseStations & { horsLigne?: boolean }) | null>(null);
  const [etat, setEtat] = useState<EtatChargement>("repos");
  const [erreur, setErreur] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  // Derniers résultats mémorisés : affichés dès l'ouverture, en attendant la position et les prix à jour.
  const [apercu] = useState(() => {
    if (typeof window === "undefined") return null;
    const m = derniersResultats<ReponseStations & { position: Position }>();
    return m?.donnees?.stations?.length && m.donnees.position ? m : null;
  });
  // Centre de la carte après un déplacement manuel (bouton « Chercher dans cette zone »).
  const [centreCarte, setCentreCarte] = useState<Position | null>(null);
  const sansRecadrage = useRef(false);

  // --- Mode trajet ---
  const [depart, setDepart] = useState<Position | null>(null);
  const [arrivee, setArrivee] = useState<Position | null>(null);
  const [couloir, setCouloir] = useState(5);
  const [trajet, setTrajet] = useState<(ReponseTrajet & { horsLigne?: boolean }) | null>(null);
  const [etatTrajet, setEtatTrajet] = useState<EtatChargement>("repos");
  const [erreurTrajet, setErreurTrajet] = useState<string | null>(null);
  const [formulaireTrajet, setFormulaireTrajet] = useState(true);

  // --- Interface ---
  const [selection, setSelection] = useState<string | null>(null);
  const [stationExterne, setStationExterne] = useState<Station | null>(null);
  const [panneau, setPanneau] = useState<PositionPanneau>("milieu");
  const [modale, setModale] = useState<null | "reglages" | "recherche" | "filtres">(null);
  const [cleCadrage, setCleCadrage] = useState(0);
  const [alertesVues, setAlertesVues] = useState<AlerteDeclenchee[]>([]);

  // Service worker (hors ligne + installation), uniquement en production.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Lien partagé « /?station=123 » : on ouvre directement la fiche.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("station");
    if (!id) return;
    chargerStationsParIds([id])
      .then((r) => {
        if (r.stations[0]) {
          setStationExterne(r.stations[0]);
          setSelection(r.stations[0].id);
        }
      })
      .catch(() => {});
  }, []);

  // Rafraîchit les prix des favoris à l'ouverture (la dernière version connue reste affichée hors ligne).
  const idsFavoris = favoris.map((f) => f.id).join(",");
  useEffect(() => {
    if (!idsFavoris) return;
    chargerStationsParIds(idsFavoris.split(","))
      .then((r) =>
        setFavoris((liste) => {
          const fraiche = liste.map((f) => {
            const s = r.stations.find((x) => x.id === f.id);
            return s ? { ...f, station: s, vuLe: r.recupereLe } : f;
          });
          // Alertes de prix : on signale les nouveaux passages sous le seuil, une seule fois par prix.
          const declenchees = alertesDeclenchees(fraiche);
          if (declenchees.length) setAlertesVues(declenchees);
          return fraiche.map((f) => {
            if (!f.alerte) return f;
            const p = f.station.carburants[f.alerte.carburant];
            return { ...f, alerte: majApresVerification(f.alerte, p && !p.rupture ? p.prix : null) };
          });
        }),
      )
      .catch(() => {});
    // On ne rafraîchit qu'à l'ouverture ou quand la liste des favoris change.
  }, [idsFavoris, setFavoris]);

  // Alertes déclenchées à l'ouverture (bannière), et seuils transmis au service worker.
  const cleAlertes = JSON.stringify(favoris.filter((f) => f.alerte).map((f) => [f.id, f.alerte?.seuil, f.alerte?.carburant]));
  const aDejaEuDesAlertes = useRef(false);
  useEffect(() => {
    // Rien à transmettre tant qu'aucune alerte n'a été créée (évite de réveiller le service worker).
    if (cleAlertes === "[]" && !aDejaEuDesAlertes.current) return;
    aDejaEuDesAlertes.current = true;
    import("@/lib/notifications").then(({ synchroniserAlertes }) => synchroniserAlertes(favoris)).catch(() => {});
    // Seuls les seuils comptent : inutile de resynchroniser à chaque rafraîchissement de prix.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleAlertes]);

  const localiser = useCallback(async () => {
    setEtatPosition("demande");
    try {
      const p = await demanderPosition();
      setPosition(p);
      setEtatPosition("ok");
      setCleCadrage((n) => n + 1);
      return p;
    } catch {
      // Sans position, on repart de la dernière recherche si elle existe.
      if (apercu) {
        setPosition({
          ...apercu.donnees.position,
          libelle: apercu.donnees.position.libelle ?? "Dernière recherche",
        });
        setEtatPosition("ok");
        return null;
      }
      setEtatPosition("refusee");
      // Sur mobile, on déplie le panneau pour que le message et ses actions soient visibles.
      setPanneau("plein");
      return null;
    }
  }, [apercu]);

  // Première demande de position, une fois le carburant connu.
  useEffect(() => {
    if (prefsChargees && prefs.carburant && mode !== "trajet" && etatPosition === "inconnu") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      localiser();
    }
  }, [prefsChargees, prefs.carburant, mode, etatPosition, localiser]);

  // Chargement des stations autour du point choisi.
  useEffect(() => {
    if (!position || !prefs.carburant) return;
    const ctrl = new AbortController();
    const cle = `${position.lat.toFixed(3)},${position.lon.toFixed(3)},${prefs.rayonKm},${prefs.carburant}`;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEtat("chargement");
    setErreur(null);
    chargerStations(position, prefs.rayonKm, prefs.carburant, ctrl.signal)
      .then((r) => {
        setDonnees(r);
        setEtat("ok");
        // Après « Chercher dans cette zone », la carte reste où l'utilisateur l'a placée.
        if (!sansRecadrage.current) setCleCadrage((n) => n + 1);
        sansRecadrage.current = false;
        memoriserResultats(cle, { ...r, position });
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        // Hors ligne ou API indisponible : on ressort les derniers résultats mémorisés.
        const memo = derniersResultats<ReponseStations & { position: Position }>();
        if (memo && memo.donnees.stations.length) {
          setDonnees({ ...memo.donnees, horsLigne: true });
          if (e instanceof ErreurReseau && e.horsLigne) setPosition((p) => p ?? memo.donnees.position);
          setEtat("ok");
        } else setEtat("erreur");
        setErreur(e.message);
      });
    return () => ctrl.abort();
  }, [position, prefs.rayonKm, prefs.carburant, essai]);

  // Au retour du réseau, on relance la recherche.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (enLigne && donnees?.horsLigne) setEssai((n) => n + 1);
  }, [enLigne, donnees?.horsLigne]);

  const chercherTrajet = useCallback(async () => {
    if (!depart || !arrivee || !prefs.carburant) return;
    setEtatTrajet("chargement");
    setErreurTrajet(null);
    setSelection(null);
    try {
      const r = await chargerTrajet(depart, arrivee, couloir, prefs.carburant);
      setTrajet(r);
      setEtatTrajet("ok");
      setCleCadrage((n) => n + 1);
      setPanneau("milieu");
      setFormulaireTrajet(false);
      vibrer();
    } catch (e) {
      setErreurTrajet((e as Error).message);
      setEtatTrajet("erreur");
    }
  }, [depart, arrivee, couloir, prefs.carburant]);

  // Recherche automatique dès que départ et arrivée sont connus, puis à chaque changement
  // d'écart ou de carburant.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (depart && arrivee) chercherTrajet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couloir, prefs.carburant, depart, arrivee]);

  // --- Données dérivées ---
  // Aperçu : derniers résultats du même carburant, tant que les nouveaux ne sont pas arrivés.
  const apercuActif = !!(mode === "autour" && !donnees && apercu?.cle.endsWith(`,${carburant}`));
  const donneesVues = donnees ?? (apercuActif ? apercu!.donnees : null);
  const positionVue =
    mode === "bornes"
      ? (position ?? apercu?.donnees.position ?? null)
      : donnees
        ? position
        : apercuActif
          ? (position ?? apercu!.donnees.position)
          : position;

  // --- Bornes de recharge ---
  const [bornes, setBornes] = useState<ReponseBornes | null>(null);
  const [etatBornes, setEtatBornes] = useState<EtatChargement>("repos");
  const [erreurBornes, setErreurBornes] = useState<string | null>(null);
  const [essaiBornes, setEssaiBornes] = useState(0);
  const optionsBornes = { puissanceMin: 0, ccs: false, ...prefs.bornes };
  useEffect(() => {
    if (mode !== "bornes" || !positionVue) return;
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEtatBornes("chargement");
    setErreurBornes(null);
    chargerBornes(positionVue, prefs.rayonKm, ctrl.signal)
      .then((r) => {
        setBornes(r);
        setEtatBornes("ok");
        if (!sansRecadrage.current) setCleCadrage((n) => n + 1);
        sansRecadrage.current = false;
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setErreurBornes(e.message);
        setEtatBornes("erreur");
      });
    return () => ctrl.abort();
    // La position est comparée par valeur pour éviter des rechargements inutiles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, positionVue?.lat, positionVue?.lon, prefs.rayonKm, essaiBornes]);
  const bornesAffichees: BorneAffichee[] = useMemo(() => {
    if (mode !== "bornes" || !bornes || !positionVue) return [];
    const liste = bornes.bornes
      .map((b) => ({ ...b, distanceKm: distanceKm(positionVue, b) }))
      .filter((b) => b.distanceKm <= prefs.rayonKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return filtrerBornes(liste, optionsBornes.puissanceMin, optionsBornes.ccs);
     
  }, [mode, bornes, positionVue, prefs.rayonKm, optionsBornes.puissanceMin, optionsBornes.ccs]);

  const stationsBrutes: StationListe[] = useMemo(() => {
    if (mode === "trajet") {
      return (trajet?.stations ?? []).map((s) => ({
        ...s,
        distanceKm: s.distanceTraceKm,
        ...(s.detourMin != null && s.detourKm != null
          ? { detourMin: s.detourMin, detourKm: s.detourKm }
          : estimerDetour(s.distanceTraceKm)),
      }));
    }
    if (!donneesVues || !positionVue) return [];
    return donneesVues.stations
      .map((s) => {
        const d = distanceKm(positionVue, s);
        // Pour le compromis, on compte l'aller-retour depuis votre position.
        return { ...s, distanceKm: d, ...estimerDetour(d) };
      })
      .filter((s) => s.distanceKm <= prefs.rayonKm);
  }, [mode, trajet, donneesVues, positionVue, prefs.rayonKm]);
  // Département de la station la plus proche, pour la tendance locale.
  const departement = useMemo(() => {
    if (mode !== "autour" || !stationsBrutes.length) return null;
    const proche = stationsBrutes.reduce((a, b) => (b.distanceKm < a.distanceKm ? b : a));
    return departementDepuisCp(proche.cp);
  }, [mode, stationsBrutes]);
  const [tendance, setTendance] = useState<ReponseTendance | null>(null);
  useEffect(() => {
    if (!prefs.carburant) return;
    const ctrl = new AbortController();
    chargerTendance(prefs.carburant, departement, ctrl.signal)
      .then(setTendance)
      .catch(() => {});
    return () => ctrl.abort();
  }, [prefs.carburant, departement]);

  const stationsZone = useMemo(
    () => filtrerStations(stationsBrutes, carburant, filtres),
    [stationsBrutes, carburant, filtres],
  );

  const plan = useMemo(
    () =>
      mode === "trajet" && trajet && prefs.autonomieKm
        ? planifierArrets(stationsZone, carburant, prefs.autonomieKm, trajet.distanceKm, { volume: prefs.volume, dureeMin: trajet.dureeMin })
        : null,
    [mode, trajet, stationsZone, carburant, prefs.autonomieKm, prefs.volume],
  );
  const triees = useMemo(() => {
    const liste = trierStations(stationsZone, carburant, prefs.tri, {
      volume: prefs.volume,
    });
    // Les arrêts conseillés (mode trajet avec autonomie) passent en tête de liste, dans l'ordre du trajet.
    const ids = plan?.arrets.map((a) => a.id) ?? [];
    if (!ids.length) return liste;
    const arrets = ids.map((id) => liste.find((s) => s.id === id)).filter((s) => s !== undefined);
    return [...arrets, ...liste.filter((s) => !ids.includes(s.id))];
  }, [stationsZone, carburant, prefs.tri, prefs.volume, plan]);
  const prixZone = useMemo(
    () => stationsBrutes.map((s) => prixDisponible(s, carburant)).filter((p): p is number => p !== null),
    [stationsBrutes, carburant],
  );
  const moyenneZone = useMemo(() => moyenne(prixZone), [prixZone]);
  const niveau = useMemo(() => echellePrix(prixZone), [prixZone]);

  const stationOuverte: (Station & Partial<StationAffichee>) | null = useMemo(() => {
    if (!selection) return null;
    return (
      triees.find((s) => s.id === selection) ??
      (stationExterne?.id === selection ? stationExterne : null) ??
      favoris.find((f) => f.id === selection)?.station ??
      null
    );
  }, [selection, triees, stationExterne, favoris]);
  const favoriOuvert = favoris.find((f) => f.id === selection) ?? null;

  const ouvrir = useCallback((id: string) => {
    vibrer();
    setSelection(id);
  }, []);
  const fermer = useCallback(() => setSelection(null), []);

  const basculerFavori = useCallback(
    (etiquette: string | null) => {
      if (!stationOuverte) return;
      setFavoris((liste) => {
        const sans = liste.filter((f) => f.id !== stationOuverte.id);
        if (etiquette === null) return sans;
        // On ne garde que les champs de la station (pas la distance, propre à une recherche).
        const { distanceKm: _d, detourKm: _k, detourMin: _m, ...station } = stationOuverte as StationAffichee;
        void _d;
        void _k;
        void _m;
        return [
          ...sans,
          {
            id: station.id,
            etiquette,
            station,
            vuLe: new Date().toISOString(),
          },
        ];
      });
    },
    [stationOuverte, setFavoris],
  );

  const changerMode = (m: Mode) => {
    vibrer();
    setMode(m);
    setSelection(null);
    setCleCadrage((n) => n + 1);
    if (m === "trajet" && !depart && position) setDepart({ ...position, libelle: position.libelle ?? "Ma position" });
    window.history.replaceState(null, "", m === "trajet" ? "/trajet" : m === "bornes" ? "/bornes" : "/");
  };

  // Points de la carte : prix des stations, ou puissance des bornes.
  const points: PointCarte[] = useMemo(
    () =>
      mode === "bornes"
        ? bornesAffichees.map((b) => ({
            id: b.id,
            lat: b.lat,
            lon: b.lon,
            texte: puissance(b.puissanceKw),
            niveau: vitesse(b.puissanceKw),
            ordre: -b.puissanceKw + b.distanceKm,
          }))
        : triees.map((s) => {
            const prix = prixDisponible(s, carburant);
            return {
              id: s.id,
              lat: s.lat,
              lon: s.lon,
              texte: prix === null ? "—" : prixLitre(prix),
              niveau: niveau(prix),
              ordre: prix ?? 99,
              vide: prix === null,
            };
          }),
    [mode, bornesAffichees, triees, carburant, niveau],
  );

  // --- Premier lancement : choix du carburant ---
  if (!prefsChargees) return <div className="lueur-aurore min-h-dvh" aria-hidden />;
  if (!prefs.carburant) return <AccueilPremierLancement onChoix={(c) => majPrefs({ carburant: c })} />;

  const info = infoCarburant(carburant);
  const nbFiltres = nombreFiltresActifs(filtres);
  const filtresMasquent = stationsBrutes.length > 0 && stationsZone.length === 0;
  const etatListe: EtatChargement = apercuActif ? "ok" : mode === "autour" ? etat : etatTrajet;
  const etatCourant = etatListe;
  const horsLigne = mode === "autour" ? donnees?.horsLigne : trajet?.horsLigne;
  const recupereLe = mode === "autour" ? donnees?.recupereLe : trajet?.recupereLe;

  // --- En-tête du panneau (résumé, rayon, tri) ---
  const enTete = (
    <div className="space-y-3 pb-3">
      {mode === "trajet" && !formulaireTrajet && trajet ? (
        <div className="flex items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="truncate text-sm text-texte-2">
              {depart?.libelle} → {arrivee?.libelle}
            </p>
            <h1 className="text-xl font-bold tracking-tight" aria-live="polite">
              {etatTrajet === "chargement"
                ? "Recherche des stations…"
                : `${triees.length} station${triees.length > 1 ? "s" : ""} · ${info.nom}`}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setFormulaireTrajet(true)}
            className="min-h-11 shrink-0 rounded-full border border-bordure px-4 text-sm font-semibold"
          >
            Modifier
          </button>
        </div>
      ) : mode === "trajet" ? (
        <PanneauTrajet
          depart={depart}
          arrivee={arrivee}
          couloir={couloir}
          onDepart={setDepart}
          onArrivee={setArrivee}
          onCouloir={setCouloir}
          onMaPosition={async () => {
            const p = position ?? (await localiser());
            if (p) setDepart({ ...p, libelle: "Ma position" });
          }}
          onInverser={() => {
            setDepart(arrivee);
            setArrivee(depart);
          }}
          onChercher={chercherTrajet}
          enCours={etatTrajet === "chargement"}
          autonomie={prefs.autonomieKm ?? null}
          onAutonomie={(autonomieKm) => majPrefs({ autonomieKm })}
        />
      ) : (
        <div className="flex items-end justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm text-texte-2">
              <MapPin aria-hidden className="size-4 shrink-0" />
              <span className="truncate">{positionVue?.libelle ?? "Choisissez un lieu"}</span>
            </p>
            <h1 className="text-xl font-bold tracking-tight" aria-live="polite">
              {mode === "bornes"
                ? etatBornes === "chargement"
                  ? "Recherche des bornes…"
                  : `${bornesAffichees.length} borne${bornesAffichees.length > 1 ? "s" : ""} de recharge`
                : etat === "chargement"
                  ? "Recherche des stations…"
                  : triees.length
                    ? `${triees.length} station${triees.length > 1 ? "s" : ""} · ${info.nom}`
                    : `Stations ${info.nom}`}
            </h1>
          </div>
          {mode === "autour" && moyenneZone !== null && (
            <div className="shrink-0 text-right">
              <p className="text-xs text-texte-3">Moyenne</p>
              <p className="chiffres text-lg font-bold">{prixLitre(moyenneZone)} €</p>
            </div>
          )}
        </div>
      )}

      {mode !== "trajet" && positionVue && (
        <div className="flex gap-2 px-4" role="group" aria-label="Rayon de recherche">
          {RAYONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={prefs.rayonKm === r}
              onClick={() => {
                vibrer();
                majPrefs({ rayonKm: r });
              }}
              className={`chiffres min-h-10 flex-1 rounded-full border text-sm font-semibold transition-colors ${
                prefs.rayonKm === r ? "border-transparent degrade-aurore text-white" : "border-bordure text-texte-2"
              }`}
            >
              {r} km
            </button>
          ))}
        </div>
      )}

      {mode === "bornes" && positionVue && (
        <div className="flex items-center gap-2 px-4">
          <div
            role="radiogroup"
            aria-label="Puissance minimale"
            className="grid flex-1 grid-cols-3 rounded-full border border-bordure p-0.5"
          >
            {PUISSANCES_MIN.map((kw) => (
              <button
                key={kw}
                type="button"
                role="radio"
                aria-checked={optionsBornes.puissanceMin === kw}
                onClick={() => majPrefs({ bornes: { ...optionsBornes, puissanceMin: kw } })}
                className={`min-h-9 rounded-full text-sm font-medium ${
                  optionsBornes.puissanceMin === kw
                    ? "bg-surface-forte text-texte shadow-sm ring-1 ring-bordure"
                    : "text-texte-2"
                }`}
              >
                {kw === 0 ? "Toutes" : `≥ ${kw} kW`}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={optionsBornes.ccs}
            onClick={() =>
              majPrefs({
                bornes: { ...optionsBornes, ccs: !optionsBornes.ccs },
              })
            }
            className={`min-h-10 shrink-0 rounded-full border px-3 text-sm font-semibold ${
              optionsBornes.ccs ? "border-transparent degrade-aurore text-white" : "border-bordure text-texte-2"
            }`}
          >
            Combo CCS
          </button>
        </div>
      )}

      {(mode === "trajet" ? trajet : mode === "autour" ? positionVue : null) && (
        <div className="flex items-center gap-2 px-4">
          <ArrowDownWideNarrow aria-hidden className="size-4 shrink-0 text-texte-3" />
          <div
            role="radiogroup"
            aria-label="Trier par"
            className="grid flex-1 grid-cols-3 rounded-full border border-bordure p-0.5"
          >
            {TRIS.map((t) => (
              <button
                key={t.v}
                type="button"
                role="radio"
                aria-checked={prefs.tri === t.v}
                onClick={() => majPrefs({ tri: t.v })}
                className={`relative min-h-9 rounded-full text-sm font-medium ${prefs.tri === t.v ? "text-texte" : "text-texte-2"}`}
              >
                {prefs.tri === t.v && (
                  <motion.span
                    layoutId="tri-actif"
                    className="absolute inset-0 rounded-full bg-surface-forte shadow-sm ring-1 ring-bordure"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <span className="relative">{t.l}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setModale("filtres")}
            aria-label={`Filtres${nbFiltres ? ` (${nbFiltres} actif${nbFiltres > 1 ? "s" : ""})` : ""}`}
            className={`relative grid size-10 shrink-0 place-items-center rounded-full border ${
              nbFiltres ? "border-transparent degrade-aurore text-white" : "border-bordure text-texte-2"
            }`}
          >
            <SlidersHorizontal aria-hidden className="size-4" />
            {nbFiltres > 0 && (
              <span className="chiffres absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-texte text-[0.6875rem] font-bold text-fond">
                {nbFiltres}
              </span>
            )}
          </button>
        </div>
      )}

      {apercuActif && apercu && (
        <p
          role="status"
          className="mx-4 flex items-center gap-2 rounded-2xl bg-surface-forte px-3 py-2 text-sm text-texte-2"
        >
          <RefreshCw aria-hidden className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
          Dernière recherche ({dateCourte(apercu.donnees.recupereLe)}), mise à jour en cours…
        </p>
      )}

      {horsLigne && recupereLe && (
        <p
          role="status"
          className="mx-4 flex items-center gap-2 rounded-2xl bg-amber-500/15 px-3 py-2 text-sm text-amber-700 dark:text-amber-300"
        >
          <WifiOff aria-hidden className="size-4 shrink-0" />
          Hors ligne : résultats du {dateCourte(recupereLe)}.
        </p>
      )}
      {mode === "trajet" && trajet && etatTrajet === "ok" && (
        <p className="chiffres px-4 text-sm text-texte-2">
          {moyenneZone !== null && `Moyenne ${prixLitre(moyenneZone)} € · `}
          {Math.round(trajet.distanceKm)} km · {Math.floor(trajet.dureeMin / 60)} h{" "}
          {String(Math.round(trajet.dureeMin % 60)).padStart(2, "0")}
          {plan && (
            <span className="mt-1 flex items-center gap-1.5 font-medium text-texte">
              <Fuel aria-hidden className="size-4 shrink-0" />
              {messagePlan(plan, prefs.autonomieKm ?? 0)}
            </span>
          )}
          {trajet.source === "ligne-droite" && (
            <span className="mt-1 flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
              <TriangleAlert aria-hidden className="size-4" /> Itinéraire routier indisponible : estimation en ligne
              droite.
            </span>
          )}
        </p>
      )}
    </div>
  );

  // --- Contenu : favoris, états, liste ---
  const favorisVisibles = mode === "autour" && favoris.length > 0;
  const contenu = (
    <>
      {alertesVues.length > 0 && (
        <section role="alert" aria-label="Alertes de prix" className="mx-4 mb-3 space-y-2">
          {alertesVues.map((a) => (
            <div key={a.id} className="flex items-center gap-3 rounded-2xl bg-emerald-500/15 p-3 text-sm">
              <BellRing aria-hidden className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <button type="button" onClick={() => ouvrir(a.id)} className="min-w-0 flex-1 text-left">
                <span className="block font-semibold">
                  {a.etiquette} : {infoCarburant(a.carburant).nom} à {prixLitre(a.prix)} €
                </span>
                <span className="block text-texte-2">Sous votre seuil de {prixLitre(a.seuil)} €.</span>
              </button>
              <button
                type="button"
                onClick={() => setAlertesVues((l) => l.filter((x) => x.id !== a.id))}
                aria-label="Fermer l'alerte"
                className="grid size-9 shrink-0 place-items-center rounded-full"
              >
                <X aria-hidden className="size-4" />
              </button>
            </div>
          ))}
        </section>
      )}

      {favorisVisibles && (
        <section aria-label="Mes stations favorites" className="px-4 pb-3">
          <ul className="sans-barre flex gap-2 overflow-x-auto">
            {favoris.map((f) => {
              const p = prixDisponible(f.station, carburant);
              return (
                <li key={f.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => ouvrir(f.id)}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-bordure bg-surface-forte/80 px-3 py-2 text-left"
                  >
                    <Heart aria-hidden className="size-4 fill-rose-500 text-rose-500" />
                    <span>
                      <span className="block text-xs text-texte-3">{f.etiquette}</span>
                      <span className="chiffres block font-bold">{p === null ? "—" : `${prixLitre(p)} €`}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {mode === "autour" && tendance && tendance.carburant === carburant && positionVue && (
        <CarteTendance donnees={tendance} />
      )}

      {mode !== "trajet" && etatPosition === "demande" && !positionVue && (
        <MessageEtat
          icone={LocateFixed}
          titre="Recherche de votre position…"
          texte="Autorisez la localisation dans votre navigateur, ou cherchez directement une ville : la position n'est jamais obligatoire."
          actions={[
            {
              libelle: "Chercher un lieu",
              icone: Search,
              onClick: () => setModale("recherche"),
            },
          ]}
        />
      )}
      {mode !== "trajet" && etatPosition === "refusee" && !positionVue && (
        <MessageEtat
          icone={LocateOff}
          titre="Position non disponible"
          texte="Pas de souci : la géolocalisation n'est jamais obligatoire. Cherchez une ville, un code postal ou une adresse."
          actions={[
            {
              libelle: "Chercher un lieu",
              icone: Search,
              onClick: () => setModale("recherche"),
            },
            {
              libelle: "Réessayer la position",
              icone: LocateFixed,
              onClick: localiser,
              secondaire: true,
            },
          ]}
        />
      )}
      {mode === "bornes" && (
        <>
          {etatBornes === "chargement" && positionVue && <Squelettes />}
          {etatBornes === "erreur" && (
            <MessageEtat
              icone={enLigne ? CloudOff : WifiOff}
              titre={enLigne ? "Bornes indisponibles" : "Vous êtes hors ligne"}
              texte={erreurBornes ?? "Le service des bornes ne répond pas pour le moment."}
              actions={[
                {
                  libelle: "Réessayer",
                  icone: RefreshCw,
                  onClick: () => setEssaiBornes((n) => n + 1),
                },
              ]}
            />
          )}
          {etatBornes === "ok" && bornesAffichees.length === 0 && (
            <MessageEtat
              icone={Zap}
              titre="Aucune borne trouvée"
              texte={`Aucune borne${optionsBornes.puissanceMin ? ` d'au moins ${optionsBornes.puissanceMin} kW` : ""}${optionsBornes.ccs ? " avec prise Combo CCS" : ""} à moins de ${prefs.rayonKm} km.`}
              actions={
                prefs.rayonKm < 20
                  ? [
                      {
                        libelle: `Élargir à ${RAYONS[RAYONS.indexOf(prefs.rayonKm) + 1]} km`,
                        onClick: () =>
                          majPrefs({
                            rayonKm: RAYONS[RAYONS.indexOf(prefs.rayonKm) + 1],
                          }),
                      },
                    ]
                  : []
              }
            />
          )}
          {etatBornes === "ok" && bornesAffichees.length > 0 && (
            <ol className="space-y-2.5 px-4" aria-label="Bornes de recharge, des plus proches aux plus éloignées">
              {bornesAffichees.map((b, i) => (
                <CarteBorne key={b.id} borne={b} rang={i} active={b.id === selection} onOuvrir={() => ouvrir(b.id)} />
              ))}
            </ol>
          )}
          {etatBornes === "ok" && bornes?.tronque && (
            <p className="px-6 pt-3 text-center text-xs text-texte-3">
              Les 300 bornes les plus proches sont affichées.
            </p>
          )}
        </>
      )}
      {mode !== "bornes" && etatCourant === "chargement" && (mode === "trajet" || position) && <Squelettes />}
      {mode !== "bornes" && etatCourant === "erreur" && (
        <MessageEtat
          icone={enLigne ? CloudOff : WifiOff}
          titre={enLigne ? "Données indisponibles" : "Vous êtes hors ligne"}
          texte={
            (mode === "autour" ? erreur : erreurTrajet) ??
            "Le service des prix ne répond pas pour le moment. Vos favoris restent consultables."
          }
          actions={[
            {
              libelle: "Réessayer",
              icone: RefreshCw,
              onClick: () => (mode === "autour" ? setEssai((n) => n + 1) : chercherTrajet()),
            },
          ]}
        />
      )}
      {mode !== "bornes" && etatCourant === "ok" && filtresMasquent && (
        <MessageEtat
          icone={SlidersHorizontal}
          titre="Aucune station ne correspond aux filtres"
          texte={`${stationsBrutes.length} station${stationsBrutes.length > 1 ? "s" : ""} masquée${stationsBrutes.length > 1 ? "s" : ""} par vos filtres.`}
          actions={[
            {
              libelle: "Retirer les filtres",
              onClick: () => majPrefs({ filtres: FILTRES_DEFAUT }),
            },
            {
              libelle: "Modifier",
              onClick: () => setModale("filtres"),
              secondaire: true,
            },
          ]}
        />
      )}
      {mode !== "bornes" && etatCourant === "ok" && triees.length === 0 && !filtresMasquent && (
        <MessageEtat
          icone={MapPin}
          titre="Aucune station trouvée"
          texte={
            mode === "autour"
              ? `Aucune station ne propose du ${info.nom} à moins de ${prefs.rayonKm} km.`
              : `Aucune station ${info.nom} à moins de ${couloir} km de l'itinéraire.`
          }
          actions={
            mode === "autour" && prefs.rayonKm < 20
              ? [
                  {
                    libelle: `Élargir à ${RAYONS[RAYONS.indexOf(prefs.rayonKm) + 1]} km`,
                    onClick: () =>
                      majPrefs({
                        rayonKm: RAYONS[RAYONS.indexOf(prefs.rayonKm) + 1],
                      }),
                  },
                ]
              : mode === "trajet" && couloir < 10
                ? [
                    {
                      libelle: "Élargir l'écart à 10 km",
                      onClick: () => setCouloir(10),
                    },
                  ]
                : []
          }
        />
      )}
      {mode === "trajet" && etatTrajet === "repos" && (
        <p className="px-6 py-4 text-center text-sm text-texte-2">
          Indiquez votre départ et votre arrivée : on vous montre les stations les moins chères sur la route, avec le
          temps de détour.
        </p>
      )}

      {mode !== "bornes" && etatCourant === "ok" && triees.length > 0 && (
        <ol
          className="space-y-2.5 px-4"
          aria-label={`Stations triées par ${TRIS.find((t) => t.v === prefs.tri)?.l.toLowerCase()}`}
        >
          {triees.map((s, i) => (
            <CarteStation
              key={s.id}
              station={s}
              carburant={carburant}
              niveau={niveau(prixDisponible(s, carburant))}
              moyenne={moyenneZone}
              volume={prefs.volume}
              rang={i}
              active={s.id === selection}
              favori={favoris.some((f) => f.id === s.id)}
              modeTrajet={mode === "trajet"}
              mention={mentionArret(plan, s.id)}
              onOuvrir={() => ouvrir(s.id)}
            />
          ))}
        </ol>
      )}
      {etatCourant === "ok" && donnees?.tronque && mode === "autour" && (
        <p className="px-6 pt-3 text-center text-xs text-texte-3">
          Les 300 stations les moins chères de la zone sont affichées.
        </p>
      )}
      <PiedDePage />
    </>
  );

  const borneOuverte =
    mode === "bornes" && selection ? (bornesAffichees.find((b) => b.id === selection) ?? null) : null;
  const fiche = borneOuverte ? (
    <FicheBorne borne={borneOuverte} onFermer={fermer} />
  ) : (
    mode !== "bornes" &&
    stationOuverte && (
      <FicheStation
        station={stationOuverte}
        carburant={carburant}
        niveau={niveau(prixDisponible(stationOuverte, carburant))}
        moyenne={moyenneZone}
        volume={prefs.volume}
        favori={favoriOuvert}
        onFavori={basculerFavori}
        onAlerte={(alerte) => setFavoris((l) => l.map((f) => (f.id === selection ? { ...f, alerte } : f)))}
        onFermer={fermer}
      />
    )
  );

  // --- Boutons de mode (en bas sur mobile, en haut de la colonne sur ordinateur) ---
  const boutonsMode = (
    <div role="tablist" aria-label="Mode de recherche" className="grid grid-cols-3 gap-2">
      {(
        [
          { m: "autour", l: "Autour", I: Navigation },
          { m: "trajet", l: "Trajet", I: Route },
          { m: "bornes", l: "Recharge", I: Zap },
        ] as const
      ).map(({ m, l, I }) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          onClick={() => changerMode(m)}
          className={`flex min-h-13 items-center justify-center gap-2 rounded-2xl text-[0.9375rem] font-semibold transition-colors ${
            mode === m
              ? "degrade-aurore text-white shadow-douce"
              : "border border-bordure bg-surface-forte/80 text-texte-2"
          }`}
        >
          <I aria-hidden className="size-5" /> {l}
        </button>
      ))}
    </div>
  );

  const boutonCarburant = (
    <button
      type="button"
      onClick={() => setModale("reglages")}
      className="verre flex min-h-11 items-center gap-2 rounded-full pr-3 pl-1.5 font-semibold shadow-douce"
      aria-label={`Carburant : ${info.nom}. Ouvrir les réglages`}
    >
      <Logo className="size-8" />
      {info.nom}
      <ChevronDown aria-hidden className="size-4 text-texte-3" />
    </button>
  );

  const boutonsOutils = (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => setModale("recherche")}
        aria-label="Chercher une ville ou une adresse"
        className="verre grid size-11 place-items-center rounded-full shadow-douce"
      >
        <Search aria-hidden className="size-5" />
      </button>
      <button
        type="button"
        onClick={() => {
          if (mode === "trajet") setMode("autour");
          localiser();
        }}
        aria-label="Me localiser"
        className="verre grid size-11 place-items-center rounded-full shadow-douce"
      >
        <LocateFixed aria-hidden className="size-5" />
      </button>
      <button
        type="button"
        onClick={() => setModale("reglages")}
        aria-label="Réglages"
        className="verre grid size-11 place-items-center rounded-full shadow-douce"
      >
        <Settings2 aria-hidden className="size-5" />
      </button>
    </div>
  );

  const carte = (
    <Carte
      points={points}
      position={mode !== "trajet" ? positionVue : null}
      trace={mode === "trajet" ? (trajet?.trace ?? null) : null}
      selection={selection}
      onSelection={ouvrir}
      theme={theme}
      marges={
        grandEcran
          ? { top: 80, bottom: 60, left: 60, right: 60 }
          : {
              top: 90,
              bottom: Math.round((typeof window !== "undefined" ? window.innerHeight : 800) * 0.5) + 20,
              left: 40,
              right: 40,
            }
      }
      cleCadrage={cleCadrage}
      onDeplacement={setCentreCarte}
    />
  );

  // « Chercher dans cette zone » : proposé quand la carte a été éloignée du point de recherche.
  const zoneEloignee =
    mode !== "trajet" &&
    centreCarte !== null &&
    (!positionVue || distanceKm(centreCarte, positionVue) > Math.max(1, prefs.rayonKm * 0.4));
  const boutonZone = (
    <AnimatePresence>
      {zoneEloignee && (
        <motion.button
          key="zone"
          type="button"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          onClick={() => {
            vibrer();
            sansRecadrage.current = true;
            setSelection(null);
            setPosition({ ...centreCarte!, libelle: "Zone de la carte" });
            setEtatPosition("ok");
            setCentreCarte(null);
          }}
          className="verre absolute left-1/2 z-20 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full px-4 whitespace-nowrap text-sm font-semibold shadow-douce"
          style={{
            top: grandEcran ? 20 : "calc(max(env(safe-area-inset-top), 0.75rem) + 3.5rem)",
          }}
        >
          <Search aria-hidden className="size-4" /> Chercher dans cette zone
        </motion.button>
      )}
    </AnimatePresence>
  );

  const modales = (
    <>
      <Modale ouverte={modale === "reglages"} titre="Réglages" onFermer={() => setModale(null)}>
        <Reglages prefs={prefs} onChange={majPrefs} />
      </Modale>
      <Modale ouverte={modale === "filtres"} titre="Filtres" onFermer={() => setModale(null)}>
        <ReglageFiltres
          filtres={filtres}
          onChange={(f) => majPrefs({ filtres: { ...filtres, ...f } })}
          resultat={`${stationsZone.length} station${stationsZone.length > 1 ? "s" : ""} sur ${stationsBrutes.length}`}
        />
      </Modale>
      <Modale ouverte={modale === "recherche"} titre="Chercher un lieu" onFermer={() => setModale(null)}>
        <RechercheLieu
          libelle="Ville, code postal ou adresse"
          autoFocus
          avecMaPosition
          onMaPosition={() => {
            setModale(null);
            if (mode === "trajet") setMode("autour");
            localiser();
          }}
          onChoix={(p) => {
            setModale(null);
            if (mode === "trajet") setMode("autour");
            setSelection(null);
            setPosition(p);
            setEtatPosition("ok");
            setCleCadrage((n) => n + 1);
          }}
        />
        <p className="mt-3 text-xs text-texte-3">
          Recherche fournie par la Géoplateforme de l&apos;IGN, via notre serveur : votre saisie n&apos;est pas associée
          à votre identité.
        </p>
      </Modale>
    </>
  );

  // ---------------------------------------------------------------- Ordinateur
  if (grandEcran) {
    return (
      <MotionConfig reducedMotion="user">
        <LayoutGroup>
          <div className="grid h-dvh grid-cols-[minmax(380px,440px)_1fr]">
            <aside className="lueur-aurore relative z-10 flex min-h-0 flex-col border-r border-bordure bg-fond">
              <div className="flex items-center justify-between gap-2 p-4">
                {boutonCarburant}
                {boutonsOutils}
              </div>
              <div className="px-4 pb-3">{boutonsMode}</div>
              <AnimatePresence mode="wait" initial={false}>
                {fiche ? (
                  <motion.div
                    key="fiche"
                    className="min-h-0 flex-1"
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                  >
                    {fiche}
                  </motion.div>
                ) : (
                  <motion.div
                    key="liste"
                    className="flex min-h-0 flex-1 flex-col"
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                  >
                    {enTete}
                    <div className="min-h-0 flex-1 overflow-y-auto pb-4">{contenu}</div>
                  </motion.div>
                )}
              </AnimatePresence>
            </aside>
            <main className="relative">
              {carte}
              {boutonZone}
            </main>
          </div>
          {modales}
        </LayoutGroup>
      </MotionConfig>
    );
  }

  // ---------------------------------------------------------------- Mobile
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div className="fixed inset-0 overflow-hidden">
          <div className="absolute inset-0" aria-hidden={panneau === "plein" ? true : undefined}>
            {carte}
          </div>

          {boutonZone}

          <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
            {boutonCarburant}
            {boutonsOutils}
          </header>

          <BottomSheet entete={enTete} position={panneau} onPosition={setPanneau} basDePage={84}>
            {contenu}
          </BottomSheet>

          <nav
            aria-label="Modes"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-bordure bg-fond/95 backdrop-blur-xl px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)]"
          >
            {boutonsMode}
          </nav>

          <AnimatePresence>
            {fiche && (
              <motion.div
                key="fiche"
                role="dialog"
                aria-modal="true"
                aria-label={
                  borneOuverte
                    ? `Fiche de la borne ${borneOuverte.enseigne}`
                    : `Fiche de la station ${stationOuverte?.enseigne ?? stationOuverte?.adresse ?? ""}`
                }
                className="fixed inset-0 z-40 bg-fond pt-[env(safe-area-inset-top)]"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 38 }}
              >
                <div className="lueur-aurore pointer-events-none absolute inset-0" aria-hidden />
                <div className="relative h-full">{fiche}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {modales}
      </LayoutGroup>
    </MotionConfig>
  );
}

// Réexport pratique pour la page « À propos »
export { euros, km };

/** Phrase d'aide du mode trajet selon les arrêts prévus. */
function messagePlan(plan: PlanArret, autonomieKm: number): string {
  const km = (v: number) => Math.round(v).toLocaleString("fr-FR");
  if (plan.suffisante) return `Autonomie suffisante (${autonomieKm} km) : faites le plein où c'est le moins cher.`;
  if (!plan.arrets.length)
    return `Aucune station avant le km ${km(plan.limiteKm)} : élargissez l'écart autour de l'itinéraire.`;
  const suite = plan.bloqueAuKm !== null ? ` Plus aucune station trouvée avant le km ${km(plan.bloqueAuKm)}.` : "";
  if (plan.arrets.length === 1)
    return `Faites le plein avant le km ${km(plan.limiteKm)} : arrêt conseillé signalé ci-dessous.${suite}`;
  const etapes = plan.arrets.map((a) => `km ${km(a.positionKm)}`).join(", ");
  return `${plan.arrets.length} pleins conseillés (${etapes}), signalés en tête de liste.${suite}`;
}

function mentionArret(plan: PlanArret | null, id: string): string | undefined {
  const i = plan?.arrets.findIndex((a) => a.id === id) ?? -1;
  if (!plan || i < 0) return undefined;
  return plan.arrets.length > 1 ? `Arrêt ${i + 1} sur ${plan.arrets.length}` : "Arrêt conseillé";
}
