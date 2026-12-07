// Types partagés entre le serveur (routes API) et l'interface.

/** Codes internes des carburants, alignés sur les préfixes des champs du jeu de données. */
export type CodeCarburant = "gazole" | "sp95" | "e10" | "sp98" | "e85" | "gplc";

/** Prix d'un carburant dans une station. */
export interface PrixCarburant {
  /** Prix en euros par litre, ou null si le carburant n'est pas proposé. */
  prix: number | null;
  /** Date ISO de la dernière mise à jour du prix. */
  maj: string | null;
  /** Rupture signalée : "temporaire", "definitive" ou null. */
  rupture: "temporaire" | "definitive" | null;
}

/** Plage horaire d'une journée (format « HH.MM » d'origine converti en « HH:MM »). */
export interface HoraireJour {
  jour: string; // « Lundi », « Mardi »…
  ferme: boolean;
  plages: { ouverture: string; fermeture: string }[];
}

/** Station normalisée, telle que renvoyée par nos routes API. */
export interface Station {
  id: string;
  adresse: string;
  ville: string;
  cp: string;
  lat: number;
  lon: number;
  /** « R » = route, « A » = autoroute. */
  type: "route" | "autoroute";
  automate24: boolean;
  services: string[];
  horaires: HoraireJour[];
  carburants: Record<CodeCarburant, PrixCarburant>;
  /** Enseigne retrouvée dans OpenStreetMap (absente du jeu de données officiel). */
  enseigne?: string | null;
}

/** Station enrichie côté interface (distance, détour, score). */
export interface StationAffichee extends Station {
  /** Distance à vol d'oiseau depuis le point de recherche (km). */
  distanceKm: number;
  /** Détour estimé en minutes (aller-retour depuis la position ou depuis l'itinéraire). */
  detourMin: number;
  /** Détour estimé en kilomètres. */
  detourKm: number;
}

export type ModeTri = "prix" | "distance" | "compromis";

export interface Position {
  lat: number;
  lon: number;
  /** Libellé lisible (« Autour de vous », « Lyon 69001 »…). */
  libelle?: string;
}

/** Réponse de la route /api/stations. */
export interface ReponseStations {
  stations: Station[];
  /** Date ISO à laquelle le serveur a récupéré les données. */
  recupereLe: string;
  /** Vrai si le nombre de stations a été plafonné. */
  tronque: boolean;
}

/** Réponse de la route /api/trajet. */
export interface ReponseTrajet {
  /** Tracé simplifié [lon, lat][]. */
  trace: [number, number][];
  distanceKm: number;
  dureeMin: number;
  /** "osrm" si l'itinéraire routier a été calculé, "ligne-droite" sinon (repli). */
  source: "osrm" | "ligne-droite";
  stations: StationTrajet[];
  recupereLe: string;
}

/** Station le long d'un itinéraire. */
export interface StationTrajet extends Station {
  /** Distance à vol d'oiseau jusqu'au tracé (km). */
  distanceTraceKm: number;
  /** Position le long du trajet depuis le départ (km). */
  positionKm: number;
  /** Détour réel par la route (minutes / km), calculé pour les stations les moins chères. */
  detourMin?: number;
  detourKm?: number;
  /** Vrai si le détour vient du calcul routier (sinon estimation). */
  detourReel?: boolean;
}

/** Station de recharge électrique (jeu de données IRVE consolidé). */
export interface Borne {
  id: string;
  nom: string;
  adresse: string;
  /** Enseigne ou opérateur affiché. */
  enseigne: string;
  operateur: string;
  lat: number;
  lon: number;
  /** Puissance maximale des points de charge (kW). */
  puissanceKw: number;
  /** Nombre de points de charge. */
  pointsDeCharge: number;
  prises: { ccs: boolean; type2: boolean; chademo: boolean; domestique: boolean };
  gratuit: boolean;
  acces: string;
  horaires: string;
  tarif: string;
  maj: string | null;
}

export interface BorneAffichee extends Borne {
  distanceKm: number;
}

export interface ReponseBornes {
  bornes: Borne[];
  recupereLe: string;
  tronque: boolean;
}
