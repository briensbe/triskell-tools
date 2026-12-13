# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-13
- Reviewer: Antigravity
- Change: optional-resource-site

## In-Force ADR Context Reviewed

- `adr/0001-local-first-client-side-with-indexeddb-cache.md` - Architecture 100 % locale avec persistance IndexedDB ; aucune modification du modèle de persistance.
- `adr/0002-lightweight-openxml-parsing-with-fflate.md` - Parseur OpenXML léger `fflate` ; seul le caractère obligatoire de la colonne `Site de la ressource` évolue.
- `adr/0003-chartjs-for-analytics-visualizations.md` - Visualisations analytiques Chart.js ; non impacté.
- `adr/0004-multi-source-storage-and-partition-merge.md` - Stockage individuel par source et fusion pure en mémoire par tranche `(dpt, unite, annee, mois)` ; l'enrichissement inter-sources du site s'inscrit directement dans ce modèle sans mutation des sources brutes.
- `adr/0005-unit-scope-in-store-without-access-control.md` - Périmètre par unité dans le store ; non impacté.
- `adr/0006-email-derivation-by-convention-with-static-overrides.md` - Dérivation d'adresses e-mail ; non impacté.

## Repository-Level ADRs Created

- None: no major durable architectural decisions were introduced by this change.

## Notes

L'enrichissement inter-sources de `siteRessource` dans `mergeSources()` prolonge directement l'ADR-0004 (recalcul pur à partir des sources brutes triées par `exportDate` croissant) et ne remet en cause aucun ADR en vigueur.
