# multi-year-projects Specification

## Purpose

Vue dédiée d'analyse et de comparaison pluri-annuelle des projets et enveloppes Triskell : regroupement canonique par code d'activité racine, filtrage multi-critères, tableau comparatif par année et total, graphique comparatif multi-projets superposable et dépliage détaillé par lots et contributeurs.

## Requirements

### Requirement: Vue dédiée multi-annuelle respectant le périmètre unité
The system SHALL provide a dedicated « Projets pluri-annuels » view accessible via the `/projets-pluriannuels` route and main navigation bar, fed by all loaded years scoped to the active unit (`unitEntriesAllYears`), independently of the global active year selector.

#### Scenario: Consultation multi-annuelle indépendante de l'année active
- **GIVEN** que des exports couvrant `2023`, `2024`, `2025` et `2026` sont chargés et que l'année active du bandeau est `2026`
- **WHEN** l'utilisateur ouvre l'onglet « Projets pluri-annuels »
- **THEN** la vue affiche les données cumulées de `2023` à `2026`, indique clairement la plage d'années couverte et reste insensible aux changements du sélecteur d'année global

#### Scenario: Respect du périmètre unité global
- **GIVEN** que des exports couvrant les unités `Unité A` et `Unité B` sur `2024` et `2025` sont chargés
- **WHEN** l'utilisateur sélectionne `Unité A` dans le sélecteur global d'unité et consulte « Projets pluri-annuels »
- **THEN** seuls les projets et consommés de `Unité A` sont agrégés et affichés

#### Scenario: Dégradation gracieuse lorsqu'une seule année est chargée
- **GIVEN** que seul l'exercice `2026` est chargé dans le store
- **WHEN** l'utilisateur ouvre la vue « Projets pluri-annuels »
- **THEN** la vue affiche un bandeau informatif invitant à importer d'autres années et bascule automatiquement sur l'affichage de tous les projets de l'année chargée plutôt que d'afficher un tableau vide

### Requirement: Regroupement canonique par code activité racine et continuité des libellés
The system SHALL group multi-year project entries by `codeActiviteRacine` (using a deterministic fallback key when the code is empty), display the most recent year's label as the canonical project name, and preserve all distinct historical labels for search and detail inspection.

#### Scenario: Fusion d'un projet renommé entre deux années
- **GIVEN** que le code `2021_102` porte le libellé `"Refonte des sites"` en `2023` (1449 j) et `"Refonte sites Web"` en `2024` (379 j)
- **WHEN** la liste des projets pluri-annuels est construite
- **THEN** une seule ligne apparaît pour `2021_102` avec le libellé canonique `"Refonte sites Web"`, `1449` j en `2023`, `379` j en `2024`, un total de `1828` j, et `"Refonte des sites"` est conservé dans ses libellés historiques

#### Scenario: Recherche correspondant à un ancien libellé
- **GIVEN** que le code `2021_095` a porté le libellé `"PERI 2023 - relevé et PAS"` en `2023` et `"PERI (Intégral)"` en `2024`
- **WHEN** l'utilisateur saisit `"relevé"` dans le champ de recherche
- **THEN** le projet `2021_095` est inclus dans les résultats filtrés

### Requirement: Filtrage multi-critères orienté Projets et Enveloppes
The system SHALL provide filters for free-text search (matching code, canonical label, historical labels, and chantiers), activity categories defaulting to `Lot` and `Evolution` (with optional toggles for `Maintenance`, `Activité Récurrente`, and `Activité Non Productive`), multi-year scope (`Pluri-annuels >= 2 ans` by default vs `Tous`), lifecycle state (`Tous`, `Actifs dernière année`, `Terminés`), resource site, resource type, and timesheet status mode.

#### Scenario: Filtrage par défaut sur Projets (Lot) et Enveloppes (Évolution) pluri-annuels
- **GIVEN** un jeu multi-années contenant des activités `Lot`, `Evolution`, `Maintenance`, `Activité Récurrente` et `Activité Non Productive`, certaines sur 1 an et d'autres sur 2 ans ou plus
- **WHEN** l'utilisateur ouvre la vue « Projets pluri-annuels » sans modifier les filtres
- **THEN** seules les activités de nature `Lot` ou `Evolution` actives sur au moins 2 années distinctes sont affichées

#### Scenario: Activation optionnelle des autres natures d'activité
- **GIVEN** que la vue est ouverte avec ses filtres par défaut
- **WHEN** l'utilisateur active le filtre `Maintenance`
- **THEN** les activités pluri-annuelles de nature `Maintenance` (ex. `MAIN_TEC`) s'ajoutent à la liste et aux totaux recalculés

