# activity-explorer Specification

## Purpose

TBD - créée lors de l'archivage du changement `explorateur-activites`. Mettre à jour le `Purpose` si besoin après archivage.

## Requirements

### Requirement: Pont de drill-down depuis le Top 10 consommateurs
Le système SHALL rendre interactive la carte « Top 10 consommateurs (hors absences) » du `Dashboard Pilotage` : un clic sur une barre du graphique MUST naviguer vers `/explorateur-activites` sur l'`Activité racine` ou le `Chantier` cliqué, le tableau dépliable SHALL proposer un lien `Explorer ↗` par ligne, et l'en-tête SHALL exposer `Explorer tout ↗` pour ouvrir la vue globale.

#### Scenario: Clic sur une barre du Top 10 en mode Activité racine
- **GIVEN** le `Dashboard Pilotage` filtré sur le site `Annecy`, le mois `3` et la dimension `Activité racine`
- **WHEN** l'utilisateur clique sur la barre correspondant à l'activité racine `Migration Core`
- **THEN** l'application navigue vers `/explorateur-activites` en mode `drilldown` avec `dim=activiteRacine`, `val=Migration Core`, `site=Annecy` et `mois=3`

#### Scenario: Navigation clavier depuis le tableau du Top 10
- **GIVEN** le tableau dépliable « Données en tableau » du Top 10 ouvert en mode `Chantier`
- **WHEN** l'utilisateur active le lien `Explorer ↗` sur la ligne du chantier `Distribution`
- **THEN** l'application navigue vers `/explorateur-activites` pré-positionné sur le chantier `Distribution` avec les filtres actifs du Dashboard

#### Scenario: Ouverture globale au-delà du Top 10
- **WHEN** l'utilisateur clique sur `Explorer tout ↗` dans l'en-tête de la carte Top 10 consommateurs
- **THEN** l'application ouvre `/explorateur-activites` à la racine en conservant les filtres courants (`mois`, `site`, `type`, `statut`, `excludeNp`)

### Requirement: Vue dédiée « Explorateur d'activités » et filtres synchronisés
Le système SHALL fournir la vue `Explorateur d'activités` à la route `/explorateur-activites`, accessible depuis la navigation principale, consommant exclusivement `TimesheetStore.scopedEntries()`, avec une barre de filtres alignée sur le Dashboard (`Période`, `Site`, `Type de ressource`, `Statuts`, `Exclure « Non productif »`), une synchronisation par `queryParams` et une bascule entre les modes `Décomposition` et `Comparaison croisée`.

#### Scenario: Respect du périmètre global Unité et Année
- **GIVEN** l'année `2025` et l'unité `SIDI-Produits Distribution` sélectionnées dans l'en-tête global
- **WHEN** l'utilisateur ouvre `/explorateur-activites`
- **THEN** tous les KPIs, graphiques, tableaux et matrices sont calculés uniquement sur les saisies de l'année `2025` et de l'unité `SIDI-Produits Distribution`

#### Scenario: Paramètre d'URL pointant vers une valeur absente du périmètre
- **GIVEN** une URL `/explorateur-activites?dim=activiteRacine&val=ActiviteInexistante`
- **WHEN** l'utilisateur ouvre un périmètre ne contenant pas `ActiviteInexistante`
- **THEN** la vue affiche un bandeau d'information indiquant qu'aucune saisie ne correspond sur ce périmètre et propose un retour en un clic vers la racine

### Requirement: Navigation hiérarchique par fil d'Ariane en mode Décomposition
Le système SHALL permettre en mode `Décomposition` d'explorer la hiérarchie Triskell depuis `Activité racine` (`Activité racine` → `Parent direct` → `Contribution` → `Tâche` → `Ressource`) ou depuis `Chantier` (`Chantier` → `Activité racine` → `Parent direct` → `Contribution` → `Tâche` → `Ressource`), pilotée par un fil d'Ariane cliquable et le clic sur chaque enfant jusqu'au niveau feuille `Ressource`.

#### Scenario: Descente progressive et remontée via le fil d'Ariane
- **GIVEN** l'utilisateur en mode `Décomposition` sur l'activité racine `Migration Core`
- **WHEN** l'utilisateur clique sur `Lot 1 - Socle`, puis sur la contribution `Architecture`
- **THEN** le fil d'Ariane affiche `Toutes activités › Migration Core › Lot 1 - Socle › Architecture` et la vue présente les tâches enfants
- **WHEN** l'utilisateur clique sur `Migration Core` dans le fil d'Ariane
- **THEN** la vue remonte immédiatement au niveau `Migration Core` et réaffiche ses parents directs

