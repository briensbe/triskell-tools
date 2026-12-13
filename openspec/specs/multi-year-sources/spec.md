# multi-year-sources Specification

## Purpose

Cumul multi-exports Triskell, fusion déterministe par tranche `(dpt, unite, annee, mois)` selon la date d'export, gestion transparente des fichiers sources chargés et sélection globale d'année active pour les vues annuelles.

## Requirements

### Requirement: Fusion déterministe par tranche logique selon la date d'export
The system SHALL merge all imported sources chronologically from oldest to newest export date (using import timestamp as tie-breaker), replacing existing rows by logical partition `(dpt, unite, annee, mois)` so that newer exports cleanly supersede older snapshots of the same scope without leaving ghost rows.

#### Scenario: Cumul de deux années distinctes
- **GIVEN** qu'un export couvrant l'année `2025` est déjà chargé
- **WHEN** l'utilisateur ajoute un export couvrant l'année `2026`
- **THEN** le jeu de données fusionné (`allEntries`) contient l'intégralité des lignes de `2025` et de `2026` sans perte ni duplication

#### Scenario: Mise à jour d'une année en cours sans lignes fantômes
- **GIVEN** qu'un export daté de mars 2026 contient pour `(Dpt A, Unité 1, 2026, Mois 1)` une ligne sur la tâche X
- **WHEN** l'utilisateur ajoute un export daté d'avril 2026 contenant pour `(Dpt A, Unité 1, 2026, Mois 1)` uniquement la tâche Y (la tâche X ayant été supprimée dans Triskell)
- **THEN** l'export d'avril remplace intégralement la tranche `(Dpt A, Unité 1, 2026, Mois 1)`, la tâche X n'apparaît plus dans les données fusionnées et seule la tâche Y est conservée

#### Scenario: Import d'un export plus ancien après un export plus récent
- **GIVEN** qu'un export daté d'avril 2026 (couvrant les mois 1 à 4) est déjà chargé
- **WHEN** l'utilisateur importe un export daté de mars 2026 (couvrant les mois 1 à 3)
- **THEN** les tranches déjà couvertes par l'export plus récent d'avril 2026 restent prioritaires et ne sont pas écrasées par l'export de mars

#### Scenario: Cumul de deux unités différentes sur la même année et le même mois
- **GIVEN** qu'un export couvrant `(Dpt A, Unité 1, 2026, Mois 1)` est chargé
- **WHEN** l'utilisateur ajoute un export plus récent couvrant `(Dpt A, Unité 2, 2026, Mois 1)`
- **THEN** les deux tranches étant distinctes, les données d'`Unité 1` et d'`Unité 2` sont toutes les deux conservées dans le jeu fusionné

#### Scenario: Ré-import d'un fichier identique
- **GIVEN** qu'une source portant le même nom de fichier, la même date d'export et le même nombre de lignes est déjà chargée
- **WHEN** l'utilisateur réimporte ce même fichier
- **THEN** le système met à jour l'entrée existante au lieu de créer un doublon dans la liste des sources

### Requirement: Panneau de gestion transparente des sources importées
The system SHALL provide a sources management panel displaying every loaded file with its export date, date origin, covered years, active vs overridden row counts, and allowing the user to add new exports, delete any individual source, or clear all sources.

#### Scenario: Inspection des sources et de leur contribution effective
- **GIVEN** que deux exports ont été importés avec un chevauchement partiel
- **WHEN** l'utilisateur ouvre le panneau « Sources importées »
- **THEN** chaque source affiche son nom de fichier, sa date d'export, l'origine de cette date (`Excel` ou `Fichier`), les années couvertes, ainsi que le nombre de lignes retenues et le nombre de lignes remplacées par un export plus récent

#### Scenario: Suppression d'une source récente restaurant les données antérieures
- **GIVEN** qu'un export de mars 2026 et un export d'avril 2026 sont chargés
- **WHEN** l'utilisateur supprime l'export d'avril 2026 depuis le panneau des sources
- **THEN** la fusion est immédiatement recalculée et les tranches de l'export de mars 2026 redeviennent actives dans l'application

### Requirement: Sélecteur d'année global et isolation annuelle des vues existantes
The system SHALL expose a global active year selector in the application header defaulting to the most recent available year, SHALL scope the 6 existing views to the active year so monthly aggregations remain accurate, and SHALL expose the complete multi-year merged dataset in the store for future comparative views.

