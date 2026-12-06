// Données de démonstration, pour développer sans accès réseau (CARBURANT_DEMO=1).
// Jamais utilisées en production : les stations sont fictives et générées à la volée.
import "server-only";
import { CODES_CARBURANTS } from "./carburants";
import type { EnregistrementBrut } from "./api";
import type { Position } from "./types";

export const modeDemo = () => process.env.CARBURANT_DEMO === "1" && process.env.NODE_ENV !== "production";

/** Générateur pseudo-aléatoire déterministe (mêmes stations pour un même lieu). */
function alea(graine: number) {
  let x = graine % 2147483647 || 1;
  return () => (x = (x * 48271) % 2147483647) / 2147483647;
}

const RUES = ["Avenue de la Gare", "Route Nationale", "Boulevard Victor Hugo", "Rue du Commerce", "Zone des Prés", "Avenue Jean Jaurès"];
const SERVICES = ["Station de gonflage", "Lavage automatique", "Boutique alimentaire", "Toilettes publiques", "Bornes électriques", "Automate CB 24/24"];

export function stationsDemo(centre: Position, rayonKm: number, nombre = 40): EnregistrementBrut[] {
  const r = alea(Math.round(centre.lat * 1000) * 7919 + Math.round(centre.lon * 1000));
  const maintenant = Date.now();
  return Array.from({ length: nombre }, (_, i) => {
    const angle = r() * Math.PI * 2;
    const dist = Math.sqrt(r()) * rayonKm;
    const lat = centre.lat + (dist / 111) * Math.cos(angle);
    const lon = centre.lon + (dist / (111 * Math.cos((centre.lat * Math.PI) / 180))) * Math.sin(angle);
    const base = 1.78 + r() * 0.25;
    const rec: EnregistrementBrut = {
      id: 99000000 + i + Math.round(r() * 1000) * 100,
      adresse: `${1 + Math.floor(r() * 120)} ${RUES[i % RUES.length].toUpperCase()}`,
      ville: "VILLE DÉMO",
      cp: "00000",
      pop: r() > 0.9 ? "A" : "R",
      geom: { lat, lon },
      horaires_automate_24_24: r() > 0.5 ? "Oui" : "Non",
      services_service: SERVICES.filter(() => r() > 0.5),
      horaires: JSON.stringify({
        jour: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((n, j) => ({
          "@nom": n,
          "@ferme": j === 6 && r() > 0.5 ? "1" : "",
          horaire: { "@ouverture": "07.00", "@fermeture": "21.00" },
        })),
      }),
    };
    const decalages: Record<string, number> = { gazole: 0, e10: -0.08, sp95: -0.03, sp98: 0.06, e85: -1.0, gplc: -0.85 };
    for (const c of CODES_CARBURANTS) {
      const present = c === "gazole" || c === "e10" || r() > 0.4;
      rec[`${c}_prix`] = present ? Math.round((base + decalages[c] + r() * 0.05) * 1000) / 1000 : null;
      // Quelques prix anciens pour montrer le grisé
      rec[`${c}_maj`] = present ? new Date(maintenant - r() * (r() > 0.85 ? 120 : 30) * 3_600_000).toISOString() : null;
      rec[`${c}_rupture_type`] = present && r() > 0.95 ? "temporaire" : null;
    }
    return rec;
  });
}

export function geocodageDemo(q: string) {
  const villes = [
    { libelle: "Lyon", detail: "69001 · 69, Rhône", lat: 45.764, lon: 4.8357 },
    { libelle: "Marseille", detail: "13001 · 13, Bouches-du-Rhône", lat: 43.2965, lon: 5.3698 },
    { libelle: "Paris", detail: "75001 · 75, Paris", lat: 48.8566, lon: 2.3522 },
    { libelle: "Valence", detail: "26000 · 26, Drôme", lat: 44.9334, lon: 4.8924 },
  ];
  const t = q.toLowerCase();
  return villes.filter((v) => v.libelle.toLowerCase().startsWith(t.slice(0, 3))).map((v) => ({ ...v, type: "municipality" }));
}