#### Scenario: Filtrage par état du cycle de vie
- **GIVEN** que les années `2023` à `2026` sont chargées, que le projet A a des jours en `2024` et `2025` (0 j en `2026`) et que le projet B a des jours en `2025` et `2026`
- **WHEN** l'utilisateur sélectionne l'état `Terminés`
- **THEN** le projet A est affiché et le projet B est masqué

### Requirement: Tableau comparatif annuel, totaux et tri multi-colonnes
The system SHALL render a sortable multi-year table with one dynamic column per loaded year, a project total column, an evolution indicator between the project's two most recent active years, a toggle between days (`JH`) and row share (`%`), visual intensity cues per year cell, and a footer row summing the filtered projects for each year and overall.

#### Scenario: Comparaison annuelle et réconciliation des totaux
- **GIVEN** deux projets filtrés P1 (`2024: 100 j`, `2025: 200 j`) et P2 (`2024: 50 j`, `2025: 150 j`)
- **WHEN** le tableau est affiché en mode `JH`
- **THEN** P1 affiche `100`, `200` et un total de `300`, P2 affiche `50`, `150` et un total de `200`, et la ligne de total filtré affiche `150` pour `2024`, `350` pour `2025` et `500` au total

#### Scenario: Bascule d'affichage en pourcentage du projet
- **GIVEN** le projet P1 (`2024: 100 j`, `2025: 300 j`, total `400 j`)
- **WHEN** l'utilisateur bascule l'affichage en `% du projet`
- **THEN** les cellules annuelles de P1 affichent `25,0 %` pour `2024` et `75,0 %` pour `2025` tout en conservant le total en jours (`400`)

#### Scenario: Tri sur une année spécifique ou sur le total
- **GIVEN** plusieurs projets affichés dans le tableau
- **WHEN** l'utilisateur clique sur l'en-tête de la colonne `2024`
- **THEN** les projets sont triés par ordre décroissant de jours consommés en `2024` (et un second clic inverse l'ordre en croissant)

### Requirement: Graphique comparatif multi-projets superposable
The system SHALL provide an interactive multi-year comparison chart supporting grouped bars, line trajectories, and stacked bars, allowing the user to select between 1 and 8 projects from the table to compare them side by side, and automatically displaying the Top 5 filtered projects when no project is manually selected.

#### Scenario: Affichage automatique du Top 5 sans sélection manuelle
- **GIVEN** une liste filtrée contenant 20 projets et aucune case cochée
- **WHEN** la vue est affichée
- **THEN** le graphique comparatif trace automatiquement les 5 projets les plus consommateurs (par total cumulé décroissant) et indique qu'il s'agit du Top 5 automatique

#### Scenario: Superposition de projets sélectionnés manuellement
- **GIVEN** que l'utilisateur coche les projets `2021_102` et `2024_001` dans le tableau
- **WHEN** le graphique se met à jour
- **THEN** seules les séries de `2021_102` et `2024_001` sont superposées année par année sur le graphique, avec des pastilles amovibles permettant de retirer un projet ou de vider la sélection

#### Scenario: Plafonnement de la sélection à 8 projets
- **GIVEN** que 8 projets sont déjà cochés pour la comparaison
- **WHEN** l'utilisateur tente de cocher un 9e projet
- **THEN** la sélection reste plafonnée à 8 projets et un message discret informe l'utilisateur de la limite

#### Scenario: Changement de mode de représentation graphique
- **GIVEN** que le graphique comparatif affiche 3 projets en barres groupées
- **WHEN** l'utilisateur sélectionne le mode « Courbes » puis « Barres empilées »
- **THEN** le graphique se redessine respectivement en courbes superposées puis en barres empilées par année

### Requirement: Dépliage détaillé d'un projet (lots, chantiers, contributeurs et historique)
The system SHALL allow expanding any project row inline to inspect its historical labels (when renamed), its annual breakdown by direct parent (`libelleParentDirect`) / chantier, and its top contributors with internal/external type, annual days, total days, and share of the project.

#### Scenario: Dépliage d'un projet pour inspecter lots et contributeurs
- **GIVEN** un projet pluri-annuel comportant plusieurs parents directs et plusieurs collaborateurs sur `2024` et `2025`
- **WHEN** l'utilisateur clique sur le bouton de dépliage de la ligne projet
- **THEN** un panneau détaillé s'ouvre sous la ligne affichant ses anciens libellés (s'il y en a), la ventilation annuelle de ses lots/chantiers et le tableau de ses principaux contributeurs triés par charge décroissante
