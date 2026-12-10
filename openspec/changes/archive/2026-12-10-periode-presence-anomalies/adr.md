# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-10
- Reviewer: Copilot
- Change: periode-presence-anomalies

## In-Force ADR Context Reviewed

- adr/0001-local-first-client-side-with-indexeddb-cache.md - calcul entièrement côté client, aucun référentiel externe des présences.
- adr/0002-lightweight-openxml-parsing-with-fflate.md - aucun impact, parseur inchangé.
- adr/0003-chartjs-for-analytics-visualizations.md - aucun impact, pas de graphique.
- adr/0004-multi-source-storage-and-partition-merge.md - la fenêtre de présence repose sur les entrées fusionnées ; une couverture partielle d'export est traitée comme une absence de présence.
- adr/0005-unit-scope-in-store-without-access-control.md - la fenêtre de présence est calculée dans le périmètre d'unité fourni par le store.
- adr/0006-email-derivation-by-convention-with-static-overrides.md - aucun impact, seule la formulation du corps du mail change.

## Repository-Level ADRs Created

- None: no major durable architectural decisions were introduced by this change.

## Notes

La règle de présence (première et dernière saisie, seuil de 4 semaines) est une règle métier propre à la page « Anomalies de saisie ». Elle est documentée dans la spec et le design, sans engagement architectural durable.
