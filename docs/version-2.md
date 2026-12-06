# Pistes pour la version 2

## Demandées
- **Alertes de prix** : prévenir quand un favori passe sous un seuil. Sans compte : notifications Web Push avec un abonnement anonyme (clé d'abonnement seule), ou vérification au lancement de l'appli en premier palier.
- **Bornes de recharge électrique** : jeu de données national IRVE (data.gouv.fr, consolidation Etalab) : puissance, type de prise, tarif quand il est publié ; disponibilité en temps réel là où les opérateurs la diffusent.
- **Comparaison avec les pays frontaliers** : Belgique, Luxembourg, Allemagne (Tankerkönig, clé gratuite), Espagne (Geoportal Gasolineras), Italie (MIMIT) ; utile près des frontières et en mode trajet.

## Découvertes pendant la V1
- **Tendance sur 30 jours** : l'API Opendatasoft ne garde que la veille. Il faudrait une tâche quotidienne (Vercel Cron) qui lit le flux `donnees.roulez-eco.fr/opendata/jour/AAAAMMJJ` et stocke une moyenne par département (petit fichier JSON, pas de base de données nominative).
- **Nom des enseignes** : absent du jeu de données ; rapprochement possible avec OpenStreetMap (`amenity=fuel` + `brand`, licence ODbL).
- **Itinéraire robuste** : le serveur OSRM public est une démo ; prévoir une instance OSRM hébergée ou OpenRouteService (clé gratuite) pour un trafic important, et un vrai détour calculé par la route plutôt qu'estimé.
- **Historique de la station** dans la fiche (même mécanisme que la tendance).
- **Signalement d'un prix faux** directement depuis la fiche (lien prérempli vers prix-carburants.gouv.fr).
- **Mesure Lighthouse automatisée** en intégration continue et tests de bout en bout (Playwright) sur mobile.
- **Traductions** (anglais, espagnol, allemand) pour les voyageurs.
