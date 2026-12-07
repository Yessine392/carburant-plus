"use client";
// Carte plein écran (MapLibre GL + tuiles libres OpenFreeMap).
// Chargée en différé : elle n'est jamais nécessaire pour utiliser l'appli (la liste suffit).
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { Position } from "@/lib/types";

maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

const STYLES = {
  sombre: "https://tiles.openfreemap.org/styles/dark",
  clair: "https://tiles.openfreemap.org/styles/positron",
};
const FRANCE: [number, number] = [2.4, 46.6];
/** Nombre maximal de pastilles avec prix affichées en même temps. */
const PASTILLES_MAX = 40;

/** Point affiché sur la carte (station-service ou borne de recharge). */
export interface PointCarte {
  id: string;
  lat: number;
  lon: number;
  /** Texte de la pastille (« 1,789 », « 150 kW », « — »). */
  texte: string;
  /** Suffixe de classe CSS : pastille-bon, pastille-cher, pastille-recharge… */
  niveau: string;
  /** Ordre d'importance : 0 = le plus intéressant (dessiné au-dessus, gardé en priorité). */
  ordre: number;
  /** Vrai si le point n'a pas de valeur (toujours affiché en simple point). */
  vide?: boolean;
}

export interface ProprietesCarte {
  points: PointCarte[];
  position: Position | null;
  trace: [number, number][] | null;
  selection: string | null;
  onSelection: (id: string) => void;
  theme: "sombre" | "clair";
  /** Marges (px) à laisser libres lors du recadrage (panneau, barres). */
  marges: { top: number; bottom: number; left: number; right: number };
  /** Change de valeur quand il faut recadrer la carte sur les résultats. */
  cleCadrage: number;
  /** Appelé quand l'utilisateur déplace la carte à la main (nouveau centre). */
  onDeplacement?: (centre: Position) => void;
}

