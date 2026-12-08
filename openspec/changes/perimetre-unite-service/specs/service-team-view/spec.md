## ADDED Requirements

### Requirement: Page « Mon Service »
The system SHALL provide a `Mon Service` view at route `/mon-service`, reachable from the main navigation, presenting the data of the active unit; when no unit is active, the view SHALL invite the user to choose one and MUST NOT display aggregated data of all units.

#### Scenario: Unité active
- **WHEN** l'utilisateur ouvre `Mon Service` avec `SIDI-Produits Distribution` actif
- **THEN** la page affiche le nom de l'unité, ses KPI et son tableau d'équipe

#### Scenario: Aucune unité active
- **GIVEN** le périmètre « Toutes les unités »
- **WHEN** l'utilisateur ouvre `Mon Service`
- **THEN** la page affiche un message invitant à choisir une unité dans l'en-tête, sans KPI ni tableau

### Requirement: Équipe = ressources de l'unité
The system SHALL define the team of a unit as the set of distinct resources having at least one entry whose `unite` equals that unit, regardless of `Dpt`, and SHALL list a resource appearing in several units in each of those units.

#### Scenario: Équipe d'une unité
- **WHEN** une unité est active
- **THEN** le tableau d'équipe liste chaque ressource ayant au moins une saisie sous cette unité, une seule fois

#### Scenario: Département ignoré
- **GIVEN** des lignes de l'unité dont `Dpt` est vide
- **WHEN** l'équipe est calculée
- **THEN** les ressources de ces lignes sont incluses dans l'équipe

#### Scenario: Ressource présente dans plusieurs unités
- **GIVEN** une ressource avec 10 jours saisis sous l'unité A et 5 jours sous l'unité B
- **WHEN** l'unité A est active
- **THEN** la ressource apparaît avec 10 jours, et lorsque l'unité B est active elle apparaît avec 5 jours, sans double comptage

### Requirement: Tableau d'équipe
The system SHALL display for each team member the resource name, resource type (`Interne`/`Externe`), site, days entered per month and in total over the active year, a completeness indicator and an anomaly count (incomplete days, unconsolidated days), sortable by column and searchable by resource name.

#### Scenario: Colonnes et totaux
- **WHEN** le tableau d'équipe est affiché
- **THEN** chaque ligne présente les jours par mois et le total de la ressource, et une ligne de total d'équipe est affichée en pied de tableau

#### Scenario: Recherche par nom
- **WHEN** l'utilisateur saisit un fragment de nom dans le champ de recherche
- **THEN** seules les ressources dont le nom contient ce fragment (insensible à la casse) restent affichées

### Requirement: KPI du service
The system SHALL display unit-level KPI cards computed on the unit's entries only: team size, total days entered, Build share, external days share and anomaly alerts count, using the same calculation rules as the Dashboard Pilotage.

#### Scenario: KPI cohérents avec le Dashboard
- **WHEN** une unité est active
- **THEN** les KPI de `Mon Service` sont égaux à ceux du Dashboard Pilotage pour le même périmètre et la même année
