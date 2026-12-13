## 1. Modèles et agrégateur du mode Focus

- [ ] 1.1 Ajouter dans `src/app/core/models/multi-year-projects.models.ts` les types du mode Focus (`MultiYearFocusAxis`, `MultiYearFocusFilters`, `MultiYearFocusItemRow`, `MultiYearFocusOverview`).
- [ ] 1.2 Implémenter `buildMultiYearFocusOverview` et `sortMultiYearFocusItems` dans `src/app/core/aggregators/multi-year-projects.aggregator.ts` (axes `parents` et `contributors`, filtres locaux recherche/cycle de vie/chantier, calcul des jours/parts/évolution/cycle de vie, totaux par année et compteurs d'axes).
- [ ] 1.3 Ajouter les tests unitaires dans `src/app/core/aggregators/multi-year-projects.aggregator.spec.ts` couvrant les deux axes (`parents` et `contributors`), la recherche locale, le filtre chantier, le cycle de vie, le tri et la réconciliation des totaux.

## 2. Interface du mode Focus dans MultiYearProjectsComponent

- [ ] 2.1 Ajouter les boutons d'entrée `Analyser →` sur chaque ligne du tableau principal et dans le panneau déplié, ainsi que l'état signal `focusedProjectKey` et le fil d'Ariane `← Tous les projets / <Code> — <Libellé>` conservant l'état global au retour.
- [ ] 2.2 Implémenter dans `multi-year-projects.component.{ts,html,css}` la bascule d'axe `Lots / Parents directs` | `Contributeurs` (avec compteurs et réinitialisation de la sélection manuelle) et les filtres locaux (recherche, cycle de vie, chantier si multiple).
- [ ] 2.3 Implémenter le graphique comparatif du Focus (`Barres empilées` par défaut, `Barres groupées`, `Courbes`), Top 5 auto ou sélection manuelle jusqu'à 8 éléments, pastilles amovibles, option `Inclure « Autres »` en barres empilées (100 % du volume filtré) et `app-chart-data-table` associé.
- [ ] 2.4 Implémenter le tableau complet triable du Focus (toutes les lignes sans limite à 12, bascule `JH` / `%`, formatage à 2 décimales, en-têtes numériques alignés à droite, part de l'activité, évolution, total et ligne de total filtré).

## 3. Tests composant et vérification finale

- [ ] 3.1 Enrichir `src/app/features/multi-year-projects/multi-year-projects.component.spec.ts` pour tester l'entrée/sortie Focus avec conservation d'état, la bascule Lots/Contributeurs, le filtrage local pilotant le graphique, la tranche « Autres » en barres empilées et la sélection manuelle en courbes.
- [ ] 3.2 Vérifier la compilation (`pnpm build`) et l'exécution complète de la suite de tests (`pnpm test`) sans régression.
