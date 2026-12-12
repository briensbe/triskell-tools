## Context

`triskell-tools` est une application Angular 22 (composants standalone, Signals, contrôle de flux `@if`/`@for`, CSS standard natif sans framework utilitaire) fonctionnant 100 % côté client (`ADR-0001`), avec parsing OpenXML léger (`ADR-0002`), graphiques `chart.js` v4 encapsulés dans `ChartCanvasComponent` et grilles visuelles en CSS Grid natif (`ADR-0003`), fusion multi-sources par tranche (`ADR-0004`) et périmètre global par unité filtré en amont via `TimesheetStore.scopedEntries()` (`ADR-0005`). Aucun des 6 ADR existants (`ADR-0001` à `ADR-0006`) n'est supersédé ; l'ensemble de ce design reste pleinement cohérent avec ces décisions en vigueur.

Aujourd'hui, le graphique **« Top 10 consommateurs (hors absences) »** dans `src/app/features/dashboard/` affiche un classement statique par `Activité racine` ou `Chantier`. L'utilisateur dispose déjà d'une vue tabulaire hiérarchique fine (`Synthèse Feuille de Temps`) et d'une vue individuelle (`Mon Espace`), mais aucune vue analytique dédiée ne permet :
1. de cliquer sur une activité racine ou un chantier du Top 10 pour descendre progressivement dans sa décomposition (`Parent direct` → `Contribution` → `Tâche` → `Ressource`) ;
2. de comparer visuellement les activités et autres dimensions (`Type d'activité`, `Interne / Externe`, `Site`, `Unité`, `Mois`, `Ressource`) entre elles.

## Goals / Non-Goals

**Goals:**
- Créer un pont direct, intuitif et accessible (clic graphique + lien tableau + bouton en-tête) entre le Top 10 consommateurs du `Dashboard Pilotage` et la nouvelle vue `/explorateur-activites`, avec préservation complète des filtres via `queryParams`.
- Fournir une vue dédiée **Explorateur d'activités** articulée autour de deux modes complémentaires partageant les mêmes filtres : **Décomposition (Drill-down)** et **Comparaison croisée**.
- Garantir la réactivité instantanée (recalcul pur en mémoire via `computed()` sur ~20 000 lignes) et une couverture unitaire complète de toute la logique d'agrégation sous Vitest, sans dépendance au rendu Canvas.
- Rester 100 % aligné sur `ADR-0003` (`chart.js` v4 tree-shaké déjà installé + CSS Grid / table HTML natif pour la matrice Heatmap) et `ADR-0005` (`store.scopedEntries()`).

**Non-Goals:**
- Ajouter une nouvelle bibliothèque de visualisation (ECharts, D3, Treemap tiers) : `chart.js` v4 + CSS natif couvrent tous les besoins sans alourdir le bundle.
- Modifier le format d'import Excel, le parseur `triskell-xlsm.parser.ts`, la fusion multi-sources ou le schéma `IndexedDB`.
- Modifier les calculs des vues existantes (`Dashboard Pilotage`, `Mon Service`, `Synthèse Feuille de Temps`, etc.).
- Implémenter un export Excel/CSV spécifique dans ce premier lot (le tableau HTML structuré reste nativement copiable).

## Decisions

### 1. Deux fonctions pures dans un nouvel agrégateur dédié (`activity-explorer.aggregator.ts`)
- **Choix** : Créer un fichier de modèles `src/app/core/models/activity-explorer.models.ts` (réexporté par `models/index.ts`) et un agrégateur pur `src/app/core/aggregators/activity-explorer.aggregator.ts` exposant :
  - `buildActivityDrilldown(entries, filters, path, rootEntryDimension)` → retourne les filtres disponibles, les 4 KPIs du nœud courant (plus `parentDays` et `scopeTotalDays` pour calculer les parts), la liste triée des enfants ventilés à la fois par `ActivityCategory` (`lot`, `evolution`, `maintenance`, `recurrente`, `nonProductive`) et par `Interne / Externe`, la série mensuelle sur 12 mois du nœud courant (double ventilation) et un indicateur `nodeNotFound` si le chemin issu des `queryParams` n'a aucune saisie sur le périmètre actif.
  - `buildDimensionComparison(entries, filters, config)` → croise deux dimensions distinctes (`primaryDimension` × `secondaryDimension`), applique la portée (`top10` | `top20` | `all`) ou la sous-sélection manuelle (`selectedValues`), retourne les colonnes triées (ordre métier fixe pour `Type d'activité`, `Interne/Externe`, `Mois` 1..12 ; tri par volume décroissant pour `Site`, `Unité`, `Chantier`), les lignes triées (avec `totalDays`, valeurs par colonne en jours et en `%` ligne), les totaux par colonne, le `maxCellDays` (pour l'échelle d'opacité de la Heatmap) et la liste complète des valeurs disponibles de l'axe principal pour la sous-sélection.