#### Scenario: Sélection automatique de l'année la plus récente
- **GIVEN** que des exports couvrant `2024`, `2025` et `2026` sont chargés
- **WHEN** l'utilisateur accède aux vues de synthèse ou au tableau de bord
- **THEN** l'année active par défaut est `2026` et seules les lignes de `2026` alimentent les 6 vues existantes, tandis que `allEntries` conserve `2024`, `2025` et `2026`

#### Scenario: Changement d'année active et cohérence des filtres de vues
- **GIVEN** que l'utilisateur consulte une vue filtrée sur le mois `11` de l'année `2025`
- **WHEN** l'utilisateur sélectionne l'année `2026` (qui ne contient des données que pour les mois `1` à `4`) dans le sélecteur global
- **THEN** les 6 vues se mettent à jour sur `2026`, le filtre de mois invalide est réinitialisé à « Toute l'année » et le calendrier de `Mon Espace` se cale automatiquement sur `2026`

#### Scenario: Bascule automatique si l'année active est supprimée
- **GIVEN** que `2025` et `2026` sont chargées et que l'année active est `2026`
- **WHEN** l'utilisateur supprime la seule source contenant `2026`
- **THEN** l'année active bascule automatiquement sur `2025`

### Requirement: Enrichissement inter-sources du site de ressource manquant
The system SHALL enrich merged timesheet entries whose `siteRessource` is empty (`""`) by resolving the resource's site from all loaded sources sorted chronologically by export date, independently of the order in which files were imported, without mutating the raw persisted sources.

#### Scenario: Résolution du site lorsque l'export sans site est importé avant l'export avec site
- **GIVEN** qu'un export `2023` dépourvu de la colonne `Site de la ressource` est déjà chargé pour la ressource `R42` (`Alice Martin`)
- **WHEN** l'utilisateur importe ensuite un export `2025` contenant la ressource `R42` avec `siteRessource = "Annecy"`
- **THEN** les lignes fusionnées de `2023` pour `R42` reçoivent `siteRessource = "Annecy"`, sans modifier les entrées brutes de la source `2023`

#### Scenario: Résolution du site lorsque l'export sans site est importé après l'export avec site
- **GIVEN** qu'un export `2025` contenant la ressource `R42` avec `siteRessource = "Annecy"` est déjà chargé
- **WHEN** l'utilisateur importe ensuite un export `2023` dépourvu de la colonne `Site de la ressource` pour `R42`
- **THEN** les lignes fusionnées de `2023` pour `R42` reçoivent `siteRessource = "Annecy"`, produisant un résultat strictement identique quel que soit l'ordre d'import

#### Scenario: Priorité au site le plus récent en cas de changement de site
- **GIVEN** qu'un export daté de `2024` indique `siteRessource = "Lyon"` pour la ressource `R42` et qu'un export daté de `2026` indique `siteRessource = "Annecy"` pour `R42`
- **WHEN** la fusion est calculée avec un export `2023` sans site pour `R42`
- **THEN** les lignes de `2023` sans site reçoivent `siteRessource = "Annecy"` (valeur issue de l'export le plus récent), tandis que les lignes de `2024` conservent leur valeur explicite `"Lyon"`

#### Scenario: Repli par nom de ressource si l'identifiant ne correspond pas
- **GIVEN** qu'une ligne sans site possède un `idRessource` vide ou absent des autres sources mais porte le nom `ressource = "Alice Martin"`, et qu'une autre source contient `ressource = "Alice Martin"` avec `siteRessource = "Mer"`
- **WHEN** la fusion est calculée
- **THEN** la ligne sans site reçoit `siteRessource = "Mer"` via la correspondance de repli sur le nom normalisé de la ressource

#### Scenario: Conservation de la chaîne vide et affichage de repli lorsqu'aucune source ne connaît le site
- **GIVEN** qu'aucune source chargée ne renseigne de site pour la ressource `R99`
- **WHEN** la fusion est calculée et affichée dans les vues
- **THEN** les lignes fusionnées de `R99` conservent `siteRessource = ""`, et les vues affichent un rendu propre sans séparateur orphelin

#### Scenario: Réversibilité lors de la suppression de la source porteuse du site
- **GIVEN** que les lignes `2023` de `R42` étaient enrichies avec `"Annecy"` grâce à l'export `2025`
- **WHEN** l'utilisateur supprime l'export `2025` depuis le panneau des sources
- **THEN** la fusion recalculée restitue `siteRessource = ""` sur les lignes `2023` de `R42`
