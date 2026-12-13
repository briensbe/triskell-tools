## 1. Modèles de données et agrégateur pluri-annuel

- [x] 1.1 Créer `src/app/core/models/multi-year-projects.models.ts` (filtres, `MultiYearProjectRow`, `MultiYearProjectsOverview`, `MultiYearProjectDetail`, modes de tri/graphique, couverture mensuelle par année) et l'exporter dans `src/app/core/models/index.ts`.
- [x] 1.2 Implémenter `src/app/core/aggregators/multi-year-projects.aggregator.ts` avec `buildMultiYearProjectsOverview` (regroupement par `codeActiviteRacine`, résolution du libellé le plus récent, conservation des libellés historiques, calcul des jours/parts par année, évolution, cycle de vie et totaux) et `buildMultiYearProjectDetail` (ventilation annuelle par lots/chantiers et top contributeurs), puis l'exporter dans `src/app/core/aggregators/index.ts`.
- [x] 1.3 Écrire les tests unitaires `src/app/core/aggregators/multi-year-projects.aggregator.spec.ts` couvrant le renommage de libellés sur un même code, les natures par défaut (`Lot` + `Evolution`), la portée pluri-annuelle vs tous, le cycle de vie, la recherche sur anciens libellés, la réconciliation des totaux et le détail déplié.

## 2. Support des courbes dans ChartCanvasComponent

- [x] 2.1 Enregistrer `LineController`, `LineElement` et `PointElement` dans `src/app/shared/chart-canvas/chart-canvas.component.ts` pour permettre l'affichage en courbes superposées en complément des barres et anneaux.

## 3. Composant de la vue « Projets pluri-annuels »

- [x] 3.1 Créer le composant standalone `src/app/features/multi-year-projects/multi-year-projects.component.{ts,html,css}` alimenté par `store.unitEntriesAllYears()`, avec en-tête multi-annuel (plage d'années, bandeau 1 seule année si applicable) et bandeau KPI.
- [x] 3.2 Implémenter la barre de filtres (recherche texte multi-champs, natures d'activité `Lot` + `Evolution` cochées par défaut, portée pluri-annuelle / tous, cycle de vie, site, type de ressource, statut feuille de temps).
- [x] 3.3 Implémenter le graphique comparatif multi-projets (`app-chart-canvas` + `app-chart-data-table`) avec Top 5 automatique, sélection manuelle jusqu'à 8 projets, pastilles amovibles, boutons `Top 5` / `Vider` et bascule `Barres groupées` / `Courbes` / `Barres empilées`.
- [x] 3.4 Implémenter le tableau comparatif annuel triable (colonnes dynamiques par année avec couverture mensuelle si partielle, mise en évidence visuelle, bascule `JH` / `%`, colonne évolution, total projet, cases à cocher de sélection graphique et ligne de totaux filtrés).
- [x] 3.5 Implémenter le dépliage inline d'une ligne projet affichant l'historique des libellés, la ventilation annuelle par lots/chantiers et le tableau des principaux contributeurs.
- [x] 3.6 Ajouter les tests unitaires du composant dans `src/app/features/multi-year-projects/multi-year-projects.component.spec.ts`.

## 4. Routage, navigation et vérification

- [x] 4.1 Ajouter la route `/projets-pluriannuels` dans `src/app/app.routes.ts` et l'onglet « Projets pluri-annuels » dans `src/app/app.html` (juste après « Explorateur d'activités »).
- [x] 4.2 Vérifier la compilation (`pnpm build`) et l'exécution complète de la suite de tests (`pnpm test`) sans régression.
