## MODIFIED Requirements

### Requirement: Import de fichier Excel Triskell côté navigateur
The system SHALL allow the user to load one or more local `.xlsm` or `.xlsx` files via drag-and-drop or a file picker, cumulatively without uploading any data to a remote server, and SHALL extract each workbook's export timestamp.

#### Scenario: Import réussi d'un export Triskell valide
- **WHEN** l'utilisateur dépose ou sélectionne un fichier `.xlsm` ou `.xlsx` contenant la feuille `$$trk_Temps Passés V2023` (ou une variante préfixée par `$$trk_Temps Passés`) avec ses colonnes obligatoires
- **THEN** le système décompresse et parse le fichier localement, ajoute la source au store applicatif, recalcule la fusion et affiche les métadonnées du jeu de données actif (période couverte, nombre de lignes, nombre de ressources uniques, nombre de sources)

#### Scenario: Import réussi d'un export Triskell sans la colonne Site de la ressource
- **WHEN** l'utilisateur dépose ou sélectionne un fichier `.xlsm` ou `.xlsx` (par exemple une feuille `$$trk_Temps Passés V2023_2`) contenant toutes les colonnes obligatoires mais dépourvu de la colonne `Site de la ressource`
- **THEN** le système accepte le fichier sans erreur, normalise le champ `siteRessource` de chaque ligne en chaîne vide `""`, ajoute la source au store applicatif et recalcule la fusion

#### Scenario: Import cumulatif de plusieurs exports Triskell en une opération
- **WHEN** l'utilisateur dépose ou sélectionne simultanément plusieurs fichiers `.xlsm` ou `.xlsx` valides
- **THEN** le système parse chaque fichier localement, cumule toutes les sources valides dans le store applicatif et recalcule la fusion complète

#### Scenario: Extraction de la date d'export depuis les métadonnées Excel avec fallback
- **WHEN** un fichier `.xlsm` ou `.xlsx` est parsé
- **THEN** le système lit la date d'export depuis `docProps/core.xml` (`dcterms:modified`, puis `dcterms:created`) avec l'origine `excel` ; si aucune date valide n'est présente dans `core.xml`, le système se replie sur `file.lastModified` avec l'origine `file`

#### Scenario: Fichier au format non supporté
- **WHEN** l'utilisateur sélectionne un fichier dont l'extension n'est ni `.xlsm` ni `.xlsx` (ou un fichier corrompu non-ZIP)
- **THEN** le système rejette ce fichier et affiche un message d'erreur explicite sans altérer les sources déjà chargées ni bloquer l'import des autres fichiers valides du lot

#### Scenario: Feuille source ou colonnes obligatoires manquantes
- **WHEN** l'utilisateur charge un fichier Excel ne contenant pas la feuille `$$trk_Temps Passés V2023` (ni une variante préfixée par `$$trk_Temps Passés`) ou manquant d'au moins une colonne obligatoire (hors colonnes optionnelles telles que `Site de la ressource`)
- **THEN** le système rejette ce fichier et affiche un message d'erreur précisant l'élément manquant (nom de feuille ou liste des colonnes manquantes) sans altérer les sources existantes

### Requirement: Normalisation typée des lignes de temps passés
The system SHALL parse and normalize each row of `$$trk_Temps Passés V2023` into a strictly typed record preserving resource identity, task hierarchy, date, duration in days, and timesheet status.

#### Scenario: Conversion des valeurs numériques et de dates
- **WHEN** une ligne de données est extraite de la feuille source
- **THEN** les champs `Temps saisi (jour)`, `Mois` et `Année` sont convertis en nombres valides, la clé chronologique `tri` (`YYYYMMDD`) et les dates `Date début conso` / `Date fin conso` sont conservées de manière cohérente, et les cellules vides ou colonnes optionnelles absentes (comme `Chantier`, `Code contribution` ou `Site de la ressource`) sont normalisées en chaînes vides `""`

#### Scenario: Gestion des grands volumes sans blocage prolongé
- **WHEN** un fichier contenant environ 20 000 lignes de données est importé
- **THEN** le système indique un état de chargement pendant le parsing et restitue le jeu de données complet sans perte de ligne
