# timesheet-summary-views Specification

## Purpose

TBD - Consultation interactive des 4 vues de synthèse reproduisant les tableaux croisés dynamiques du classeur Excel Triskell (`Synthèse_Feuille_De_Temps`, `CDG_Suivi_ESN`, `Synthèse ressource`, `Synthèse site`).

## Requirements

### Requirement: Navigation entre les 4 vues de synthèse
The system SHALL provide tab or route navigation allowing the user to switch seamlessly between the 4 summary views once a dataset is loaded: `Synthèse Feuille de Temps`, `CDG Suivi ESN`, `Synthèse Ressource`, and `Synthèse Site`.

#### Scenario: Changement de vue sur un jeu de données chargé
- **GIVEN** qu'un fichier Triskell valide est chargé
- **WHEN** l'utilisateur sélectionne l'une des 4 vues dans la barre de navigation
- **THEN** la vue correspondante s'affiche immédiatement à partir du jeu de données en mémoire sans re-parser le fichier

### Requirement: Vue Synthèse Feuille de Temps hiérarchique et repliable
The system SHALL render the `Synthèse Feuille de Temps` view as an expandable tree grouped by `Unité > Activité racine > Libellé parent direct > Libellé contribution > Ressource > Tâche` crossed by consumption dates, collapsed to the `Unité` level by default.

#### Scenario: État initial replié au niveau Unité
- **WHEN** l'utilisateur ouvre la vue `Synthèse Feuille de Temps`
- **THEN** seules les lignes de niveau `Unité` sont affichées par défaut (repliées) avec leurs totaux agrégés, et un avertissement rappelle que seuls les statuts `Submitted` et `Re-Submitted` sont consolidés sur les niveaux parents

#### Scenario: Dépliage progressif de l'arborescence
- **WHEN** l'utilisateur clique sur un nœud replié (par exemple une `Unité` ou une `Activité racine`)
- **THEN** le système affiche ses enfants directs avec leurs sommes de temps saisis par date et leur total général, et permet également de tout déplier ou tout replier

#### Scenario: Filtrage par statut de feuille de temps et par mois
- **WHEN** l'utilisateur filtre la vue par statut (`Submitted`, `Re-Submitted`, `Booked`, `Changed` ou `Tous`) et/ou sélectionne un mois spécifique
- **THEN** les colonnes de dates affichées et les sommes agrégées de tous les niveaux hiérarchiques sont recalculées en temps réel selon les filtres actifs

### Requirement: Vue CDG Suivi ESN et calcul des ETP
The system SHALL render the `CDG Suivi ESN` view showing monthly days entered by `Dpt > Unité` and their equivalent FTE (`Nb d'ETP ESN`) calculated by dividing entered days by 206.

#### Scenario: Affichage par défaut des ressources Externes
- **WHEN** l'utilisateur ouvre la vue `CDG Suivi ESN`
- **THEN** le système filtre par défaut sur `Type de ressource = Externe` en excluant la tâche `Jours fériés`, affiche le tableau mensuel (mois 1 à 12 + total général) des jours saisis par `Dpt > Unité`, et affiche le second tableau convertissant chaque valeur en ETP (`jours / 206`)

#### Scenario: Ajustement des filtres CDG
- **WHEN** l'utilisateur modifie le filtre `Ressource`, `Type de ressource` ou `Activité racine` dans la vue `CDG Suivi ESN`
- **THEN** les deux tableaux (jours saisis et ETP ESN) sont recalculés immédiatement

### Requirement: Vue Synthèse Ressource par mois et par statut
The system SHALL render the `Synthèse Ressource` view grouping entered days by `Unité > Ressource` in rows and by `Mois > Statut feuille de temps` in columns, with monthly subtotals and a grand total.

#### Scenario: Consultation de la complétude mensuelle par ressource
- **WHEN** l'utilisateur ouvre la vue `Synthèse Ressource`
- **THEN** chaque ressource est affichée sous son `Unité` avec, pour chaque mois présent, le détail par statut (`Submitted`, `Re-Submitted`, `Booked`, `Changed`), le sous-total mensuel et le total général annuel, accompagné du rappel sur la consolidation des statuts `Submitted` et `Re-Submitted`

#### Scenario: Filtrage des ressources
- **WHEN** l'utilisateur saisit un terme de recherche ou filtre par type de ressource (`Interne` / `Externe`) ou site (`Annecy` / `Mer`)
- **THEN** le tableau met à jour dynamiquement la liste des ressources affichées et recalcule la ligne `Total général`

### Requirement: Vue Synthèse Site par portefeuille et par mois
The system SHALL render the `Synthèse Site` view grouping entered days by `Unité > Code activité racine > Activité racine > Code parent direct > Libellé parent direct > Type parent direct` in rows and by `Mois` (1 à 12) + `Total général` in columns.

#### Scenario: Consultation mensuelle du consommé par activité et parent direct
- **WHEN** l'utilisateur ouvre la vue `Synthèse Site`
- **THEN** le système affiche la répartition mensuelle des temps saisis pour chaque combinaison activité racine / parent direct avec son type (`Lot`, `Evolution`, `Maintenance`, `Activité Récurrente`, `Activité Non Productive`) et les totaux par colonne et par ligne

#### Scenario: Filtrage par type de parent direct ou recherche textuelle
- **WHEN** l'utilisateur filtre sur un ou plusieurs types de parent direct (par exemple `Lot` et `Evolution`) ou saisit un code/libellé dans le champ de recherche
- **THEN** seules les lignes correspondantes sont affichées et la ligne `Total général` reflète exactement la somme des lignes filtrées