- **Alternative écartée** : Réutiliser l'arbre complet de `synthese-feuille-temps.aggregator.ts`. Écartée car `buildFeuilleTemps` matérialise l'intégralité des 6 niveaux × toutes les colonnes de dates journalières (`tri`) en mémoire, ce qui est coûteux et inutile pour un drill-down analytique par nœud courant et un croisement dynamique de dimensions arbitraires.

### 2. Interaction clic sur `Chart.js` sans modifier la logique métier de `ChartCanvasComponent`
- **Choix** : S'appuyer sur les options natives de `ChartConfiguration` (`options.onClick` et `options.onHover` pour basculer le curseur en `pointer` au survol d'une barre) directement dans `DashboardComponent` et `ActivityExplorerComponent`.
  - Dans `DashboardComponent`, `topConsumersChart` définit `onClick: (_event, elements) => { ... }` qui résout `items[elements[0].index]` et appelle `router.navigate(['/explorateur-activites'], { queryParams })`.
  - Dans `ActivityExplorerComponent`, le graphique de décomposition utilise le même mécanisme pour pousser l'enfant cliqué dans le signal `drillPath` (sauf au niveau feuille `ressource`).
- **Alternative écartée** : Ajouter un nouvel `output()` spécifique sur `ChartCanvasComponent`. Écartée car `ChartConfiguration.options.onClick` est déjà typé et supporté nativement par `chart.js` v4 ; `ChartCanvasComponent` reste générique et minimal. Attention cependant à exécuter la navigation Angular proprement (en Angular 22 avec Signals / `Router`, un appel depuis un callback Canvas reste parfaitement valide, et `NgZone` n'est pas nécessaire si zoneless ou peut être invoqué via `Router.navigate`).

### 3. Extension rétro-compatible de `ChartDataTableComponent` pour le lien `Explorer ↗`
- **Choix** : Ajouter deux champs optionnels dans `ChartTableRow` (`actionLabel?: string`, `actionRouterLink?: readonly unknown[]`, `actionQueryParams?: Record<string, string | number | boolean | null>`) ou une propriété optionnelle de colonne d'action dans `ChartDataTableComponent` (avec `RouterLink` importé).
  - Si aucune ligne ne renseigne d'action, aucune colonne supplémentaire n'est rendue : **zéro impact** sur les 3 autres tableaux du Dashboard et sur tous les tests existants.
  - Pour `buildTopConsumersTable`, chaque ligne reçoit le lien vers `/explorateur-activites` avec les `queryParams` courants, offrant une alternative clavier/lecteur d'écran complète au clic sur le canvas Chart.js.
- **Alternative écartée** : Remplacer `ChartDataTableComponent` par un tableau ad-hoc dans le Dashboard. Écartée pour conserver l'uniformité visuelle et d'accessibilité (`aria-details`) des 4 cartes graphiques du Dashboard.

### 4. Synchronisation URL (`queryParams`) légère et résiliente
- **Choix** : À l'initialisation (et lors d'une navigation entrante vers `/explorateur-activites`), lire `ActivatedRoute.queryParamMap` pour hydrater les signals :
  - Filtres : `mois`, `site`, `type`, `statut`, `excludeNp` (`'0'` | `'1'`).
  - Mode : `mode` (`'drilldown'` | `'compare'`, défaut `'drilldown'`).
  - Drill-down : `dim` (`'activiteRacine'` | `'chantier'`, défaut `'activiteRacine'`), `val` (racine initiale) ou `path` (niveaux encodés si besoin).
  - Comparaison : `rowDim`, `colDim`, `scale` (`'days'` | `'pct'`).
