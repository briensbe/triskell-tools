## ADDED Requirements

### Requirement: Sélecteur d'unité global
The system SHALL display in the application header a unit selector listing "Toutes les unités" and every distinct non-empty `unite` value present in the loaded entries of the active year, sorted alphabetically (locale `fr`).

#### Scenario: Liste des unités disponibles
- **GIVEN** un export contenant les unités `SIDI-Opérations Distribution`, `SIDI-Produits Distribution` et `SIDI-Développements Distribution`
- **WHEN** l'utilisateur ouvre le sélecteur d'unité
- **THEN** le sélecteur propose « Toutes les unités » puis les trois unités triées alphabétiquement

#### Scenario: Valeur par défaut
- **GIVEN** qu'aucune unité n'est mémorisée ni présente dans l'URL
- **WHEN** l'application affiche des données
- **THEN** le périmètre actif est « Toutes les unités » et le comportement des vues est identique à celui d'avant ce changement

### Requirement: Filtrage amont de toutes les vues
The system SHALL apply the active unit scope to the entries before any aggregation, so that Dashboard Pilotage, Mon Espace, Synthèse Feuille de Temps, CDG Suivi ESN, Synthèse Ressource and Synthèse Site only consider entries whose `unite` equals the active unit.

#### Scenario: Dashboard limité à l'unité
- **WHEN** l'utilisateur sélectionne `SIDI-Produits Distribution`
- **THEN** les KPI, graphiques et tops du Dashboard Pilotage sont calculés uniquement sur les saisies de cette unité

#### Scenario: Retour à la vue globale
- **WHEN** l'utilisateur choisit « Toutes les unités »
- **THEN** toutes les vues recalculent leurs données sur l'ensemble des saisies de l'année active

#### Scenario: Ressources de Mon Espace restreintes
- **WHEN** une unité est active
- **THEN** le sélecteur de ressource de Mon Espace ne propose que les ressources ayant au moins une saisie dans cette unité

### Requirement: Persistance et lien partageable
The system SHALL persist the active unit in `localStorage` and SHALL read the query parameter `unite` at startup, the URL parameter taking precedence over the stored value; the system MUST keep working without error when `localStorage` is unavailable.

#### Scenario: Restauration au rechargement
- **GIVEN** que l'utilisateur a choisi `SIDI-Développements Distribution` puis recharge l'application
- **WHEN** les données sont restaurées
- **THEN** le périmètre actif est `SIDI-Développements Distribution`

#### Scenario: Paramètre d'URL prioritaire
- **GIVEN** une unité mémorisée différente de celle de l'URL
- **WHEN** l'utilisateur ouvre un lien contenant `?unite=SIDI-Produits Distribution`
- **THEN** l'unité `SIDI-Produits Distribution` devient active et est mémorisée

#### Scenario: Unité inconnue ou stockage indisponible
- **GIVEN** une unité mémorisée ou présente dans l'URL absente des données chargées, ou un `localStorage` inaccessible
- **WHEN** l'application démarre
- **THEN** le périmètre retombe sur « Toutes les unités » sans erreur

### Requirement: Indication explicite du périmètre
The system SHALL make the active scope visible and SHALL state that it is a reading filter and not an access control.

#### Scenario: Périmètre visible
- **WHEN** une unité est active
- **THEN** le nom de l'unité est visible en permanence dans l'en-tête et un libellé précise que le choix est un filtre de lecture
