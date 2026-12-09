# timesheet-anomalies Specification

## Purpose

TBD - created by archiving change anomalies-saisie-temps. Update Purpose after archive.

## Requirements

### Requirement: Page « Anomalies de saisie »
Le système SHALL proposer une page « Anomalies de saisie » accessible à la route `/anomalies-saisie` et depuis la navigation principale. La page MUST respecter le périmètre d'unité global et utiliser toutes les années chargées, sans appliquer le sélecteur d'année active, afin que les semaines à cheval sur deux années soient complètes.

#### Scenario: Accès depuis la navigation
- **WHEN** l'utilisateur clique sur l'onglet « Anomalies de saisie »
- **THEN** la page `/anomalies-saisie` s'affiche

#### Scenario: Respect du périmètre d'unité
- **WHEN** une unité est sélectionnée dans l'en-tête
- **THEN** seules les ressources et les saisies de cette unité sont prises en compte

#### Scenario: Aucune donnée chargée
- **WHEN** aucune source n'est importée
- **THEN** la page affiche un état vide invitant à importer un export

### Requirement: Population de référence
Le système SHALL considérer comme population de référence toutes les ressources (identifiées par `id_ressource`, à défaut par le libellé) ayant au moins une saisie dans le périmètre d'unité courant, sur les années civiles couvertes par la période filtrée.

#### Scenario: Ressource sans saisie sur la période filtrée
- **WHEN** une ressource a des saisies dans l'export mais aucune sur les semaines filtrées
- **THEN** elle figure dans la population et chaque semaine évaluable de la période est en anomalie `INCOMPLETE`

### Requirement: Option d'exclusion des fins de mission
Le système SHALL proposer une option « Exclure les fins de mission », désactivée par défaut, qui retire de la population les ressources dont le libellé contient « (Fin de mission) », sans tenir compte de la casse.

#### Scenario: Fins de mission incluses par défaut
- **WHEN** la page s'ouvre
- **THEN** les ressources « (Fin de mission) » font partie de la population

#### Scenario: Exclusion des fins de mission à la demande
- **WHEN** l'utilisateur active l'option « Exclure les fins de mission »
- **THEN** les ressources dont le libellé contient « (Fin de mission) » disparaissent de la grille

### Requirement: Filtre par semaine de début et de fin
Le système SHALL permettre de choisir une semaine de début et une semaine de fin (semaines ISO 8601, du lundi au dimanche, libellées « S<nn> <année> » avec les dates du lundi et du vendredi). Par défaut, la période MUST couvrir les 4 semaines précédant la semaine en cours, plus la semaine en cours. Les bornes sont incluses. Si la semaine de début est postérieure à la semaine de fin, le système MUST les permuter.

#### Scenario: Période par défaut
- **WHEN** l'utilisateur ouvre la page le mercredi 9 décembre 2026
- **THEN** la période va de S46 2026 (lundi 9 novembre) à S50 2026 (lundi 7 décembre)

#### Scenario: Semaine à cheval sur deux années
- **WHEN** l'utilisateur sélectionne S53 2026
- **THEN** la semaine regroupe les saisies du lundi 28 décembre 2026 au dimanche 3 janvier 2027

#### Scenario: Bornes inversées
- **WHEN** la semaine de début choisie est postérieure à la semaine de fin
- **THEN** le système évalue la période entre les deux semaines, dans l'ordre chronologique