- Les paramètres non reconnus ou incohérents (ex. `rowDim === colDim`, mois inexistant, activité absente de l'unité active) sont normalisés proprement sans erreur. Un `effect()` met à jour les `queryParams` avec `replaceUrl: true` lorsque l'utilisateur change de filtre ou de mode, rendant l'état actuel directement partageable/reproductible dans la session.

### 5. Rendu de la matrice Heatmap en CSS natif et gestion de la cardinalité
- **Choix** : Implémenter la Heatmap comme une `<table>` HTML sémantique (en-têtes collants `position: sticky`, première colonne collante, pied de tableau pour les totaux colonnes) dont chaque cellule de donnée calcule un niveau d'intensité normalisé `ratio = cellValue / maxReference` (en mode `Jours` : `maxCellDays` de la matrice ; en mode `100 %` : `100`) injecté via une variable CSS locale `--heat-alpha` (`background-color: color-mix(in srgb, var(--accent-blue) calc(var(--heat-alpha) * 100%), transparent)` ou `rgba(29, 78, 216, ...)` avec contraste texte adaptatif au-delà de 55 % d'intensité).
- **Gestion de la cardinalité sur l'axe de comparaison (`colDim`)** :
  - Pour `Type d'activité` (4-5 colonnes), `Interne / Externe` (2 colonnes) et `Mois` (≤ 12 colonnes), toutes les colonnes sont affichées.
  - Pour `Site`, `Unité`, `Chantier` : si plus de 10 valeurs distinctes existent, les 9 premières (par volume) sont affichées individuellement et le reliquat est regroupé dans une colonne `Autres` (avec détail conservé dans les totaux) afin que le graphique empilé `Chart.js` et la matrice restent lisibles.
- **Palette** : Réutilisation stricte de la palette métier existante du Dashboard (`Lot: #0284c7`, `Évolution: #7c3aed`, `Maintenance: #d97706`, `Récurrent: #64748b`, `Non productif: #cbd5e1`, `Interne: #0f766e`, `Externe: #2563eb`) et palette qualitative contrastée (10 couleurs distinctes + gris `Autres`) pour les dimensions multi-valeurs (`Site`, `Unité`, `Chantier`, `Mois`).

### 6. Raccourcis sortants vers les vues détaillées existantes
- **Choix** : Au niveau feuille `Ressource` en mode Décomposition (et lorsque `rowDim === 'ressource'` en mode Comparaison), proposer un lien direct vers `/mon-espace` et vers `/synthese-feuille-temps` (en pré-remplissant la recherche si pertinent, ou en ouvrant la vue correspondante). Note : vérifions si `mon-espace` ou `synthese-feuille-temps` lit un `queryParam` lors de l'implémentation — à minima supporter `?search=` sur `synthese-feuille-temps` et `?ressource=` sur `mon-espace` si ce n'est pas encore câblé, en quelques lignes propres et non cassantes.

## Risks / Trade-offs

- **[Lisibilité d'un graphique barres horizontales avec beaucoup d'enfants]** → Limiter le graphique à un plafond configurable (par défaut Top 15 enfants en mode Décomposition, avec indicateur « + N autres éléments dans le tableau ci-dessous » et hauteur de canvas ajustée dynamiquement selon le nombre de barres), tout en conservant 100 % des enfants dans le tableau détaillé triable.
- **[Changement d'unité globale ou de filtre rendant le nœud courant vide]** → Afficher un état vide explicite avec le fil d'Ariane toujours cliquable et un bouton « Revenir à toutes les activités » plutôt que de réinitialiser brutalement sans prévenir l'utilisateur.
- **[Contraste insuffisant sur les cellules les plus foncées de la Heatmap]** → Basculer automatiquement la couleur de texte de la cellule vers `#ffffff` dès que l'intensité normalisée dépasse `0.55` afin de respecter le contraste WCAG AA.
- **[Tests unitaires sous `jsdom` sans contexte Canvas 2D]** → `ChartCanvasComponent` conserve son garde-fou `if (!ctx) return;` ; toute la logique analytique (`buildActivityDrilldown`, `buildDimensionComparison`) et les comportements de navigation/filtrage du composant sont testés unitairement dans Vitest.

## Migration Plan

Ajout purement incrémental sans migration de données ni de stockage `IndexedDB`. Le retour arrière éventuel consiste simplement à retirer la route `/explorateur-activites`, l'onglet de navigation et le gestionnaire `onClick` sur `topConsumersChart`.

## Open Questions

- Aucun ADR en vigueur (`ADR-0001` à `ADR-0006`) n'est remis en cause par ce design : les choix s'inscrivent directement dans la continuité d'`ADR-0003` (`chart.js` v4 + CSS natif) et d'`ADR-0005` (périmètre unité dans `TimesheetStore`).
- La question d'un éventuel ADR dédié sera évaluée à l'étape suivante (`adr.md`) : a priori aucun choix architectural transversal nouveau ne justifie un fichier `adr/0007-*.md`, ce qui sera documenté explicitement dans `openspec/changes/explorateur-activites/adr.md`.