export default function Carte(props: ProprietesCarte) {
  const { points, position, trace, selection, theme, cleCadrage } = props;
  const conteneur = useRef<HTMLDivElement>(null);
  const carte = useRef<maplibregl.Map | null>(null);
  const marqueurs = useRef(new Map<string, { m: maplibregl.Marker; el: HTMLButtonElement; rang: number }>());
  const marqueurPosition = useRef<maplibregl.Marker | null>(null);
  // Dernières propriétés, lues par les gestionnaires d'événements de la carte.
  const [indisponible, setIndisponible] = useState(false);
  const dernier = useRef(props);
  useEffect(() => {
    dernier.current = props;
  });

  // Création de la carte (une seule fois)
  useEffect(() => {
    if (!conteneur.current) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const init = dernier.current;
    const m = new maplibregl.Map({
      container: conteneur.current,
      style: STYLES[init.theme],
      center: init.position ? [init.position.lon, init.position.lat] : FRANCE,
      zoom: init.position ? 12 : 5,
      attributionControl: { compact: true },
      fadeDuration: reduit ? 0 : 300,
      pitchWithRotate: false,
      dragRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    // Après chaque déplacement ou zoom, on recalcule quelles pastilles afficher en entier.
    m.on("moveend", (e) => {
      desencombrer(m, marqueurs.current, dernier.current.selection);
      // Déplacement fait par l'utilisateur (et non par un recadrage automatique).
      if ((e as { originalEvent?: Event }).originalEvent) {
        const c = m.getCenter();
        dernier.current.onDeplacement?.({ lat: c.lat, lon: c.lng });
      }
    });
    // Fond de carte injoignable (hors ligne…) : on le signale, la liste reste utilisable.
    m.on("error", (e) => {
      if (/style|tiles|Failed to fetch/i.test(String(e.error?.message))) setIndisponible(true);
    });
    m.on("style.load", () => setIndisponible(false));
    // Après chaque changement de style (thème), on redessine l'itinéraire.
    m.on("style.load", () => dessinerTrace(m, dernier.current.trace));
    carte.current = m;
    const liste = marqueurs.current;
    return () => {
      liste.clear();
      m.remove();
      carte.current = null;
    };
  }, []);

  // Changement de thème. On ne recharge le style que s'il change vraiment, et sans « diff » :
  // un rechargement par différence supprimerait la couche de l'itinéraire, qui n'est pas
  // dans le style d'origine. L'événement « style.load » la redessine ensuite.
  const themeCourant = useRef(theme);
  useEffect(() => {
    if (!carte.current || themeCourant.current === theme) return;
    themeCourant.current = theme;
    carte.current.setStyle(STYLES[theme], { diff: false });
  }, [theme]);

  // Marqueurs de prix (mise à jour par différence)
  useEffect(() => {
    const m = carte.current;
    if (!m) return;
    const presents = new Set<string>();
    // Les plus intéressants au-dessus : on les ajoute en dernier.
    const tries = [...points].sort((a, b) => b.ordre - a.ordre);
    // Rang : 0 = le plus intéressant.
    const rangs = new Map([...tries].reverse().map((s, i) => [s.id, i] as const));
    for (const s of tries) {
      presents.add(s.id);
      const texte = s.texte;
      const classe = `pastille pastille-${s.niveau}${s.vide ? " pastille-vide" : ""}${s.id === selection ? " pastille-active" : ""}`;
      const rang = rangs.get(s.id) ?? 0;
      const existant = marqueurs.current.get(s.id);
      if (existant) {
        existant.el.textContent = texte;
        existant.el.className = classe;
        existant.rang = rang;
        existant.m.getElement().style.zIndex = s.id === selection ? "10" : "";
        continue;
      }
      // MapLibre positionne l'élément du marqueur avec « transform » et « position: absolute » :
      // la pastille stylée est donc un enfant, pour ne jamais écraser ce positionnement.
      const conteneur = document.createElement("div");
      const el = document.createElement("button");
      el.type = "button";
      el.className = classe;
      el.textContent = texte;
      // La liste est la version accessible : on évite le doublon pour les lecteurs d'écran.
      el.tabIndex = -1;
      conteneur.setAttribute("aria-hidden", "true");
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        dernier.current.onSelection(s.id);
      });
      conteneur.appendChild(el);
      const mk = new maplibregl.Marker({ element: conteneur, anchor: "bottom", offset: [0, -6] }).setLngLat([s.lon, s.lat]).addTo(m);
      marqueurs.current.set(s.id, { m: mk, el, rang });
    }
    for (const [id, { m: mk }] of marqueurs.current) {
      if (!presents.has(id)) {
        mk.remove();
        marqueurs.current.delete(id);
      }
    }
    desencombrer(m, marqueurs.current, selection);
  }, [points, selection]);

  // Position de l'utilisateur
  useEffect(() => {
    const m = carte.current;
    if (!m) return;
    marqueurPosition.current?.remove();
    marqueurPosition.current = null;
    if (position) {
      const el = document.createElement("div");
      el.className = "point-position";
      el.setAttribute("aria-hidden", "true");
      marqueurPosition.current = new maplibregl.Marker({ element: el }).setLngLat([position.lon, position.lat]).addTo(m);
    }
  }, [position]);

  // Tracé de l'itinéraire
  useEffect(() => {
    const m = carte.current;
    if (!m) return;
    // Si le style est encore en cours de chargement, on attend qu'il soit prêt.
    if (m.isStyleLoaded()) dessinerTrace(m, trace);
    else m.once("idle", () => dessinerTrace(m, dernier.current.trace));
  }, [trace]);

  // Recadrage sur les résultats, déclenché uniquement par la clé (le reste est lu via la référence).
  useEffect(() => {
    const m = carte.current;
    if (!m) return;
    const { points: liste, position: pos, trace: tr, marges } = dernier.current;
    const points: [number, number][] = tr?.length
      ? [...tr]
      : liste.slice(0, 40).map((s) => [s.lon, s.lat] as [number, number]);
    if (pos && !tr) points.push([pos.lon, pos.lat]);
    if (points.length === 0) return;
    const cadre = points.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(points[0], points[0]));
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Si l'écran est trop petit pour les marges demandées, on recadre sans marges.
    const { clientHeight: h, clientWidth: w } = m.getContainer();
    const tient = h - marges.top - marges.bottom > 80 && w - marges.left - marges.right > 80;
    m.fitBounds(cadre, { padding: tient ? marges : 20, maxZoom: 14.5, duration: reduit ? 0 : 900 });
  }, [cleCadrage]);

  // Centrage sur la station sélectionnée
  useEffect(() => {
    const m = carte.current;
    const s = dernier.current.points.find((x) => x.id === selection);
    if (!m || !s) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    m.easeTo({ center: [s.lon, s.lat], padding: dernier.current.marges, duration: reduit ? 0 : 600 });
  }, [selection]);

  return (
    <>
      {/* La feuille de style de MapLibre impose « position: relative » au conteneur de la carte :
          on le place donc dans un cadre absolu et on lui donne toute la hauteur de ce cadre. */}
      <div className="absolute inset-0" role="region" aria-label="Carte des stations. La liste contient les mêmes informations.">
        <div ref={conteneur} className="h-full w-full" />
      </div>
      {indisponible && (
        <p className="verre pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 rounded-full whitespace-nowrap px-4 py-2 text-sm text-texte-2 shadow-douce">
          Fond de carte indisponible pour le moment
        </p>
      )}
    </>
  );
}

