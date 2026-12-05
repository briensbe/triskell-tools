## Context

L'application `triskell-tools` fonctionne 100 % côté client (voir `adr/0001-local-first-client-side-with-indexeddb-cache.md`) avec un parseur OpenXML léger basé sur `fflate` (voir `adr/0002-lightweight-openxml-parsing-with-fflate.md`). Aujourd'hui :
- `TimesheetCacheService` persiste un unique `TimesheetDataset` sous la clé `'current'` dans `IndexedDB` (`triskell-tools-db`, version 1).
- `TimesheetStore` expose un unique `dataset` et `loadFile(file)` écrase l'ensemble des données.
- Les 6 vues existantes (`Dashboard Pilotage`, `Mon Espace`, `Synthèse Feuille de Temps`, `CDG Suivi ESN`, `Synthèse Ressource`, `Synthèse Site`) agrègent sur les mois `1..12` (et utilisent un diviseur ETP annuel `206` en CDG) : elles supposent un jeu de données mono-année.

Pour cumuler plusieurs exports Triskell (plusieurs années, plusieurs unités, ou plusieurs snapshots successifs d'une même année) sans corrompre les vues existantes et tout en préparant de futures vues comparatives inter-annuelles, nous introduisons une couche de gestion multi-sources et un moteur de fusion déterministe.

## Goals / Non-Goals

**Goals:**
- Permettre l'import cumulatif d'un ou plusieurs fichiers `.xlsm` / `.xlsx` (dropzone initiale et action « Ajouter un export » en topbar).
- Déterminer la date d'export de chaque fichier de manière fiable (`docProps/core.xml` en priorité, fallback sur `file.lastModified`) et la rendre visible dans l'interface.
- Fusionner les sources de façon déterministe par tranche logique `(dpt, unite, annee, mois)` avec priorité à l'export le plus récent, afin d'éviter tout double comptage et toute « ligne fantôme » lorsqu'une tâche est modifiée ou supprimée entre deux exports.
- Persister chaque source individuellement dans `IndexedDB` (v2) avec migration automatique transparente depuis le cache v1 `'current'`.
- Fournir un panneau « Sources importées » permettant d'inspecter la contribution de chaque fichier (lignes retenues vs remplacées) et de supprimer individuellement une source.
- Introduire un sélecteur d'année global en topbar filtrant `store.entries()` pour les 6 vues existantes, tout en exposant `store.allEntries()` pour les futures vues comparatives / pluri-annuelles.

**Non-Goals:**
- Créer de nouvelles vues comparatives inter-annuelles ou de suivi pluri-annuel (objet d'un changement ultérieur).
- Permettre à l'utilisateur de modifier manuellement la date d'export ou l'ordre de priorité d'une source (hors périmètre initial ; l'affichage transparent suffit pour valider le comportement).
- Introduire un backend ou une synchronisation multi-postes (cohérent avec ADR-0001).

## Decisions

### 1. Stockage par source individuelle + fusion en mémoire

- **Choix retenu** : Stocker chaque fichier importé comme un enregistrement `ImportedSource` distinct dans un nouvel object store `IndexedDB` (`sources`, `keyPath: 'id'`, `DB_VERSION = 2`) et recalculer la fusion en mémoire dans un `computed` (ou lors des mutations du store).
- **Alternatives écartées** :
  - *Stocker uniquement un tableau fusionné unique* : impossible de supprimer proprement un fichier importé par erreur ou de réimporter un export plus ancien sans tout recharger.
  - *Stocker sources + tableau fusionné en double dans IndexedDB* : double l'espace disque consommé sans gain réel (la fusion de ~100 000 lignes en mémoire via une `Map` prend < 30 ms).
- **Migration v1 -> v2** : Au `onupgradeneeded` (`oldVersion < 2`), créer l'object store `sources` tout en conservant temporairement `datasets`. Lors de `restoreFromCache()`, si `sources` est vide mais que `datasets['current']` existe, convertir automatiquement l'ancien dataset en un `ImportedSource` (`dateOrigin: 'legacy'`, `exportDate: metadata.loadedAt`), le sauvegarder dans `sources`, puis nettoyer `datasets['current']`.

### 2. Stratégie de fusion : remplacement par tranche `(dpt, unite, annee, mois)`

- **Choix retenu** :
  - Trier les sources par `(exportDate ASC, importedAt ASC, id ASC)`.
  - Construire une clé de tranche normalisée `${entry.dpt}||${entry.unite}||${entry.annee}||${entry.mois}`.
  - Pour chaque source (de la plus ancienne à la plus récente), regrouper ses lignes par clé de tranche et **remplacer intégralement** le bloc précédent de cette tranche par celui de la source plus récente.
  - Produire à la fois `mergedEntries: TimesheetEntry[]` et `sourceStats: Record<string, SourceMergeStats>` (`totalRows`, `activeRows`, `overriddenRows`, `fullyOverridden`).
- **Alternatives écartées** :
  - *Dédoublonnage ligne à ligne (`idRessource + idTache + tri`)* : laisse subsister des « lignes fantômes » lorsqu'une ressource supprime ou déplace sa saisie d'une tâche vers une autre entre deux exports, provoquant un double comptage.
  - *Remplacement par `(dpt, unite, annee)`* : empêcherait de cumuler des exports mensuels successifs d'une même année.
- **Déduplication de ré-import identique** : Si un fichier nouvellement importé possède exactement le même `(fileName, exportDate, rowCount)` qu'une source déjà présente, il remplace cet enregistrement plutôt que de dupliquer la ligne dans le panneau des sources.

### 3. Extraction de la date d'export depuis `docProps/core.xml`

- **Choix retenu** : Dans `triskell-xlsm.parser.ts`, lire `files['docProps/core.xml']` déjà présent dans l'archive ZIP décompressée par `fflate` (zéro dépendance supplémentaire, cohérent avec ADR-0002).
  - Chercher en priorité l'élément `modified` (namespace `dcterms:modified` ou localName `modified`), puis `created` (`dcterms:created` / `created`).
  - Valider la date ISO parsée (`Number.isFinite(Date.parse(raw))`).
  - Si valide : `exportDate = new Date(raw).toISOString()`, `dateOrigin = 'excel'`.
  - Sinon : fallback sur `file.lastModified` (passé au parseur depuis `File`), `dateOrigin = 'file'`.
  - Si absent (ex. test unitaire sur `ArrayBuffer` sans timestamp) : fallback sur `new Date().toISOString()`, `dateOrigin = 'import'`.

### 4. Contrat du `TimesheetStore` et compatibilité des 6 vues existantes

- **Choix retenu** :
  - `sources`: `Signal<readonly ImportedSource[]>`
  - `sourceStats`: `Signal<Readonly<Record<string, SourceMergeStats>>>`
  - `allEntries`: `Signal<readonly TimesheetEntry[]>` (résultat complet de la fusion, toutes années confondues)
  - `availableYears`: `Signal<readonly number[]>` (triées décroissantes ou croissantes, ex. `[2024, 2025, 2026]`)
  - `activeYear`: `Signal<number | null>` (initialisé automatiquement à l'année la plus récente disponible ; si l'année active disparaît après suppression d'une source, bascule automatiquement sur la nouvelle année la plus récente)
  - `entries`: `Signal<readonly TimesheetEntry[]>` (**filtré sur `activeYear()`**) — conserve la signature existante consommée par les 6 vues annuelles sans casser leurs agrégateurs.
  - `metadata`: `Signal<DatasetMetadata | null>` — reflète le périmètre de l'année active (`entries()`), tandis que `globalMetadata` reflète l'ensemble consolidé (nombre de sources, toutes années, total lignes actives).
- **Synchronisation des filtres de vues au changement d'année** :
  - Dans `DeveloperSpaceComponent` (`Mon Espace`), un `effect()` synchronise `calendarYear` sur `store.activeYear()` et recale `calendarMonth` si le mois courant n'a aucune donnée dans la nouvelle année.
  - Dans `DashboardComponent`, `SyntheseFeuilleTempsComponent` et `DeveloperSpaceComponent`, si `moisFilter()` pointe vers un mois absent de la nouvelle année active, il est automatiquement réinitialisé à `null` (« Toute l'année »).

### 5. UX du panneau « Sources importées » et de la barre supérieure

- **Dropzone initiale (`ImportDropzoneComponent`)** : accepte `multiple` (sélection et drag-and-drop de plusieurs fichiers en une seule opération), traite les fichiers séquentiellement et agrège les erreurs éventuelles sans bloquer les fichiers valides.
- **Barre supérieure (`App`)** :
  - Sélecteur d'année global (`<select>` ou pilules) visible dès qu'au moins une année est chargée (affiché en badge simple s'il n'y a qu'une année, ou sélecteur interactif dès qu'il y en a plusieurs).
  - Pilules de synthèse pour l'année active (période, lignes, ressources).
  - Actions : bouton **« Ajouter un export »** (`multiple`), bouton **« Sources (N) »** ouvrant le panneau de gestion, bouton **« Vider »**.
- **Panneau « Sources importées » (`SourcesPanelComponent`)** : panneau latéral / modale CSS standard (sans framework utilitaire) listant chaque source triée par date d'export décroissante, affichant : nom de fichier, date d'export formatée + badge d'origine (`Excel` / `Fichier` / `Import`), années couvertes, lignes retenues / total (et badge « Remplacé » si `activeRows === 0`), bouton de suppression individuelle.

## Risks / Trade-offs

- **[Date `core.xml` absente ou incohérente sur certains exports Triskell]** → Fallback transparent sur `file.lastModified`, et affichage explicite de la date + badge d'origine (`Excel` vs `Fichier`) dans le panneau des sources pour permettre à l'utilisateur de diagnostiquer immédiatement l'ordre de priorité.
- **[Export partiel ne contenant qu'une partie des ressources d'un `(dpt, unite, annee, mois)`]** → Par conception, la tranche `(dpt, unite, annee, mois)` suppose que chaque export couvre l'intégralité du couple `(dpt, unite)` pour les mois présents. Ce comportement est documenté dans le panneau des sources via le compteur de lignes remplacées.
- **[Volumétrie IndexedDB avec de nombreux exports historiques]** → `IndexedDB` tolère plusieurs centaines de Mo ; en complément, le panneau des sources signale les exports entièrement remplacés (`activeRows === 0`) afin que l'utilisateur puisse les purger en un clic.
- **[Changement d'année avec un filtre de mois actif]** → Risque d'écran vide si l'utilisateur passe de 2025 (mois 12 sélectionné) à 2026 (données jusqu'en avril) → Mitigation : réinitialisation automatique de `moisFilter` à `null` si le mois n'existe pas dans l'année cible.

## Migration Plan

1. Incrémenter `DB_VERSION` de `1` à `2` dans `TimesheetCacheService` en créant l'object store `sources`.
2. À l'initialisation (`restoreFromCache`), migrer automatiquement l'éventuelle entrée v1 `datasets['current']` vers `sources` puis supprimer `'current'`.
3. En cas de rollback vers l'ancienne version, l'utilisateur recharge simplement son fichier Excel (cache opportuniste local-first, aucune perte de données source).

## Open Questions

Aucune question bloquante restante. Les décisions d'architecture durables (stockage multi-sources + fusion par tranche `(dpt, unite, annee, mois)` + date `core.xml`) seront formalisées dans un nouvel ADR (`adr/0004-...`) à l'étape suivante sans remettre en cause les ADR-0001 à ADR-0003 existants.
