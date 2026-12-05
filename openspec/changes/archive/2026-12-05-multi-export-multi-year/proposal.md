## Why

L'application Triskell Tools ne permet actuellement de charger qu'un seul fichier Excel à la fois : chaque nouvel import écrase intégralement les données précédentes. Pour préparer de futures vues comparatives inter-annuelles et le suivi de projets pluri-annuels — tout en permettant de mettre à jour une année en cours sans perdre les années antérieures — l'application doit pouvoir cumuler plusieurs exports Triskell dans un socle multi-sources et multi-années, tout en conservant les 6 vues actuelles cohérentes sur une année active.

## What Changes

- **Import cumulatif multi-fichiers** : permettre de déposer ou sélectionner un ou plusieurs fichiers `.xlsm` / `.xlsx` aussi bien sur l'écran d'accueil que depuis la barre supérieure (« Ajouter un export »), sans écraser aveuglément les imports précédents.
- **Extraction de la date d'export du classeur** : lire la date d'export en priorité depuis `docProps/core.xml` (`dcterms:modified`, puis `dcterms:created`), avec repli sur `file.lastModified`, et exposer son origine (`excel` vs `file`) pour transparence.
- **Moteur de fusion par tranche logique** : fusionner l'ensemble des sources par ordre chronologique croissant de date d'export (tie-breaker sur `importedAt`), avec remplacement complet par tranche `(dpt, unite, annee, mois)` afin d'éliminer les lignes fantômes en cas de correction ou suppression de tâche entre deux exports successifs.
- **Stockage IndexedDB multi-sources (v2)** : persister chaque fichier source individuellement dans IndexedDB (avec migration automatique transparente depuis le cache mono-dataset v1 `current`) et recalculer la fusion en mémoire.
- **Panneau de gestion des sources importées** : afficher la liste des fichiers chargés avec leur date d'export (et son origine), les périodes couvertes, le nombre de lignes retenues vs remplacées par un export plus récent, ainsi que la suppression individuelle d'une source ou le vidage complet.
- **Sélecteur d'année global et compatibilité des 6 vues existantes** : exposer `allEntries()` (toutes années confondues, prêt pour les futures vues comparatives) et filtrer `entries()` sur l'année active sélectionnée en topbar (année la plus récente par défaut), avec synchronisation du calendrier de *Mon Espace* et réinitialisation sûre des filtres de mois invalides lors d'un changement d'année.

## Capabilities

### New Capabilities
- `multi-year-sources`: Cumul multi-exports, fusion déterministe par tranche `(dpt, unite, annee, mois)` selon la date d'export, gestion transparente des fichiers sources chargés et sélection globale d'année active pour les vues annuelles.

### Modified Capabilities
- `triskell-file-import`: Extension de l'import côté navigateur au chargement multi-fichiers cumulatif, extraction de la date d'export depuis `docProps/core.xml` (fallback `file.lastModified`) et évolution du cache local IndexedDB vers un stockage par source avec migration depuis v1.

## Impact

- **Modèles & parser** (`src/app/core/models/timesheet.models.ts`, `src/app/core/parsers/triskell-xlsm.parser.ts`) : nouveaux types `ImportedSource`, `ExportDateOrigin`, `SourceMergeStats` et extraction de `docProps/core.xml`.
- **Moteur de fusion** (`src/app/core/services/source-merge.ts` ou `src/app/core/state/`) : fonction pure testable de fusion par tranche `(dpt, unite, annee, mois)` et calcul des statistiques par source.
- **Stockage & état global** (`src/app/core/storage/timesheet-cache.service.ts`, `src/app/core/state/timesheet.store.ts`) : passage à IndexedDB v2, migration v1 -> v2, signaux `sources`, `availableYears`, `activeYear`, `allEntries` et `entries` (filtré sur `activeYear`).
- **Interface & vues** (`src/app/app.*`, `src/app/features/import/*`, nouveau composant panneau des sources, et ajustements mineurs sur `developer-space`, `dashboard`, `synthese-feuille-temps` lors du changement d'année).
- **Hors périmètre de ce changement** : la création de nouvelles vues comparatives inter-annuelles ou de suivi pluri-annuel fera l'objet d'un changement ultérieur s'appuyant sur `store.allEntries()`.
