# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-05
- Reviewer: Antigravity
- Change: feuille-temps-level-expand

## In-Force ADR Context Reviewed

- `adr/0001-local-first-client-side-with-indexeddb-cache.md` - Architecture 100 % côté client avec Signals Angular ; le changement reste entièrement local en mémoire dans le composant sans stockage persistant supplémentaire.
- `adr/0002-lightweight-openxml-parsing-with-fflate.md` - Parsing OpenXML côté client ; non impacté par ce changement.
- `adr/0003-chartjs-for-analytics-visualizations.md` - Visualisations analytiques Chart.js ; non impacté par ce changement (CSS natif uniquement).

## Repository-Level ADRs Created

- None: no major durable architectural decisions were introduced by this change.

## Notes

L'évolution concerne uniquement la gestion d'état d'affichage (`targetDepth` + `manualOverrides`) et l'en-tête interactif du composant `SyntheseFeuilleTempsComponent` ; aucun contrat transversal ni dépendance n'est introduit.