### Requirement: Détection des semaines incomplètes
Pour chaque ressource et chaque semaine évaluable, le système SHALL calculer le total des jours saisis (somme de `Temps saisi (jour)` de toutes les saisies datées dans la semaine, tous statuts et toutes activités confondus, absences et jours fériés compris). Une semaine dont le total est strictement inférieur à 5 j (tolérance d'arrondi de 0,001 j) MUST être marquée `INCOMPLETE`, y compris lorsque le total vaut 0.

#### Scenario: Semaine complète
- **WHEN** une ressource totalise 5 j sur une semaine passée, absences et jours fériés compris
- **THEN** la semaine n'est pas marquée `INCOMPLETE`

#### Scenario: Semaine partiellement saisie
- **WHEN** une ressource totalise 3 j sur une semaine passée
- **THEN** la semaine est marquée `INCOMPLETE` avec « 3 j / 5 »

#### Scenario: Semaine sans saisie
- **WHEN** une ressource de la population n'a aucune saisie sur une semaine passée
- **THEN** la semaine est marquée `INCOMPLETE` avec « 0 j / 5 »

### Requirement: Détection des semaines non soumises
Le système SHALL marquer `NON_SOUMISE` toute semaine évaluable contenant au moins une saisie dont le statut n'appartient pas aux statuts consolidés (`Submitted`, `Re-Submitted`). Les anomalies `INCOMPLETE` et `NON_SOUMISE` MUST pouvoir se cumuler sur une même semaine.

#### Scenario: Saisie au statut Booked
- **WHEN** une semaine passée contient une saisie au statut `Booked`
- **THEN** la semaine est marquée `NON_SOUMISE`

#### Scenario: Cumul des anomalies
- **WHEN** une semaine passée totalise 2 j, dont une saisie au statut `Changed`
- **THEN** la semaine est marquée à la fois `INCOMPLETE` et `NON_SOUMISE`

### Requirement: Évaluabilité des semaines par rapport à la date du jour
Le système SHALL utiliser la date du jour comme référence. Seules les semaines entièrement passées (dimanche strictement antérieur à la date du jour) MUST être évaluées. La semaine en cours MUST rester affichée mais ne porter aucune anomalie tant que le mois de la date du jour n'est pas terminé. Les semaines postérieures à la semaine en cours MUST être ignorées : elles ne portent aucune anomalie, même partiellement saisies.

#### Scenario: Semaine en cours
- **WHEN** la date du jour est le 9 décembre 2026 et S50 ne totalise que 2 j
- **THEN** S50 est affichée comme « en cours » sans anomalie

#### Scenario: Semaine future partiellement saisie
- **WHEN** une ressource a saisi 1 j sur S51 alors que la date du jour est en S50
- **THEN** S51 ne porte aucune anomalie

### Requirement: Grille ressource × semaine
Le système SHALL afficher une grille avec une ligne par ressource et une colonne par semaine de la période. Chaque cellule indique le total saisi et l'état (`INCOMPLETE`, `NON_SOUMISE`, cumul, OK, en cours, ignorée). Les lignes sont triées par nombre de semaines en anomalie décroissant, puis par nom.

#### Scenario: Tri de la grille
- **WHEN** Bob a 3 semaines en anomalie et Alice 1
- **THEN** Bob apparaît avant Alice

### Requirement: Filtres d'affichage de la grille
Par défaut, le système SHALL n'afficher que les ressources ayant au moins une anomalie. Un interrupteur permet d'afficher toute la population. Un filtre par type d'anomalie (toutes, `INCOMPLETE`, `NON_SOUMISE`) et un compteur des ressources en anomalie MUST être disponibles.

#### Scenario: Ressource sans anomalie masquée
- **WHEN** une ressource n'a aucune anomalie sur la période et l'interrupteur est désactivé
- **THEN** elle n'apparaît pas dans la grille

#### Scenario: Filtre par type d'anomalie
- **WHEN** l'utilisateur filtre sur `NON_SOUMISE`
- **THEN** seules les ressources ayant au moins une semaine `NON_SOUMISE` restent affichées

### Requirement: Drill-down par ressource
Le système SHALL permettre de déplier une ressource pour afficher, pour chaque semaine en anomalie, les dates de la semaine, le total saisi, le détail par jour ouvré (lundi à vendredi : jours saisis et statuts) et les jours portant une saisie non soumise.

#### Scenario: Ouverture du détail
- **WHEN** l'utilisateur déplie la ligne d'une ressource
- **THEN** le détail jour par jour de chaque semaine en anomalie s'affiche, avec les jours sans saisie mis en évidence
