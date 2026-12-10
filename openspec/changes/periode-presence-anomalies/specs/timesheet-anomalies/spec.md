## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Population de référence
Le système SHALL considérer comme population de référence toutes les ressources (identifiées par `id_ressource`, à défaut par le libellé) ayant au moins une saisie dans le périmètre d'unité courant, sur les années civiles couvertes par la période filtrée.

#### Scenario: Ressource sans saisie sur la période filtrée
- **WHEN** une ressource a des saisies dans l'export mais aucune sur les semaines filtrées, alors que ces semaines sont dans sa fenêtre de présence
- **THEN** elle figure dans la population et chaque semaine évaluable de la période est en anomalie `INCOMPLETE`

#### Scenario: Ressource entièrement hors présence sur la période
- **WHEN** toutes les semaines filtrées sont hors de la fenêtre de présence d'une ressource
- **THEN** elle figure dans la population, sans anomalie, et n'est visible qu'en affichant toute la population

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

### Requirement: Grille ressource × semaine
Le système SHALL afficher une grille avec une ligne par ressource et une colonne par semaine de la période. Chaque cellule indique le total saisi, l'attendu lorsqu'il diffère de 5 j, et l'état (`INCOMPLETE`, `NON_SOUMISE`, cumul, OK, en cours, ignorée, hors présence). Les lignes sont triées par nombre de semaines en anomalie décroissant, puis par nom.

#### Scenario: Tri de la grille
- **WHEN** Bob a 3 semaines en anomalie et Alice 1
- **THEN** Bob apparaît avant Alice

#### Scenario: Semaine hors présence
- **WHEN** une semaine est entièrement hors de la fenêtre de présence d'une ressource
- **THEN** la cellule affiche « Hors présence », grisée, sans badge d'anomalie

### Requirement: Drill-down par ressource
Le système SHALL permettre de déplier une ressource pour afficher, pour chaque semaine en anomalie, les dates de la semaine, le total saisi sur l'attendu, le détail par jour ouvré (lundi à vendredi : jours saisis et statuts, jours hors présence) et les jours portant une saisie non soumise.

#### Scenario: Ouverture du détail
- **WHEN** l'utilisateur déplie la ligne d'une ressource
- **THEN** le détail jour par jour de chaque semaine en anomalie s'affiche, avec les jours sans saisie mis en évidence et les jours hors présence grisés
