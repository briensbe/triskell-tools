## ADDED Requirements

### Requirement: Espace individuel Développeur avec sélection de ressource
The system SHALL provide a `Mon Espace` view at route `/mon-espace` allowing a developer to select their resource name from the loaded dataset and opportunistically remember that selection in `localStorage` with graceful fallback when storage is cleared or unavailable.

#### Scenario: Sélection et mémorisation de la ressource
- **WHEN** l'utilisateur choisit son nom dans le sélecteur de ressource de `Mon Espace`
- **THEN** tous les KPIs, le calendrier, le graphique et les top contributions sont filtrés sur cette ressource et son nom est mémorisé localement si `localStorage` est disponible

#### Scenario: Dégradation gracieuse en cas de stockage vidé par GPO
- **GIVEN** que `localStorage` est vide ou inaccessible (ou contient une ressource absente du fichier chargé)
- **WHEN** l'utilisateur ouvre `Mon Espace`
- **THEN** le système sélectionne automatiquement la première ressource disponible sans erreur et affiche ses données

### Requirement: Indicateurs personnels et dispersion
The system SHALL display 4 personal KPI cards in `Mon Espace`: total days entered, Build share (`Lot` + `Evolution`), dispersion indicator (count of distinct root activities and tasks worked on outside non-productive time), and count of days requiring attention (`Booked`/`Changed` or `< 1j`).

#### Scenario: Calcul des KPIs individuels sur la période sélectionnée
- **WHEN** une ressource est sélectionnée et un mois (ou l'année entière) est filtré
- **THEN** les 4 cartes KPI affichent les totaux et pourcentages exacts calculés uniquement sur les saisies de cette ressource sur la période active

### Requirement: Calendrier Heatmap mensuel en CSS Grid natif
The system SHALL render a monthly calendar grid (Monday to Sunday) in `Mon Espace` color-coding each day by status (`ok` consolidated 1j, `absence` non-productive, `incomplete` < 1j, `unconsolidated` Booked/Changed, `empty`) and displaying the detailed task breakdown when a day is selected.

#### Scenario: Visualisation mensuelle et consultation du détail d'un jour
- **WHEN** l'utilisateur navigue vers un mois donné dans le calendrier de `Mon Espace` et clique sur un jour saisi
- **THEN** chaque cellule affiche le total du jour avec son code couleur d'état et le panneau de détail liste toutes les tâches, activités racines, durées et statuts saisis ce jour-là

### Requirement: Évolution mensuelle et Top contributions personnelles
The system SHALL display in `Mon Espace` a `chart.js` stacked monthly bar chart of the resource's activity mix and a ranked list of their top contributing projects/tasks for the selected period.

#### Scenario: Consultation de ses principales contributions
- **WHEN** l'utilisateur consulte la section `Mes Top contributions` dans `Mon Espace`
- **THEN** le système présente les activités et tâches classées par volume décroissant de jours saisis (hors absences) avec leur type (`Lot`, `Evolution`, `Maintenance`, `Activité Récurrente`) et leur part en pourcentage
