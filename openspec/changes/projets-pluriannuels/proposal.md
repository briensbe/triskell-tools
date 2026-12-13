## Why

L'application permet désormais de cumuler et fusionner des exports Triskell sur plusieurs années (2023 à 2026), mais toutes les vues d'analyse existantes restent isolées sur l'année active sélectionnée dans le bandeau. Il manque une vue transversale dédiée aux projets et enveloppes pluri-annuels permettant de suivre leur consommation année par année, de comparer leurs trajectoires et de consulter leur charge totale cumulée.

## What Changes

- Ajout d'une nouvelle vue dédiée **« Projets pluri-annuels »** accessible via un nouvel onglet de navigation (`/projets-pluriannuels`), alimentée par l'ensemble des années chargées dans le store (`unitEntriesAllYears`) tout en respectant le filtre global d'unité.
- Regroupement multi-annuel des projets et enveloppes par **`codeActiviteRacine`** afin de préserver la continuité historique malgré les renommages de libellés d'une année sur l'autre (affichage du libellé le plus récent, conservation des anciens libellés dans la recherche et le détail).
- Filtrage riche orienté pilotage : recherche texte (code, libellé actuel, anciens libellés, chantier), filtre par nature d'activité (par défaut **Projets `Lot` + Enveloppes `Evolution`**, avec activation optionnelle de `Maintenance`, `Activité Récurrente` et `Activité Non Productive`), filtre de portée (`Pluri-annuels >= 2 ans` par défaut ou `Tous`), état du cycle de vie (`Tous`, `Actifs dernière année`, `Terminés`), site, type de ressource et statut de feuille de temps.
- Tableau comparatif multi-annuel avec colonnes dynamiques par année, mise en évidence visuelle des pics de charge, bascule d'affichage `JH` / `% du projet`, indicateur d'évolution entre les deux dernières années actives, total cumulé par projet, tri multi-colonnes et ligne de totaux filtrés.
- Graphique comparatif multi-projets permettant de superposer un ou plusieurs projets sélectionnés dans la liste (jusqu'à 8 projets, avec affichage automatique du Top 5 lorsqu'aucune case n'est cochée) selon trois modes visuels : barres groupées, courbes ou barres empilées.
- Dépliage inline d'une ligne projet affichant l'historique des libellés, la ventilation annuelle par parent direct (lots) / chantier et le classement des principaux contributeurs (interne / externe, jours par année, total et part du projet).
- Extension du composant `ChartCanvasComponent` pour supporter le tracé en courbes (`LineController`, `LineElement`, `PointElement`) en complément des barres et anneaux existants.

## Capabilities

### New Capabilities
- `multi-year-projects`: Vue dédiée d'analyse et de comparaison pluri-annuelle des projets et enveloppes (regroupement par code activité racine, filtres avancés, tableau comparatif par année et total, graphique comparatif multi-projets et dépliage détaillé par lots et contributeurs).

### Modified Capabilities
<!-- Aucune exigence de capacité existante n'est modifiée. -->

## Impact

- **Nouveau modèle** : `src/app/core/models/multi-year-projects.models.ts` (exporté via `src/app/core/models/index.ts`).
- **Nouvel agrégateur pur** : `src/app/core/aggregators/multi-year-projects.aggregator.ts` (+ tests unitaires `.spec.ts`, exporté via `src/app/core/aggregators/index.ts`).
- **Nouveau composant standalone** : `src/app/features/multi-year-projects/multi-year-projects.component.{ts,html,css,spec.ts}`.
- **Composant partagé** : `src/app/shared/chart-canvas/chart-canvas.component.ts` (enregistrement de `LineController`, `LineElement`, `PointElement` de Chart.js).
- **Routage et navigation** : `src/app/app.routes.ts` et `src/app/app.html` (route `/projets-pluriannuels` et onglet « Projets pluri-annuels »).
- **Dépendances** : aucune nouvelle dépendance externe (réutilisation de Chart.js 4, Angular 22 signals et `TimesheetStore.unitEntriesAllYears`).
