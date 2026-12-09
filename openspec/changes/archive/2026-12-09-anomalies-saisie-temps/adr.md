# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-09
- Reviewer: Copilot
- Change: anomalies-saisie-temps

## In-Force ADR Context Reviewed

- adr/0001-local-first-client-side-with-indexeddb-cache.md - tout local et purge GPO : pas d'annuaire persisté côté navigateur, envoi délégué au client mail de l'utilisateur.
- adr/0002-lightweight-openxml-parsing-with-fflate.md - aucun impact, parseur inchangé.
- adr/0003-chartjs-for-analytics-visualizations.md - aucun impact, la page est une grille HTML sans graphique.
- adr/0004-multi-source-storage-and-partition-merge.md - la page lit les entrées fusionnées, toutes années confondues.
- adr/0005-unit-scope-in-store-without-access-control.md - le périmètre d'unité reste appliqué dans le store via un nouveau `computed` toutes années.

## Repository-Level ADRs Created

- adr/0006-email-derivation-by-convention-with-static-overrides.md - adresses e-mail déduites du libellé `Ressource` par convention, exceptions dans `public/email-overrides.json`, envoi via `mailto:` uniquement.

## Notes

Aucun ADR existant n'est supersédé.
