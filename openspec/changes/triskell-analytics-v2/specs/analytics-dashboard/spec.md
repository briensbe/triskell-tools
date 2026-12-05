## ADDED Requirements

### Requirement: Dashboard Pilotage comme vue par défaut
The system SHALL display the `Dashboard Pilotage` view at route `/dashboard` as the default view once a Triskell dataset is loaded, while keeping all 4 V1 summary tabs accessible from the navigation bar.

#### Scenario: Ouverture directe sur le Dashboard Pilotage
- **GIVEN** qu'un fichier Triskell valide vient d'être importé ou restauré depuis le cache
- **WHEN** l'application affiche l'espace principal
- **THEN** l'onglet `Dashboard Pilotage` est actif par défaut et affiche les indicateurs calculés sur le jeu de données courant

### Requirement: Filtres analytiques du Dashboard Pilotage
The system SHALL provide interactive filters on `Dashboard Pilotage` for period (full year or specific month), resource site, resource type (`Interne` / `Externe`), and timesheet status (`Consolidés uniquement` vs `Tous`), recalculating all KPIs, charts, and anomalies in real time.

#### Scenario: Filtrage combiné par site et type de ressource
- **WHEN** l'utilisateur sélectionne le site `Annecy` et le type `Externe` dans la barre de filtres du Dashboard
- **THEN** l'ensemble des cartes KPI, des 4 graphiques et du radar d'anomalies se mettent à jour pour refléter uniquement les lignes correspondantes

#### Scenario: Bascule entre statuts consolidés et tous les statuts
- **WHEN** l'utilisateur active le filtre `Consolidés (Submitted + Re-Submitted)`
- **THEN** les KPIs de volume et les graphiques excluent les saisies `Booked` et `Changed`, tout en conservant la visibilité des alertes de conformité sur la période sélectionnée

### Requirement: Cartes KPI et graphiques Chart.js de pilotage
The system SHALL render 4 summary KPI cards and 4 interactive `chart.js` charts on `Dashboard Pilotage`: monthly stacked activity evolution, global activity mix doughnut, Top 10 consumers horizontal bar chart with an `Activité racine` / `Chantier` toggle, and monthly `Interne` vs `Externe` breakdown.

#### Scenario: Affichage des 4 indicateurs clés
- **WHEN** le Dashboard Pilotage est affiché sur un jeu de données chargé
- **THEN** le système affiche 4 cartes KPI indiquant le total des jours productifs/récurrents, le ratio Build (`Lot` + `Evolution`) vs Run/Récurrent, la part Externe en pourcentage et en ETP (base 206 jours), ainsi que le nombre d'alertes de conformité (`Booked`/`Changed` et jours incomplets)

#### Scenario: Bascule du Top 10 entre Activité racine et Chantier
- **WHEN** l'utilisateur clique sur la bascule `Chantier` du graphique Top 10 consommateurs
- **THEN** le graphique en barres horizontales remplace le classement par `Activité racine` par le classement des 10 `Chantier` les plus consommateurs en jours (hors `Activité Non Productive`)

### Requirement: Radar Conformité et Anomalies
The system SHALL detect and display in a dedicated table on `Dashboard Pilotage` all resources presenting unconsolidated timesheet entries (`Booked` or `Changed`) or incomplete/overbooked working days (`total < 1j` or `total > 1j`).

#### Scenario: Détection des ressources avec anomalies
- **GIVEN** un jeu de données contenant des lignes en statut `Booked`/`Changed` ou des journées dont le total par ressource est inférieur à 1 jour
- **WHEN** l'utilisateur consulte la section `Radar Conformité & Anomalies`
- **THEN** chaque ressource concernée apparaît avec le volume de jours non consolidés, le nombre de journées incomplètes (`< 1 j`) et le nombre de journées en sur-saisie (`> 1 j`)
