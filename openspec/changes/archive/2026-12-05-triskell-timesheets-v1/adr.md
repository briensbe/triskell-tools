# ADR Review Manifest

## ADR Review Completed

- Date: 2026-12-05
- Reviewer: Antigravity
- Change: triskell-timesheets-v1

## In-Force ADR Context Reviewed

- None: no existing repository-level ADRs were present.

## Repository-Level ADRs Created

- `adr/0001-local-first-client-side-with-indexeddb-cache.md` - Architecture 100 % côté client avec cache opportuniste `IndexedDB` et dégradation gracieuse face aux GPO d'entreprise.
- `adr/0002-lightweight-openxml-parsing-with-fflate.md` - Parsing `.xlsm`/`.xlsx` côté navigateur via `fflate` + parseur OpenXML dédié (en remplacement de SheetJS/`exceljs`).

## Notes

Ces deux décisions structurent à la fois la V1 (reproduction des 4 vues existantes) et la future V2 (dashboard analytique).
