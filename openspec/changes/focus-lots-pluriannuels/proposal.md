## Why

Dans la vue « Projets pluri-annuels », le dépliage inline d'une activité racine (ex. `EVOL_SCE` qui regroupe 21 lots d'obsolescence sur 4 ans) permet un aperçu tabulaire rapide limité aux 12 premiers éléments, mais ne permet pas de visualiser graphiquement les vagues de consommation par lot, de filtrer un sous-ensemble de lots ou de comparer visuellement certains lots ou contributeurs entre eux d'une année sur l'autre.

## What Changes

- Ajout d'un mode **Focus Activité (drill-down)** dans la vue « Projets pluri-annuels », accessible depuis chaque ligne du tableau principal (bouton `Analyser →`) et depuis le panneau déplié, avec un **fil d'Ariane** (`← Tous les projets / <Code> — <Libellé>`) permettant de revenir à la liste globale en conservant intact l'état des filtres, du tri et de la sélection de projets.
- Ajout d'une **bascule d'axe d'analyse** dans le mode Focus : **`Lots / Parents directs`** (par défaut) ou **`Contributeurs`**, afin d'analyser graphiquement et tabulairement aussi bien la composition par lots que la répartition d'équipe d'une activité racine année par année.
- Ajout de **filtres locaux** dédiés au mode Focus : recherche texte (qui pilote à la fois le tableau et le Top 5 automatique du graphique), cycle de vie (`Tous`, `Actifs dernière année`, `Terminés`) et chantier (affiché lorsque l'activité couvre plusieurs chantiers).
- Ajout d'un **graphique comparatif dédié aux éléments de l'activité** reprenant les 3 modes (`Barres empilées` par défaut en mode Focus, `Barres groupées`, `Courbes`), la sélection manuelle par cases à cocher (jusqu'à 8 éléments, pastilles amovibles, boutons `Top 5` et `Vider`) et une option **`Inclure « Autres »`** (en mode barres empilées) permettant de visualiser 100 % du volume annuel de l'activité avec le détail des principaux lots/contributeurs.
- Ajout d'un **tableau complet triable** de tous les lots ou contributeurs de l'activité (sans limite à 12 lignes), avec colonnes dynamiques par année, bascule `JH` / `%`, évolution, part de l'activité, total et ligne de total filtré.

## Capabilities

### New Capabilities
<!-- Aucune nouvelle capacité autonome : extension directe de la capacité existante `multi-year-projects`. -->

### Modified Capabilities
- `multi-year-projects`: Ajout du mode Focus (drill-down) sur une activité racine avec fil d'Ariane, double axe `Lots / Parents directs` et `Contributeurs`, filtres locaux, graphique comparatif avec option « Autres » en barres empilées et tableau complet triable.

## Impact

- **Modèles** : extension de `src/app/core/models/multi-year-projects.models.ts` (types `MultiYearFocusAxis`, `MultiYearFocusItemRow`, `MultiYearFocusOverview`, `MultiYearFocusFilters`).
- **Agrégateur pur** : ajout de `buildMultiYearFocusOverview` et `sortMultiYearFocusItems` dans `src/app/core/aggregators/multi-year-projects.aggregator.ts` (+ tests unitaires dédiés dans `multi-year-projects.aggregator.spec.ts`).
- **Composant UI** : enrichissement de `src/app/features/multi-year-projects/multi-year-projects.component.{ts,html,css,spec.ts}` pour gérer l'état Focus (fil d'Ariane, filtres locaux, graphique avec tranche « Autres », tableau complet triable et conservation de l'état au retour).
- **Dépendances** : aucune nouvelle dépendance externe.
