## MODIFIED Requirements

### Requirement: Vue Synthèse Feuille de Temps hiérarchique et repliable
The system SHALL render the `Synthèse Feuille de Temps` view as an expandable tree grouped by `Unité > Activité racine > Libellé parent direct > Libellé contribution > Tâche > Ressource` crossed by consumption dates, collapsed to the `Unité` level by default, with an interactive level breadcrumb in the table header allowing the user to expand or collapse the tree to any depth while keeping the target depth coherent across filter changes and indicating manual overrides.

#### Scenario: État initial replié au niveau Unité
- **WHEN** l'utilisateur ouvre la vue `Synthèse Feuille de Temps`
- **THEN** seules les lignes de niveau `Unité` sont affichées par défaut (repliées) avec leurs totaux agrégés, le niveau `Unité` est mis en évidence dans le fil d'Ariane de l'en-tête du tableau, et un avertissement rappelle que seuls les statuts `Submitted` et `Re-Submitted` sont consolidés sur les niveaux parents

#### Scenario: Dépliage progressif de l'arborescence
- **WHEN** l'utilisateur clique sur le bouton de dépliage/repliage (`▸` / `▾`) d'une ligne individuelle (par exemple une `Unité` ou une `Activité racine`)
- **THEN** le système affiche ou masque ses enfants directs avec leurs sommes de temps saisis par date et leur total général sans modifier le niveau cible des autres branches, affiche un indicateur `Personnalisé` dans l'en-tête tant qu'au moins un nœud visible diverge du niveau cible, et revient automatiquement à l'état nominal si l'utilisateur annule cet écart ou clique sur un niveau du fil d'Ariane

#### Scenario: Dépliement global jusqu'à un niveau via le fil d'Ariane d'en-tête
- **WHEN** l'utilisateur clique sur un niveau du fil d'Ariane dans l'en-tête du tableau (`Unité`, `Activité racine`, `Parent`, `Contribution`, `Tâche` ou `Ressource`)
- **THEN** le système déplie tous les nœuds de profondeur strictement inférieure au niveau choisi et replie les niveaux plus profonds, met en évidence tous les segments du fil d'Ariane jusqu'au niveau sélectionné, et réinitialise toute surcharge manuelle précédente (`Unité` équivaut à tout replier et `Ressource` équivaut à tout déplier)

#### Scenario: Filtrage par statut de feuille de temps et par mois
- **WHEN** l'utilisateur filtre la vue par statut (`Submitted`, `Re-Submitted`, `Booked`, `Changed` ou `Tous`), sélectionne un mois spécifique ou saisit une recherche textuelle alors qu'un niveau cible est actif
- **THEN** les colonnes de dates affichées et les sommes agrégées de tous les niveaux hiérarchiques sont recalculées en temps réel selon les filtres actifs, et tous les nœuds visibles (y compris ceux nouvellement apparus suite au filtrage) respectent le niveau cible actif
