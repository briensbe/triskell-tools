# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-13
- Reviewer: Antigravity
- Change: `focus-lots-pluriannuels`

## In-Force ADR Context Reviewed

- `adr/0001-local-first-client-side-with-indexeddb-cache.md` - Toutes les agrégations du mode Focus restent exécutées 100 % côté client.
- `adr/0002-lightweight-openxml-parsing-with-fflate.md` - Aucun changement sur le parseur OpenXML.
- `adr/0003-chartjs-for-analytics-visualizations.md` - Réutilisation directe de `ChartCanvasComponent` et de `chart.js` v4 (barres empilées, barres groupées, courbes déjà enregistrés).
- `adr/0004-multi-source-storage-and-partition-merge.md` - Consommation du jeu multi-années fusionné dans le store.
- `adr/0005-unit-scope-in-store-without-access-control.md` - Consommation de `store.unitEntriesAllYears()` respectant le périmètre unité global.
- `adr/0006-email-derivation-by-convention-with-static-overrides.md` - Sans impact sur ce change.

## Repository-Level ADRs Created

- None: aucune décision architecturale durable majeure ni remise en cause d'un ADR existant n'est introduite par ce change.

## Notes

Le mode Focus (drill-down interne par signal, tranche « Autres » en barres empilées, double axe lots/contributeurs) est une évolution fonctionnelle locale à la vue `multi-year-projects` pleinement alignée avec les ADR 0001 à 0006.
