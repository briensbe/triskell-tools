## 1. Modèles, extraction `core.xml` et moteur de fusion

- [x] 1.1 Étendre `src/app/core/models/timesheet.models.ts` (et `index.ts`) avec `ExportDateOrigin` (`'excel' | 'file' | 'import' | 'legacy'`), `ImportedSource`, `SourceMergeStats` et `MergedSourcesResult`
- [x] 1.2 Mettre à jour `src/app/core/parsers/triskell-xlsm.parser.ts` pour extraire la date d'export depuis `docProps/core.xml` (`dcterms:modified` puis `dcterms:created`) avec fallback sur `file.lastModified` (et exposer `exportDate` + `dateOrigin` dans le résultat parsé)
- [x] 1.3 Créer le moteur pur de fusion `src/app/core/state/source-merge.ts` implémentant le tri déterministe (`exportDate ASC`, `importedAt ASC`, `id ASC`), le remplacement par tranche `(dpt, unite, annee, mois)` et le calcul des statistiques par source (`totalRows`, `activeRows`, `overriddenRows`, `fullyOverridden`)
- [x] 1.4 Ajouter les tests unitaires dans `src/app/core/parsers/triskell-xlsm.parser.spec.ts` (extraction `core.xml` + fallback `lastModified`) et créer `src/app/core/state/source-merge.spec.ts` (cumul multi-années, remplacement sans ligne fantôme, import ancien après récent, multi-unités même mois, tie-breaker)

## 2. Persistance IndexedDB v2 et `TimesheetStore` multi-sources

- [x] 2.1 Faire évoluer `src/app/core/storage/timesheet-cache.service.ts` vers `DB_VERSION = 2` avec l'object store `sources` (`loadSources`, `saveSource`, `deleteSource`, `clearSources`) et la migration automatique transparente depuis l'ancienne clé v1 `datasets['current']`
- [x] 2.2 Mettre à jour `src/app/core/storage/timesheet-cache.service.spec.ts` pour couvrir CRUD multi-sources et migration v1 -> v2
- [x] 2.3 Refactorer `src/app/core/state/timesheet.store.ts` pour gérer `sources`, `sourceStats`, `allEntries`, `availableYears`, `activeYear` (défaut = année la plus récente, bascule auto si supprimée), `entries` (filtré sur `activeYear`), `metadata` (périmètre année active), `addFiles(files)` (avec déduplication de ré-import identique), `removeSource(id)` et `clearDataset()`
- [x] 2.4 Ajouter des tests unitaires dédiés au `TimesheetStore` (`src/app/core/state/timesheet.store.spec.ts`) couvrant l'import cumulatif, le changement d'année, la suppression de source et la ré-importation d'un fichier identique

## 3. Interface utilisateur : multi-import, sélecteur d'année et panneau des sources

- [x] 3.1 Mettre à jour `src/app/features/import/import-dropzone.component.*` pour accepter la sélection et le glisser-déposer de plusieurs fichiers (`multiple`) en une seule opération
- [x] 3.2 Créer le composant standalone `src/app/features/sources-panel/sources-panel.component.{ts,html,css}` (CSS standard natif, syntaxe `@if`/`@for`) affichant les sources triées par date d'export décroissante, leur badge d'origine (`Excel`/`Fichier`), leurs années couvertes, leurs compteurs lignes retenues/remplacées et les actions d'ajout, de suppression individuelle et de vidage
- [x] 3.3 Mettre à jour `src/app/app.{ts,html,css}` pour intégrer le sélecteur d'année global en topbar, le bouton « Ajouter un export » (`multiple`) et le bouton « Sources (N) » ouvrant le panneau de gestion

## 4. Cohérence des 6 vues existantes au changement d'année et vérification finale

- [x] 4.1 Synchroniser `calendarYear` (et `calendarMonth` si besoin) dans `src/app/features/developer-space/developer-space.component.ts` sur `store.activeYear()`, et réinitialiser automatiquement `moisFilter` dans `dashboard`, `synthese-feuille-temps` et `developer-space` lorsque le mois sélectionné est absent de la nouvelle année active
- [x] 4.2 Vérifier l'ensemble de la suite de tests (`pnpm test`) et le build de production (`pnpm build`) sans régression ni avertissement TypeScript
