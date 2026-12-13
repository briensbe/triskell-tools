# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-13
- Reviewer: Antigravity
- Change: `projets-pluriannuels`

## In-Force ADR Context Reviewed

- `adr/0001-local-first-client-side-with-indexeddb-cache.md` - Toutes les agrégations pluri-annuelles restent exécutées 100 % côté client sans backend.
- `adr/0002-lightweight-openxml-parsing-with-fflate.md` - Aucun changement sur le parseur OpenXML ; les colonnes déjà extraites (`codeActiviteRacine`, `activiteRacine`, `typeParentDirect`, `libelleParentDirect`, `chantier`, `annee`, `mois`) suffisent.
- `adr/0003-chartjs-for-analytics-visualizations.md` - Le graphique comparatif multi-projets réutilise `ChartCanvasComponent` et `chart.js` v4 en direct avec ajout tree-shaken de `LineController`, `LineElement` et `PointElement`.
- `adr/0004-multi-source-storage-and-partition-merge.md` - La vue s'appuie sur le jeu fusionné multi-années déjà exposé par `TimesheetStore`.
- `adr/0005-unit-scope-in-store-without-access-control.md` - La vue consomme `store.unitEntriesAllYears()` afin de respecter le périmètre unité global appliqué dans le store.
- `adr/0006-email-derivation-by-convention-with-static-overrides.md` - Sans impact sur ce change (aucun envoi ou dérivation d'e-mail).

## Repository-Level ADRs Created

- None: aucune décision architecturale durable majeure ni remise en cause d'un ADR existant n'est introduite par ce change.

## Notes

Les choix techniques propres à la vue (regroupement canonique par `codeActiviteRacine`, calcul paresseux du détail déplié, plafonnement de la superposition graphique à 8 séries) relèvent de la conception locale documentée dans `design.md` et restent pleinement cohérents avec les ADR 0001 à 0006 en vigueur.
