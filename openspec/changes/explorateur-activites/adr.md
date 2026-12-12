# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-12
- Reviewer: Antigravity
- Change: explorateur-activites

## In-Force ADR Context Reviewed

- adr/0001-local-first-client-side-with-indexeddb-cache.md - l'exploration hiérarchique et la comparaison croisée s'exécutent 100 % côté client en mémoire via les Signals Angular, sans backend ni modification du cache IndexedDB.
- adr/0002-lightweight-openxml-parsing-with-fflate.md - aucun impact, le parseur OpenXML et le modèle `TimesheetEntry` restent inchangés.
- adr/0003-chartjs-for-analytics-visualizations.md - directement appliqué : les graphiques empilés utilisent `chart.js` v4 via `ChartCanvasComponent` (contrôleurs déjà enregistrés) et la matrice Heatmap est réalisée en HTML/CSS natif sans dépendance supplémentaire.
- adr/0004-multi-source-storage-and-partition-merge.md - aucun impact, la vue consomme les entrées fusionnées de l'année active.
- adr/0005-unit-scope-in-store-without-access-control.md - directement appliqué : la vue consomme exclusivement `TimesheetStore.scopedEntries()` pour respecter le périmètre d'unité global.
- adr/0006-email-derivation-by-convention-with-static-overrides.md - aucun impact, la vue ne génère aucun e-mail.

## Repository-Level ADRs Created

- None: no major durable architectural decisions were introduced by this change.

## Notes

L'Explorateur d'activités (mode Décomposition et mode Comparaison croisée) ainsi que le pont par `queryParams` depuis le Top 10 consommateurs s'inscrivent entièrement dans les choix architecturaux déjà actés (`ADR-0001`, `ADR-0003`, `ADR-0005`). Aucune nouvelle dépendance, aucun changement de persistance et aucun contrat transversal durable supplémentaire ne sont introduits.
