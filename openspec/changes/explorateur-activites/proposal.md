## Why

Sur `Dashboard Pilotage`, le graphique **« Top 10 consommateurs (hors absences) »** identifie rapidement les principales activités racines ou chantiers, mais reste une vue figée sans possibilité d'explorer ce qui compose réellement une activité ni de comparer les activités entre elles selon les autres dimensions du jeu de données (`Type d'activité`, `Interne / Externe`, `Site`, `Unité`, `Mois`, `Ressource`). Les responsables de pilotage ont besoin de pouvoir cliquer sur une activité consommatrice pour la décomposer niveau par niveau et croiser librement les dimensions dans une vue analytique dédiée.

## What Changes

- **Pont de drill-down depuis le Dashboard Pilotage** :
  - Clic direct sur une barre du graphique « Top 10 consommateurs (hors absences) » (curseur interactif et infobulle enrichie) pour basculer vers la vue dédiée pré-filtrée sur l'`Activité racine` ou le `Chantier` cliqué.
  - Action `Explorer ↗` accessible dans le tableau de données associé sous le graphe (navigation clavier et libellés longs) et bouton `Explorer tout ↗` dans l'en-tête de la carte pour ouvrir la vue globale au-delà du Top 10.
  - Transmission du contexte de filtrage actif (`mois`, `site`, `type`, `statut`, `excludeNonProductive`, `dim`, `val`) par paramètres d'URL (`queryParams`) afin de conserver exactement le périmètre en cours de lecture.
- **Nouvelle vue dédiée « Explorateur d'activités » (`/explorateur-activites`)** :
  - Accessible depuis la barre de navigation principale (juste après `Dashboard Pilotage`) et soumise au périmètre global « Année » et « Unité » du `TimesheetStore` (`scopedEntries()`).
  - Barre de filtres commune alignée sur le Dashboard (`Période`, `Site`, `Type de ressource`, `Statuts`, case `Exclure « Non productif »`) et synchronisée avec les `queryParams`.
  - **Mode 1 — Décomposition (Drill-down hiérarchique)** :
    - Navigation progressive dans la hiérarchie Triskell (`Chantier` ou `Activité racine` → `Parent direct` → `Contribution` → `Tâche` → `Ressource`) pilotée par un **fil d'Ariane cliquable** (*breadcrumb*).
    - Graphique en barres horizontales empilées des enfants du niveau courant, colorables au choix par **Type d'activité** (Lot, Évolution, Maintenance, Récurrent) ou **Interne vs Externe**, avec clic sur une barre pour descendre d'un niveau.
    - Bandeau de 4 cartes KPI du nœud courant (volume en jours avec part du parent et part du périmètre global, part Build, part Externe / ETP, nombre de ressources contributrices) + graphique d'évolution mensuelle du nœud sélectionné.
    - Tableau détaillé triable des enfants du niveau courant, avec liens directs vers `Mon Espace` (au niveau ressource) et `Synthèse Feuille de Temps`.
  - **Mode 2 — Comparaison croisée multi-dimensions** :
    - Sélecteur libre de deux dimensions distinctes : **Axe principal (lignes / barres)** parmi `Activité racine`, `Chantier`, `Parent direct`, `Site`, `Unité`, `Ressource` et **Axe de comparaison (colonnes / segments)** parmi `Type d'activité`, `Interne / Externe`, `Site`, `Unité`, `Mois`, `Chantier`.
    - Filtre optionnel de sous-sélection (cocher 2 à N éléments de l'axe principal, ou limiter au Top 10 / Top 20 / Tous) pour comparer précisément un groupe d'activités ou de dimensions.
    - **Double visualisation synchronisée** :
      1. Graphique `Chart.js` en barres horizontales empilées avec bascule **`Jours` ↔ `100 %`** pour comparer immédiatement les profils relatifs entre lignes.
      2. **Matrice Heatmap** en CSS Grid natif avec intensité de couleur proportionnelle aux jours, totaux par ligne et par colonne, tri et clic sur une ligne/cellule pour inspecter ou basculer en mode Décomposition sur cet élément.

## Capabilities

### New Capabilities
- `activity-explorer`: Vue analytique dédiée `/explorateur-activites` offrant le drill-down hiérarchique avec fil d'Ariane et la comparaison croisée multi-dimensions (barres empilées `Jours`/`100 %` et matrice Heatmap), ainsi que le pont de navigation contextuel depuis le Top 10 consommateurs du Dashboard Pilotage.

### Modified Capabilities
<!-- Aucune spec archivée dans openspec/specs/ n'est modifiée : le Dashboard Pilotage fait l'objet du changement non archivé triskell-analytics-v2 ; le pont de drill-down depuis le Top 10 est spécifié dans la nouvelle capacité activity-explorer. -->

## Impact

- **Modèles & agrégateurs purs** (`src/app/core/models/`, `src/app/core/aggregators/`) : nouveaux types analytiques et agrégateur pur testable pour l'arbre de drill-down (KPIs de nœud, enfants ventilés, série mensuelle) et la matrice croisée multi-dimensions.
- **Composant partagé** (`src/app/shared/chart-data-table/`) : prise en charge optionnelle d'une action/lien par ligne (ou colonne d'action) afin d'exposer `Explorer ↗` dans le tableau du Top 10 sans casser les autres tableaux existants.
- **Dashboard Pilotage** (`src/app/features/dashboard/`) : ajout du gestionnaire `onClick` et du curseur interactif sur `topConsumersChart`, bouton `Explorer tout ↗` dans l'en-tête de la carte et lien par ligne dans le tableau associé.
- **Nouvelle feature & routage** (`src/app/features/activity-explorer/`, `src/app/app.routes.ts`, `src/app/app.html`) : création du composant standalone en 3 fichiers (`.ts`, `.html`, `.css`), nouvelle route lazy-loaded `/explorateur-activites` et onglet dans la barre de navigation.
- **Dépendances & stockage** : aucune nouvelle dépendance npm (réutilisation de `chart.js` v4 et CSS Grid natif conformément à `adr/0003-chartjs-for-analytics-visualizations.md`), aucune modification du parseur XLSM ni du cache IndexedDB.
