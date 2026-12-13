## Context

La vue « Projets pluri-annuels » (`/projets-pluriannuels`) offre une vision transversale des activités racines par `codeActiviteRacine` avec un dépliage inline affichant un aperçu rapide (top 12 lots / parents directs et top 12 contributeurs).

Sur des enveloppes ou programmes volumineux (ex. `EVOL_SCE` avec 21 lots d'obsolescence sur 2023–2026), l'utilisateur souhaite pouvoir analyser **graphiquement** la dynamique des lots ou des contributeurs d'une activité racine donnée : filtrer un sous-ensemble (ex. `"Obsolescence"`), superposer des lots précis sur un graphique, ou visualiser la composition annuelle complète de l'activité.

Cette évolution s'inscrit dans l'architecture existante et respecte les ADR 0001 à 0006 en vigueur (calcul 100 % client, `chart.js` v4 via `ChartCanvasComponent`, données `store.unitEntriesAllYears()`).

## Goals / Non-Goals

**Goals:**
- Ajouter un mode **Focus Activité (drill-down)** au sein de `MultiYearProjectsComponent`, sans nouvelle route obligatoire (bascule instantanée par signal `focusedProjectKey`), avec fil d'Ariane permettant de revenir à la liste globale tout en conservant les filtres, le tri et la sélection du niveau Projets.
- Proposer deux axes commutables dans le Focus : `parents` (`Lots / Parents directs`, par défaut) et `contributors` (`Contributeurs`).
- Réutiliser la même ergonomie que le niveau Projets : filtres locaux (recherche texte, cycle de vie, chantier si multiple), graphique comparatif multi-séries (Top 5 auto, sélection manuelle jusqu'à 8 éléments, 3 modes de graphique), et tableau complet triable sans troncature à 12 lignes.
- Ajouter en mode `Barres empilées` une option **`Inclure « Autres »`** (activée par défaut quand il y a plus d'éléments filtrés que de séries affichées) pour visualiser 100 % du volume annuel de l'activité tout en mettant en avant les séries principales.

**Non-Goals:**
- Remplacer ou supprimer le dépliage inline rapide du tableau principal (il reste utile pour un coup d'œil sans quitter la liste).
- Ajouter un troisième niveau de drill-down (tâches individuelles) — déjà couvert par `Explorateur d'activités`.
- Modifier les autres vues ou le store global.

## Decisions

### 1. État Focus par signal local dans `MultiYearProjectsComponent`
- **Choix** : gérer le focus via un signal `focusedProjectKey = signal<string | null>(null)` dans `MultiYearProjectsComponent`, accompagné de signaux dédiés au focus (`focusAxis`, `focusSearch`, `focusLifecycle`, `focusChantier`, `focusChartMode`, `focusIncludeOthers`, `focusSelectedKeys`, `focusSortKey`, `focusSortDirection`, `focusValueMode`).
- **Avantage** : entrer dans un projet puis cliquer sur `← Tous les projets` préserve à 100 % l'état du niveau 0 (recherche, catégories, tri, cases cochées) sans re-navigation ni perte de contexte. À l'entrée sur un nouveau projet focus, seuls les états locaux du focus sont réinitialisés (axe `parents`, mode `stackedBar`, `focusIncludeOthers = true`, recherche vide, sélection manuelle vide).
- **Alternative écartée** : ajouter un graphique dans l'accordéon inline (manque d'espace vertical/horizontal et double scroll dès 15+ lots) ou créer une route séparée qui ferait perdre l'état des filtres au retour.

### 2. Agrégateur pur unifié pour le Focus (`buildMultiYearFocusOverview`)
- **Choix** : ajouter une fonction pure `buildMultiYearFocusOverview(entries, entryFilters, projectKey, years, focusFilters)` dans `src/app/core/aggregators/multi-year-projects.aggregator.ts` qui produit une structure homogène `MultiYearFocusOverview` quelle que soit l'axe (`parents` ou `contributors`) :
  - `items: MultiYearFocusItemRow[]` (clé, code/sous-libellé, libellé principal, chantier ou typeRessource/site, `daysByYear`, `pctByYear`, `shareOfActivityPct`, `totalDays`, `activeYearsCount`, `peakDays`, `evolutionPct`, `evolutionYears`, `lifecycleStatus`).
  - `availableChantiers: string[]` (pour n'afficher le filtre Chantier que lorsque `availableChantiers.length > 1` sur l'axe `parents`).
  - `totalsByYear`, `totalDays`, `totalParentsCount`, `totalContributorsCount` (pour afficher les compteurs sur les deux boutons d'axe).
- **Réutilisation** : les règles de calcul d'évolution (`evolutionPct` entre les 2 dernières années actives), de cycle de vie (`active` / `new` / `completed` par rapport à `maxYear`) et de tri (`sortMultiYearFocusItems`) restent strictement cohérentes avec le niveau Projets.

### 3. Tranche « Autres » en mode Barres empilées
- **Choix** : dans le graphique du Focus, lorsqu'on est en mode `stackedBar` et que `focusIncludeOthers()` est actif et qu'il existe au moins 1 élément filtré non inclus dans les séries affichées (`remainingCount > 0`), ajouter une dernière série neutre grise (`#94a3b8`) intitulée `Autres (<N> lots)` ou `Autres (<N> contributeurs)` qui somme pour chaque année les jours des éléments filtrés restants.
- **Cohérence** : la somme des barres empilées de chaque année correspond alors exactement au total filtré de l'activité pour cette année. En mode `groupedBar` ou `line`, la case « Inclure Autres » est masquée/ignorée afin de ne pas écraser l'échelle des séries individuelles.

### 4. Séparation visuelle et budget CSS
- **Choix** : factoriser les classes CSS communes entre le niveau Projets et le niveau Focus (barre de filtres, contrôles graphiques, tableau triable) pour garder `multi-year-projects.component.css` léger et maintenable.

## Risks / Trade-offs

- **[Perte du projet focus si le filtre d'unité change]** Si l'utilisateur change d'unité dans le bandeau global pendant qu'il est en mode Focus et que le projet n'existe pas dans la nouvelle unité -> **Mitigation** : un `computed` vérifie la présence du projet dans `baseOverview().allRows` ; s'il disparaît, afficher un état vide explicite avec bouton `← Retour à tous les projets`.
- **[Changement d'axe en conservant d'anciennes clés cochées]** Les clés de lots ne correspondent pas aux clés de contributeurs -> **Mitigation** : réinitialiser `focusSelectedKeys` et `focusSearch` lors du changement d'axe (`parents` <-> `contributors`).
