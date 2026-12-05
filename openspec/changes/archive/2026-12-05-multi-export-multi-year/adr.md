# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-05
- Reviewer: Antigravity (avec validation utilisateur en session `/opsx-explore`)
- Change: `multi-export-multi-year`

## In-Force ADR Context Reviewed

- `adr/0001-local-first-client-side-with-indexeddb-cache.md` - Cohérent : le stockage multi-sources reste 100 % côté client dans `IndexedDB` avec dégradation gracieuse en mémoire.
- `adr/0002-lightweight-openxml-parsing-with-fflate.md` - Cohérent : l'extraction de `docProps/core.xml` réutilise l'archive ZIP déjà décompressée par `fflate` sans dépendance supplémentaire.
- `adr/0003-chartjs-for-analytics-visualizations.md` - Non impacté directement (aucune nouvelle visualisation Chart.js dans ce changement).

## Repository-Level ADRs Created

- `adr/0004-multi-source-storage-and-partition-merge.md` - Stockage individuel par source en IndexedDB v2, fusion déterministe par tranche `(dpt, unite, annee, mois)` selon la date d'export (`core.xml` puis `file.lastModified`) et double exposition `allEntries()` / `entries()` filtré sur `activeYear()`.

## Notes

Aucun ADR existant n'est remplacé (`Supersedes: —`). `ADR-0004` complète `ADR-0001` et `ADR-0002` pour poser le socle durable multi-exports / multi-années.
