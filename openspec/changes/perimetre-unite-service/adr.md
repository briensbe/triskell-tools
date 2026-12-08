# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-08
- Reviewer: Copilot
- Change: perimetre-unite-service

## In-Force ADR Context Reviewed

- adr/0001-local-first-client-side-with-indexeddb-cache.md - application locale sans authentification : le périmètre ne peut être qu'un filtre de lecture.
- adr/0002-lightweight-openxml-parsing-with-fflate.md - aucun impact, parseur inchangé.
- adr/0003-chartjs-for-analytics-visualizations.md - aucun impact, les graphiques existants sont réutilisés.
- adr/0004-multi-source-storage-and-partition-merge.md - tranche `(dpt, unite, annee, mois)` : `unite` déjà porté par chaque entrée.

## Repository-Level ADRs Created

- adr/0005-unit-scope-in-store-without-access-control.md - périmètre par unité appliqué dans le store en amont des agrégateurs, filtre de lecture sans contrôle d'accès.

## Notes

Aucun ADR existant n'est supersédé.
