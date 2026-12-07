# Pistes pour la version 2

## Réalisé depuis la V1 (décembre 2026)
Ouverture instantanée, « Chercher dans cette zone », filtres (ouvert maintenant, 24h/24, autoroute, prix récents), enseignes OpenStreetMap, tendance 30 jours, pays frontaliers (moyennes nationales), détour réel par la route et autonomie, alertes de prix sans compte, bornes de recharge, tests mobiles et audit Lighthouse automatiques.

## Encore possible
- **Pays frontaliers, station par station** : Espagne (Geoportal Gasolineras, sans clé), Italie (MIMIT, CSV quotidien), Allemagne (Tankerkönig, clé gratuite) ; aujourd'hui seules les moyennes nationales sont affichées.
- **Alertes sur iPhone en arrière-plan** : Safari ne propose pas la synchronisation périodique ; il faudrait du Web Push (abonnement anonyme + petit serveur d'envoi), ce qui demande de stocker un abonnement.
- **Disponibilité des bornes en temps réel** là où les opérateurs la publient.
- **Itinéraire robuste** : le serveur OSRM public est une démo ; prévoir une instance hébergée ou OpenRouteService (clé gratuite) pour un trafic important.
- **Arrêts multiples** sur un long trajet (aujourd'hui : un arrêt conseillé selon l'autonomie restante).
- **Historique de la station** dans la fiche (même mécanisme que la tendance).
- **Signalement d'un prix faux** directement depuis la fiche (lien prérempli vers prix-carburants.gouv.fr).
- **Traductions** (anglais, espagnol, allemand) pour les voyageurs.
