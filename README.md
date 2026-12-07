# Carburant +

**La station la moins chère et la plus pratique, autour de vous ou sur votre trajet, en moins de 10 secondes.**

Carburant + est une application web libre de la communauté **Code Commun** : gratuite, sans publicité, sans compte, sans cookie et sans pistage.

## Fonctions

- Choix du carburant au premier lancement (Gazole, SP95, SP95-E10, SP98, E85, GPLc), mémorisé sur l'appareil.
- Stations les moins chères dans un rayon de 2, 5, 10 ou 20 km, sur une **carte** (pastilles de prix vert → ambre → rouge) et dans une **liste** synchronisée (panneau glissant sur mobile, colonne sur ordinateur).
- Tri par **prix**, **distance** ou **meilleur compromis** (prix du plein + coût en carburant du détour).
- **Mode trajet** : stations les moins chères à moins de 1, 2, 5 ou 10 km de l'itinéraire, avec le **détour réel par la route** (sens de circulation compris, pour les 40 moins chères) et, si vous indiquez votre autonomie restante, un **arrêt conseillé** avant la panne sèche. Si le calcul d'itinéraire ne répond pas, repli en ligne droite avec un couloir élargi.
- **Filtres** : ouvertes maintenant (d'après les horaires), automate 24h/24, avec ou sans autoroute, prix récents (moins de 48 h).
- **Chercher dans cette zone** : après avoir déplacé la carte, un bouton relance la recherche à cet endroit.
- **Enseignes** (TotalEnergies, Leclerc, Intermarché…) d'après OpenStreetMap.
- **Tendance 30 jours** du prix moyen (département ou France) avec un conseil (« les prix montent : c'est le moment de faire le plein »), et **prix dans les pays frontaliers** près des frontières (Belgique, Luxembourg, Allemagne, Espagne, Italie).
- **Bornes de recharge** (onglet Recharge) : puissance, prises, tarif, accès, filtres ≥ 50 / ≥ 150 kW et Combo CCS.
- **Alertes de prix** sur les favoris, sans compte : bannière à l'ouverture et notification en arrière-plan quand le navigateur l'autorise (appli installée sur Android).
- **Ouverture instantanée** : les derniers résultats s'affichent tout de suite, pendant la mise à jour.
- **Économie** : « En faisant le plein de 50 L ici, vous économisez 4,20 € par rapport à la moyenne autour de vous » (volume réglable).
- **Fiche station** : tous les prix avec leur fraîcheur (grisés au-delà de 48 h), ruptures, horaires, services, bouton « Y aller » (Apple Plans, `geo:` sur Android, Google Maps ailleurs), partage.
- **Favoris** (domicile, travail…) stockés uniquement sur l'appareil, prix visibles dès l'ouverture.
- **Sans position** : recherche par ville, code postal ou adresse.
- **Hors ligne** : derniers résultats consultables, avec leur date. Application installable (PWA).
- Thème sombre ou clair (suit le système par défaut), animations respectant `prefers-reduced-motion`.

## Sources de données

| Besoin | Service | Remarques |
| --- | --- | --- |
| Prix | [Prix des carburants en France – Flux instantané – v2](https://data.economie.gouv.fr/explore/dataset/prix-des-carburants-en-france-flux-instantane-v2/) (Licence Ouverte) | Mis à jour toutes les 10 min. 100 enregistrements par page, `offset + limit < 10 000`. Filtre `within_distance(geom, geom'POINT(lon lat)', 5km)`. |
| Géocodage | [Géoplateforme IGN](https://data.geopf.fr/geocodage/search) | Sans clé, 50 requêtes/s par IP. |
| Itinéraire | [OSRM public](https://router.project-osrm.org) | Serveur de démonstration : usage modéré. Pour un fort trafic, héberger OSRM ou passer à OpenRouteService (voir `lib/api.ts`). |
| Carte | [OpenFreeMap](https://openfreemap.org) + MapLibre GL | Styles `dark` et `positron`, © contributeurs OpenStreetMap. |
| Bornes de recharge | [IRVE consolidé](https://odre.opendatasoft.com/explore/dataset/bornes-irve/) (Licence Ouverte) | Une ligne par point de charge, regroupée par station (`group_by`). Filtre sur un cadre `consolidated_latitude/longitude` (le champ géographique est souvent vide). |
| Tendance 30 jours | [Flux quotidien](https://donnees.roulez-eco.fr/opendata/jour/) (Licence Ouverte) | Fichiers des 30 derniers jours ; moyennes par département calculées chaque nuit. |
| Pays frontaliers | [Weekly Oil Bulletin](https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en) de la Commission européenne (CC BY 4.0) | Moyennes nationales hebdomadaires (Euro-super 95, gazole, GPL). |
| Enseignes | [Stations service](https://www.data.gouv.fr/datasets/stations-service-1) d'OpenStreetMap France / Osmose (ODbL) | Correspondance par la référence officielle `ref:FR:prix-carburants`. |

### Tâche quotidienne, sans base de données

Le workflow GitHub Actions **Données quotidiennes** (`.github/workflows/donnees.yml`, chaque jour à 6 h 17 heure de Paris environ) lance `scripts/donnees_quotidiennes.py`, qui met à jour trois petits fichiers JSON dans `donnees/` (tendance, pays frontaliers, enseignes) et les enregistre dans le dépôt. Ce commit déclenche un nouveau déploiement Vercel. Si une source ne répond pas, le fichier précédent est conservé.

### Tests automatiques après chaque mise en ligne

Le workflow **Tests mobile après mise en ligne** se déclenche quand Vercel signale un déploiement réussi de `main` : tests unitaires, 8 parcours Playwright sur Android (Pixel 7) et iPhone (WebKit) contre le site en ligne, puis audit Lighthouse mobile (échec si accessibilité, bonnes pratiques ou SEO < 95). Les rapports sont joints au workflow. En local : `URL_A_TESTER=http://localhost:3000 npx playwright test`.

Champs utilisés (vérifiés sur l'API le 6/12/2026) : `id`, `adresse`, `ville`, `cp`, `pop`, `geom`, `horaires` (JSON sous forme de texte), `horaires_automate_24_24`, `services_service`, et pour chaque carburant `<c>_prix`, `<c>_maj`, `<c>_rupture_type` avec `<c>` ∈ `gazole`, `sp95`, `e10`, `sp98`, `e85`, `gplc`. Le jeu de données ne contient pas le nom de l'enseigne.

**Vie privée** : le navigateur n'appelle que notre serveur (et les tuiles de carte). Les routes `/api/*` interrogent les services publics, arrondissent la position (~1 km pour les prix, ~100 m pour les itinéraires) et mettent les réponses en cache 10 minutes (`"use cache"` + en-têtes `s-maxage=600`).

## Lancer le projet en local

Prérequis : Node.js 20.9 ou plus récent.

```bash
npm install          # copie aussi le worker MapLibre dans public/maplibre/
npm run dev          # http://localhost:3000
```

Sans accès réseau (ou pour travailler sur l'interface), lancez avec des **stations fictives** :

```bash
CARBURANT_DEMO=1 npm run dev
```

Ce mode n'est jamais actif en production.

Autres commandes :

```bash
npm test             # tests unitaires (économie, tri, fraîcheur, lecture des données)
npm run lint
npm run build && npm start
npm run icones       # régénère les icônes PNG à partir de public/icone.svg
```

## Déployer sur Vercel

1. Poussez le dépôt sur GitHub.
2. Sur [vercel.com/new](https://vercel.com/new), importez le dépôt : le préréglage Next.js est détecté automatiquement, aucune variable d'environnement n'est nécessaire.
3. Déployez. Les routes `/api/*` sont mises en cache 10 minutes sur le CDN de Vercel.

## Structure

```
app/
  page.tsx               accueil (autour de moi)
  trajet/page.tsx        mode trajet
  a-propos/page.tsx      mission, sources, vie privée
  api/stations/route.ts  stations autour d'un point ou par identifiants
  api/trajet/route.ts    itinéraire + stations dans le couloir
  api/geocodage/route.ts recherche de lieux
  manifest.ts            manifeste PWA
components/              interface (Application, Carte, BottomSheet, FicheStation…)
lib/
  api.ts                 accès serveur aux services publics, normalisation, cache
  geo.ts                 distances, couloir, détour
  tri.ts, economie.ts, fraicheur.ts, couleurs.ts
  stockage.ts            préférences, favoris, résultats hors ligne (localStorage)
public/sw.js             service worker (hors ligne)
tests/                   tests Vitest
```

## Licence

Code sous licence MIT. Données : Ministère de l'Économie (Licence Ouverte Etalab), IGN, © contributeurs OpenStreetMap.