### Requirement: Restitutions analytiques du nœud courant en mode Décomposition
Le système SHALL afficher pour le nœud courant en mode `Décomposition` 4 cartes KPI (jours + parts parent/périmètre, part Build vs Run, part Externe et ETP, nb ressources), un graphique `Chart.js` en barres horizontales empilées des enfants, un graphique `Chart.js` d'évolution mensuelle (12 mois) avec coloration au choix (`Type d'activité` ou `Interne vs Externe`), et un tableau triable avec liens vers `Mon Espace` et `Synthèse Feuille de Temps`.

#### Scenario: Changement de coloration des graphiques de décomposition
- **GIVEN** l'utilisateur visualise les parents directs d'une activité racine colorés par `Type d'activité`
- **WHEN** l'utilisateur sélectionne la coloration `Interne vs Externe`
- **THEN** le graphique des enfants et le graphique d'évolution mensuelle empilent `Interne` et `Externe` sans perdre la position courante dans le fil d'Ariane

#### Scenario: Niveau feuille Ressource et pont vers Mon Espace
- **GIVEN** l'utilisateur a descendu la hiérarchie jusqu'au niveau `Ressource` d'une tâche
- **WHEN** le tableau détaillé s'affiche
- **THEN** chaque ressource affiche ses jours et sa part, les barres ne descendent plus davantage, et chaque ligne expose un raccourci vers `Mon Espace`

### Requirement: Sélection des axes et portée en mode Comparaison croisée
Le système SHALL permettre en mode `Comparaison croisée` de croiser un `Axe principal` (`Activité racine`, `Chantier`, `Parent direct`, `Site`, `Unité`, `Ressource`) avec un `Axe de comparaison` distinct (`Type d'activité`, `Interne / Externe`, `Site`, `Unité`, `Mois`, `Chantier`), MUST empêcher deux axes identiques, et SHALL offrir un sélecteur de portée (`Top 10`, `Top 20`, `Tous`) ainsi qu'une sous-sélection manuelle d'éléments de l'axe principal.

#### Scenario: Prévention de deux axes identiques
- **GIVEN** `Axe principal` positionné sur `Site` et `Axe de comparaison` sur `Type d'activité`
- **WHEN** l'utilisateur tente de sélectionner `Site` comme `Axe de comparaison`
- **THEN** l'option identique est empêchée ou l'axe opposé bascule automatiquement vers une dimension différente

#### Scenario: Sous-sélection manuelle et bascule vers le drill-down
- **GIVEN** la comparaison croisée affichant les activités racines par `Site`
- **WHEN** l'utilisateur coche 3 activités racines spécifiques dans la sous-sélection
- **THEN** seuls ces 3 éléments apparaissent dans le graphique empilé et dans la matrice Heatmap
- **WHEN** l'utilisateur clique sur `Décomposer` pour l'une de ces activités racines
- **THEN** la vue bascule sur le mode `Décomposition` positionné directement sur cette activité

### Requirement: Visualisations synchronisées en mode Comparaison croisée
Le système SHALL restituer le croisement sous deux vues synchronisées partageant une bascule d'échelle `Jours` ↔ `100 %` : un graphique `Chart.js` en barres horizontales empilées et une matrice Heatmap HTML/CSS native présentant une intensité visuelle proportionnelle à la valeur, les totaux par ligne et par colonne, le total général et le tri par colonne.

#### Scenario: Comparaison des activités racines par Interne vs Externe en base 100 %
- **GIVEN** le mode `Comparaison croisée` configuré sur `Activité racine` × `Interne / Externe`
- **WHEN** l'utilisateur active la bascule d'échelle `100 %`
- **THEN** chaque barre du graphique empilé totalise `100 %` avec la proportion `Interne` vs `Externe` de chaque activité, et la matrice Heatmap affiche les pourcentages correspondants tout en conservant le total en jours dans la colonne de synthèse

#### Scenario: Croisement Activité racine × Mois dans la matrice Heatmap
- **GIVEN** l'axe principal `Activité racine` et l'axe de comparaison `Mois`
- **WHEN** l'utilisateur consulte la matrice Heatmap
- **THEN** les colonnes sont ordonnées chronologiquement de janvier à décembre (pour les mois présents), les cellules de plus forte charge présentent une intensité visuelle plus marquée, et un clic sur une colonne trie les activités par volume sur ce mois

### Requirement: Cohérence numérique, arrondis et libellés vides
Le système SHALL appliquer `roundDays` sur l'ensemble des cumuls de l'`Explorateur d'activités`, normaliser les champs vides de manière cohérente (`(Sans activité)`, `(Hors chantier)`, `(vide)`), et garantir l'égalité exacte entre la somme des enfants (ou des cellules d'une matrice) et le total du nœud parent sur un même jeu de filtres.

#### Scenario: Conservation stricte du total lors d'un drill-down ou d'un croisement
- **GIVEN** un jeu de saisies filtré totalisant `125,5` jours sur l'activité racine `Migration Core`
- **WHEN** l'utilisateur décompose `Migration Core` par `Parent direct` ou la croise par `Type d'activité`
- **THEN** la somme des jours de tous les enfants affichés (et la somme des segments de la matrice) est égale à `125,5` jours sans perte ni double comptage
