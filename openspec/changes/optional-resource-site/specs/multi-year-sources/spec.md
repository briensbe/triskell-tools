## ADDED Requirements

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
