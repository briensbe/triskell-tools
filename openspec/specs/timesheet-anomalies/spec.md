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
- **WHEN** une ressource a des saisies dans l'export mais aucune sur les semaines filtrées, alors que ces semaines sont dans sa fenêtre de présence
- **THEN** elle figure dans la population et chaque semaine évaluable de la période est en anomalie `INCOMPLETE`

#### Scenario: Ressource entièrement hors présence sur la période
- **WHEN** toutes les semaines filtrées sont hors de la fenêtre de présence d'une ressource
- **THEN** elle figure dans la population, sans anomalie, et n'est visible qu'en affichant toute la population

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
Pour chaque ressource et chaque semaine évaluable, le système SHALL comparer le total saisi (tous statuts et activités, absences et jours fériés compris) à l'attendu : le nombre de jours ouvrés de la semaine compris dans la fenêtre de présence. Une semaine à attendu nul MUST être « hors présence ». Sinon, un total strictement inférieur à l'attendu (tolérance 0,001 j) MUST être marqué `INCOMPLETE`, même à 0 j.

#### Scenario: Semaine complète
- **WHEN** une ressource présente toute la semaine totalise 5 j sur une semaine passée, absences et jours fériés compris
- **THEN** la semaine n'est pas marquée `INCOMPLETE`

#### Scenario: Semaine partiellement saisie
- **WHEN** une ressource présente toute la semaine totalise 3 j sur une semaine passée
- **THEN** la semaine est marquée `INCOMPLETE` avec « 3 j / 5 »

#### Scenario: Semaine sans saisie
- **WHEN** une ressource n'a aucune saisie sur une semaine passée entièrement comprise dans sa fenêtre de présence
- **THEN** la semaine est marquée `INCOMPLETE` avec « 0 j / 5 »

#### Scenario: Semaine d'arrivée
- **WHEN** la première saisie d'une ressource date du mercredi et qu'elle totalise 3 j sur cette semaine
- **THEN** l'attendu est de 3 j et la semaine n'est pas marquée `INCOMPLETE`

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
Le système SHALL afficher une grille avec une ligne par ressource et une colonne par semaine de la période. Chaque cellule indique le total saisi, l'attendu lorsqu'il diffère de 5 j, et l'état (`INCOMPLETE`, `NON_SOUMISE`, cumul, OK, en cours, ignorée, hors présence). Les lignes sont triées par nombre de semaines en anomalie décroissant, puis par nom.

#### Scenario: Tri de la grille
- **WHEN** Bob a 3 semaines en anomalie et Alice 1
- **THEN** Bob apparaît avant Alice

#### Scenario: Semaine hors présence
- **WHEN** une semaine est entièrement hors de la fenêtre de présence d'une ressource
- **THEN** la cellule affiche « Hors présence », grisée, sans badge d'anomalie

### Requirement: Filtres d'affichage de la grille
Par défaut, le système SHALL n'afficher que les ressources ayant au moins une anomalie. Un interrupteur permet d'afficher toute la population. Un filtre par type d'anomalie (toutes, `INCOMPLETE`, `NON_SOUMISE`) et un compteur des ressources en anomalie MUST être disponibles.

#### Scenario: Ressource sans anomalie masquée
- **WHEN** une ressource n'a aucune anomalie sur la période et l'interrupteur est désactivé
- **THEN** elle n'apparaît pas dans la grille

#### Scenario: Filtre par type d'anomalie
- **WHEN** l'utilisateur filtre sur `NON_SOUMISE`
- **THEN** seules les ressources ayant au moins une semaine `NON_SOUMISE` restent affichées

### Requirement: Drill-down par ressource
Le système SHALL permettre de déplier une ressource pour afficher, pour chaque semaine en anomalie, les dates de la semaine, le total saisi sur l'attendu, le détail par jour ouvré (lundi à vendredi : jours saisis et statuts, jours hors présence) et les jours portant une saisie non soumise.

#### Scenario: Ouverture du détail
- **WHEN** l'utilisateur déplie la ligne d'une ressource
- **THEN** le détail jour par jour de chaque semaine en anomalie s'affiche, avec les jours sans saisie mis en évidence et les jours hors présence grisés

### Requirement: Fenêtre de présence par ressource
Le système SHALL calculer pour chaque ressource une fenêtre de présence, à partir de toutes les saisies datées de l'unité courante, toutes années chargées confondues. Elle commence au jour de la première saisie. Elle se termine au jour de la dernière saisie si la ressource est considérée partie, et reste ouverte sinon. Les jours hors de cette fenêtre MUST être traités comme « hors présence » : ils ne sont pas attendus et ne génèrent aucune anomalie.

#### Scenario: Arrivée en cours de période
- **WHEN** la première saisie d'une ressource date du lundi de S37 et que la période filtrée commence en S30
- **THEN** les semaines S30 à S36 sont « hors présence », sans anomalie

#### Scenario: Export ne couvrant que la fin de période
- **WHEN** les saisies d'une unité ne commencent qu'au mardi 1er décembre 2026 (S49)
- **THEN** les semaines antérieures sont « hors présence » et S49 n'attend que 4 j (mardi à vendredi)

#### Scenario: Changement d'identifiant
- **WHEN** une personne a un identifiant Externe actif jusqu'en S40 et un identifiant Interne actif à partir de S40
- **THEN** chaque identifiant n'est évalué que sur sa propre fenêtre de présence

### Requirement: Départ présumé
Le système SHALL présumer qu'une ressource est partie lorsqu'au moins 4 semaines passées consécutives suivent la semaine ISO de sa dernière saisie (y compris une saisie anticipée sur une semaine future). Sa fenêtre de présence se termine alors au jour de cette dernière saisie. La ligne MUST afficher « Départ présumé (dernière saisie S<nn> <année>) ». Sous ce seuil, les semaines sans saisie après la dernière saisie MUST rester évaluées comme des anomalies.

#### Scenario: Départ au-delà du seuil
- **WHEN** la dernière saisie date de S44 et que la dernière semaine passée est S49 (5 semaines vides)
- **THEN** les jours après la dernière saisie sont « hors présence » et la ligne affiche « Départ présumé (dernière saisie S44 2026) »

#### Scenario: Oubli récent sous le seuil
- **WHEN** la dernière saisie date de S47 et que la dernière semaine passée est S49 (2 semaines vides)
- **THEN** S48 et S49 restent en anomalie `INCOMPLETE` et aucun départ n'est présumé

#### Scenario: Seuil atteint exactement
- **WHEN** la dernière saisie date de S45 et que la dernière semaine passée est S49 (4 semaines vides)
- **THEN** la ressource est présumée partie

### Requirement: Départ en fin de mission
Le système SHALL considérer partie, juste après sa dernière saisie et quel que soit le seuil de départ présumé, toute ressource dont le libellé contient « (Fin de mission) » (sans tenir compte de la casse).

#### Scenario: Fin de mission récente
- **WHEN** « Messaoud IKENE (Fin de mission) » a sa dernière saisie le vendredi de S47 et que la dernière semaine passée est S49
- **THEN** S48 et S49 sont « hors présence » et la ligne affiche « Départ présumé (dernière saisie S47 2026) »