/**
 * Évite que les pastilles se chevauchent : des moins chères aux plus chères, une station
 * garde sa pastille de prix seulement si elle ne recouvre pas une pastille déjà placée ;
 * sinon elle devient un simple point coloré (prix visible au survol).
 */
function desencombrer(
  m: maplibregl.Map,
  marqueurs: Map<string, { m: maplibregl.Marker; el: HTMLButtonElement; rang: number }>,
  selection: string | null,
) {
  const LARGEUR = 70;
  const HAUTEUR = 32;
  const places: { x: number; y: number }[] = [];
  const ordre = [...marqueurs.entries()].sort(([a, x], [b, y]) =>
    a === selection ? -1 : b === selection ? 1 : x.rang - y.rang,
  );
  for (const [id, { m: mk, el }] of ordre) {
    const p = m.project(mk.getLngLat());
    // Une station sans prix (rupture) reste toujours un simple point.
    const sansPrix = el.classList.contains("pastille-vide");
    const libre =
      id === selection ||
      (!sansPrix &&
        places.length < PASTILLES_MAX &&
        places.every((q) => Math.abs(q.x - p.x) > LARGEUR || Math.abs(q.y - p.y) > HAUTEUR));
    if (libre) places.push(p);
    el.classList.toggle("pastille-point", !libre);
    // Les pastilles complètes passent au-dessus des points (zIndex sur le conteneur du marqueur).
    mk.getElement().style.zIndex = id === selection ? "10" : libre ? "2" : "1";
  }
}

/** Ajoute (ou met à jour) la ligne de l'itinéraire. */
function dessinerTrace(m: maplibregl.Map, trace: [number, number][] | null) {
  const donnees: GeoJSON.Feature = {
    type: "Feature",
    properties: {},
    geometry: { type: "LineString", coordinates: trace ?? [] },
  };
  const source = m.getSource("trajet") as GeoJSONSource | undefined;
  if (source) {
    source.setData(donnees);
    return;
  }
  m.addSource("trajet", { type: "geojson", data: donnees });
  m.addLayer({
    id: "trajet-halo",
    type: "line",
    source: "trajet",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#0f766e", "line-width": 14, "line-opacity": 0.3 },
  });
  m.addLayer({
    id: "trajet",
    type: "line",
    source: "trajet",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#0d9488", "line-width": 6 },
  });
}
