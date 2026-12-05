# triskell-file-import Specification

## Purpose

TBD - Import côté client de fichiers Excel Triskell (`.xlsm` / `.xlsx`), parsing OpenXML léger de la feuille `$$trk_Temps Passés V2023`, normalisation typée des lignes de temps et mise en cache locale via IndexedDB.

## Requirements

### Requirement: Import de fichier Excel Triskell côté navigateur
The system SHALL allow the user to load a local `.xlsm` or `.xlsx` file via drag-and-drop or a file picker, without uploading any data to a remote server.

#### Scenario: Import réussi d'un export Triskell valide
- **WHEN** l'utilisateur dépose ou sélectionne un fichier `.xlsm` ou `.xlsx` contenant la feuille `$$trk_Temps Passés V2023` avec ses colonnes attendues
- **THEN** le système décompresse et parse le fichier localement, charge l'ensemble des lignes de temps dans le store applicatif et affiche les métadonnées du jeu de données (nom du fichier, nombre de lignes, nombre de ressources uniques, période couverte)

#### Scenario: Fichier au format non supporté
- **WHEN** l'utilisateur sélectionne un fichier dont l'extension n'est ni `.xlsm` ni `.xlsx` (ou un fichier corrompu non-ZIP)
- **THEN** le système rejette le fichier et affiche un message d'erreur explicite sans altérer l'état précédent

#### Scenario: Feuille source ou colonnes obligatoires manquantes
- **WHEN** l'utilisateur charge un fichier Excel ne contenant pas la feuille `$$trk_Temps Passés V2023` ou manquant d'au moins une colonne obligatoire
- **THEN** le système interrompt l'import et affiche un message d'erreur précisant l'élément manquant (nom de feuille ou liste des colonnes manquantes)

### Requirement: Normalisation typée des lignes de temps passés
The system SHALL parse and normalize each row of `$$trk_Temps Passés V2023` into a strictly typed record preserving resource identity, task hierarchy, date, duration in days, and timesheet status.

#### Scenario: Conversion des valeurs numériques et de dates
- **WHEN** une ligne de données est extraite de la feuille source
- **THEN** les champs `Temps saisi (jour)`, `Mois` et `Année` sont convertis en nombres valides, la clé chronologique `tri` (`YYYYMMDD`) et les dates `Date début conso` / `Date fin conso` sont conservées de manière cohérente, et les cellules vides optionnelles (comme `Chantier` ou `Code contribution`) sont normalisées en chaînes vides

#### Scenario: Gestion des grands volumes sans blocage prolongé
- **WHEN** un fichier contenant environ 20 000 lignes de données est importé
- **THEN** le système indique un état de chargement pendant le parsing et restitue le jeu de données complet sans perte de ligne

### Requirement: Cache local de session via IndexedDB
The system SHALL persist the last parsed dataset locally in `IndexedDB` and restore it automatically on page reload, while degrading gracefully if browser storage is cleared or unavailable.

#### Scenario: Restauration automatique après rafraîchissement de la page
- **GIVEN** qu'un fichier Triskell valide a déjà été importé dans la session courante
- **WHEN** l'utilisateur recharge la page
- **THEN** le système restaure automatiquement le jeu de données depuis `IndexedDB` et ouvre directement les vues de synthèse sans redemander le fichier

#### Scenario: Stockage vidé par GPO ou indisponible
- **GIVEN** que `IndexedDB` est vide ou inaccessible sur le poste utilisateur
- **WHEN** l'utilisateur ouvre l'application
- **THEN** le système affiche directement l'écran d'import sans erreur bloquante et permet de travailler entièrement en mémoire vive

#### Scenario: Remplacement ou vidage manuel du fichier chargé
- **GIVEN** qu'un jeu de données est actuellement chargé
- **WHEN** l'utilisateur clique sur l'action de changement de fichier ou de réinitialisation
- **THEN** le système remplace ou vide les données en mémoire et dans `IndexedDB` et met à jour l'interface immédiatement
