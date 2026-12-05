## Why

La V1 a remplacé le classeur Excel Triskell par une application locale reproduisant fidèlement les 4 synthèses tabulaires existantes. Pour passer d'une lecture brute de tableaux à un véritable outil d'aide à la décision, la V2 ajoute une couche analytique interactive (indicateurs clés, graphiques `chart.js`, détection d'anomalies et calendrier de saisie) répondant à la fois aux besoins des **managers** (pilotage portefeuille, mix Build/Run, suivi ESN, conformité) et des **développeurs** (suivi individuel de ses temps, complétude des saisies, bilan de contributions).

## What Changes

- **Nouvelle vue par défaut : `Dashboard Pilotage` (Manager)** :
  - Filtres analytiques (Période : année complète ou mois, Site `Annecy`/`Mer`, Type `Interne`/`Externe`, Statuts `Consolidés uniquement` vs `Tous`).
  - 4 cartes KPI : Total jours productifs, Ratio Build vs Run/Récurrent, Part Externe & ETP ESN (base 206j), Alertes conformité (`Booked`/`Changed` et journées `< 1j`).
  - 4 graphiques interactifs `chart.js` : évolution mensuelle empilée par type d'activité (`Lot`, `Evolution`, `Maintenance`, `Activité Récurrente`, `Activité Non Productive`), mix d'activité global (Doughnut), Top 10 consommateurs avec bascule **Activité racine / Chantier**, et répartition mensuelle **Interne vs Externe**.
  - **Radar Conformité & Anomalies** : tableau récapitulatif des ressources présentant des temps non consolidés (`Booked`/`Changed`) ou des journées incomplètes (`< 1j`).
- **Nouvelle vue : `Mon Espace` (Développeur)** :
  - Sélecteur de ressource (avec mémorisation opportuniste dans `localStorage`, dégradation gracieuse en cas de purge GPO) et filtre de période.
  - 4 cartes KPI personnelles : Total jours saisis, % Build (`Lot` + `Evolution`), Indicateur de dispersion (nombre de projets/tâches distincts touchés), Jours à régulariser (`Booked`/`Changed` ou `< 1j`).
  - **Calendrier / Heatmap mensuel** en CSS Grid natif colorant chaque jour ouvré (`1j consolidé`, `< 1j incomplet`, `non soumis`, `absence/férié`) avec panneau ou infobulle de détail des tâches du jour sélectionné.
  - Graphique `chart.js` d'évolution mensuelle du mix individuel et classement **Mes Top contributions / tâches** (barres horizontales + liste triée).
- **Mise à jour de la navigation** : ajout des deux onglets analytiques en tête de la barre de navigation et redirection de la route par défaut vers `/dashboard`.

## Capabilities

### New Capabilities

- `analytics-dashboard`: Tableau de bord de pilotage Manager (vue par défaut après import) combinant filtres analytiques, cartes KPI, 4 graphiques `chart.js` et radar de conformité/anomalies.
- `developer-workspace`: Espace individuel Développeur (`Mon Espace`) avec sélecteur de ressource mémorisé localement, KPIs personnels, calendrier/heatmap mensuel en CSS Grid natif, graphique d'évolution du mix et top contributions.

### Modified Capabilities

*(Aucune — les 4 vues tabulaires V1 et le flux d'import restent inchangés dans leurs exigences.)*

## Impact

- **Dépendances (`package.json`)** : ajout de `chart.js` (v4, licence MIT, imports tree-shakeables).
- **Code applicatif (`src/app/`)** :
  - Nouveaux modèles analytiques dans `src/app/core/models/`.
  - Deux nouveaux agrégateurs purs testés sous Vitest dans `src/app/core/aggregators/` (`analytics-dashboard.aggregator.ts` et `developer-workspace.aggregator.ts`).
  - Un composant canvas réutilisable `src/app/shared/chart-canvas/` encapsulant le cycle de vie `chart.js` avec les Signals Angular.
  - Deux nouvelles vues standalone dans `src/app/features/dashboard/` et `src/app/features/developer-space/` (structure séparée `.ts`, `.html`, `.css`, CSS standard natif sans TailwindCSS).
  - Mise à jour de `src/app/app.routes.ts` et `src/app/app.html` pour exposer les deux nouveaux onglets et définir `/dashboard` comme route par défaut.
- **Hors périmètre V2** : pas d'export CSV/Excel, pas de comparateur multi-fichiers, pas de backend.
