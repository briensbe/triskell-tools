## ADDED Requirements

### Requirement: Mode Focus (drill-down) sur une activité racine avec fil d'Ariane
The system SHALL allow entering a dedicated Focus mode on any root activity from the « Projets pluri-annuels » table (via an action button on the row and in the inline detail panel), displaying a breadcrumb (`← Tous les projets / <Code> — <Libellé>`) that returns to the global project list while preserving its filters, sort order, and manual project selection.

#### Scenario: Entrée en mode Focus et retour avec conservation de l'état
- **GIVEN** que l'utilisateur a filtré la liste des projets pluri-annuels par recherche `"Sécurité"` et coché 2 projets
- **WHEN** l'utilisateur clique sur `Analyser →` sur la ligne `EVOL_SCE`, puis clique sur `← Tous les projets` dans le fil d'Ariane
- **THEN** la vue bascule d'abord sur le détail graphique et tabulaire d'`EVOL_SCE`, puis revient à la liste globale en conservant la recherche `"Sécurité"` et les 2 projets cochés

### Requirement: Double axe d'analyse Lots / Parents directs et Contributeurs en mode Focus
The system SHALL provide an axis switcher inside Focus mode between `Lots / Parents directs` (default) and `Contributeurs`, displaying the item count for each axis and updating both the chart and the complete sortable table accordingly.

#### Scenario: Bascule entre Lots et Contributeurs dans le Focus
- **GIVEN** que l'utilisateur est en mode Focus sur une activité racine comportant 21 lots et 18 contributeurs
- **WHEN** l'utilisateur bascule l'axe de `Lots / Parents directs (21)` vers `Contributeurs (18)`
- **THEN** le graphique et le tableau affichent les 18 contributeurs triés par charge décroissante avec leurs jours par année, leur total et leur part de l'activité, et la sélection manuelle de lots précédente est réinitialisée

### Requirement: Filtres locaux du mode Focus pilotant tableau et graphique
The system SHALL provide local Focus filters for free-text search (matching lot label/code/chantier or contributor name/type/site), lifecycle state (`Tous`, `Actifs dernière année`, `Terminés`), and chantier (when the focused activity spans multiple chantiers), and SHALL update both the table and the automatic Top 5 chart series immediately.

#### Scenario: Filtrage thématique de lots pilotant le graphique
- **GIVEN** que l'utilisateur est en mode Focus sur `EVOL_SCE` contenant des lots `"Obsolescence SOLR"`, `"Obsolescence Angular"` et `"Audit pentest"`
- **WHEN** l'utilisateur saisit `"Obsolescence"` dans la recherche locale du Focus
- **THEN** seuls les lots contenant `"Obsolescence"` apparaissent dans le tableau et alimentent automatiquement le Top 5 du graphique

### Requirement: Graphique comparatif du Focus avec option « Autres » en barres empilées
The system SHALL display an interactive comparison chart in Focus mode supporting `Barres empilées` (default), `Barres groupées`, and `Courbes`, with automatic Top 5 or manual selection of up to 8 items via checkboxes, and an `Inclure « Autres »` option in stacked bar mode summing all remaining filtered items into a neutral series so the stacked height matches 100 % of the filtered annual total.

#### Scenario: Visualisation complète en barres empilées avec tranche « Autres »
- **GIVEN** que l'utilisateur est en mode Focus sur une activité comptant 21 lots filtrés, sans sélection manuelle, en mode `Barres empilées` avec `Inclure « Autres »` actif
- **WHEN** le graphique est rendu
- **THEN** il affiche les 5 principaux lots plus une série neutre `Autres (16 lots)` dont la somme empilée par année est égale au total annuel filtré de l'activité

#### Scenario: Comparaison manuelle de lots spécifiques en courbes
- **GIVEN** que l'utilisateur coche 3 lots dans le tableau du Focus et choisit le mode `Courbes`
- **WHEN** le graphique se met à jour
- **THEN** seules les 3 courbes des lots cochés sont tracées année par année (sans série « Autres »)

### Requirement: Tableau complet triable des éléments en mode Focus
The system SHALL render all filtered lots or contributors in Focus mode (without the 12-row inline preview cap) with sortable columns (name, active years, each year, evolution, share of activity, total), a `JH` / `%` toggle, visual intensity cues, fixed 2-decimal formatting for days, and a footer row summing the filtered items per year and overall.

#### Scenario: Affichage intégral et réconciliation des totaux en mode Focus
- **GIVEN** une activité racine contenant 21 lots filtrés
- **WHEN** l'utilisateur consulte le tableau du mode Focus
- **THEN** les 21 lots sont affichés et triables sur chaque colonne, et la ligne de total filtré correspond à la somme exacte des 21 lots pour chaque année et au total
