## Context

Depuis l'introduction de la fusion multi-sources (ADR-0004) et du périmètre unité dans le store (ADR-0005), `TimesheetStore` expose deux jeux d'entrées filtrés par unité :
- `scopedEntries()` : restreint à `activeYear()`, utilisé par les vues annuelles existantes.
- `unitEntriesAllYears()` : couvrant l'ensemble des années chargées dans le périmètre unité actif.

L'analyse des exports réels de 2023 à 2026 (75 196 lignes fusionnées, 119 `codeActiviteRacine` distincts dont 74 pluri-annuels) met en évidence trois caractéristiques structurelles des données Triskell :
1. **Dérive des libellés** : 17 codes d'activité racine changent de libellé d'une année sur l'autre (ex. `2021_102`, `2021_095`, `EVOL_BNP`). Un regroupement par libellé fragmenterait les projets pluri-annuels.
2. **Homogénéité typologique** : chaque `codeActiviteRacine` pluri-annuel relève d'un unique `typeParentDirect` (`Lot` pour les projets, `Evolution` pour les enveloppes, `Maintenance`, `Activité Récurrente`, `Activité Non Productive`).
3. **Asymétrie historique du non-productif** : `Activité Non Productive` est absent des exports 2023–2024 et représente ~2 100 JH/an en 2025–2026 ; son inclusion par défaut fausserait toute comparaison inter-annuelle.

Cette conception respecte les ADR en vigueur (ADR-0001 à ADR-0006), en particulier ADR-0003 (`chart.js` v4 en direct via `ChartCanvasComponent`), ADR-0004 (source multi-années `allEntries`) et ADR-0005 (périmètre unité appliqué dans le store avant agrégation).

## Goals / Non-Goals

**Goals:**
- Fournir une vue dédiée **« Projets pluri-annuels »** (`/projets-pluriannuels`) indépendante du sélecteur d'année global tout en respectant le filtre global d'unité (`store.unitEntriesAllYears()`).
- Regrouper les projets de manière déterministe par `codeActiviteRacine`, en résolvant automatiquement le libellé canonique le plus récent tout en préservant l'historique des anciens libellés pour la recherche et l'affichage détaillé.
- Offrir un filtrage orienté pilotage (recherche texte multi-champs, natures d'activité avec `Lot` + `Evolution` par défaut, portée pluri-annuelle vs tous, état du cycle de vie, site, type de ressource, statut feuille de temps).
- Permettre la comparaison directe année par année dans un tableau triable (colonnes dynamiques par année, total cumulé, évolution, bascule `JH` / `%`, ligne de totaux filtrés) et sur un graphique comparatif multi-projets (barres groupées, courbes, barres empilées).
- Permettre le dépliage inline d'un projet pour inspecter ses anciens libellés, ses lots/chantiers par année et ses principaux contributeurs.
- Maintenir une séparation stricte entre logique métier pure (`multi-year-projects.aggregator.ts`) et présentation Angular standalone (`.html`, `.css`, `.ts`).

**Non-Goals:**
- Modifier le comportement ou les agrégateurs des vues annuelles existantes.
- Introduire une nouvelle dépendance graphique ou un backend / export serveur.
- Implémenter des budgets prévisionnels ou des rafs (données absentes des exports Triskell).
- Créer un contrôle d'accès par unité (cf. ADR-0005).

## Decisions

### 1. Clé de regroupement canonique par `codeActiviteRacine`
- **Choix** : agréger les lignes par `codeActiviteRacine` normalisé (`.trim()`). Si une ligne a un `codeActiviteRacine` vide (cas constaté sur `Activité Non Productive`), utiliser une clé de repli déterministe `__NO_CODE__::<activiteRacine || '(Sans activité)'>`.
- **Résolution du libellé** : pour chaque code, conserver les libellés observés par année ; le libellé affiché est celui de l'année la plus récente (avec le plus grand volume de jours en tie-breaker au sein de cette année). Les autres libellés distincts sont exposés dans `historicalLabels: { label: string; years: number[] }[]`.
- **Alternative écartée** : regrouper par `activiteRacine` (comme dans l'explorateur mono-année), qui scinde 17 projets/enveloppes pluri-annuels en lignes distinctes.

### 2. Nature par défaut et définition de la portée pluri-annuelle
- **Choix** :
  - Natures cochées par défaut : `lot` (`Lot`) et `evolution` (`Evolution`), en réutilisant `classifyActivityCategory()` d'`analytics-dashboard.aggregator.ts`. Les 3 autres catégories (`maintenance`, `recurrente`, `nonProductive`) restent activables individuellement via des cases/pilules de filtre.
  - Un projet est qualifié de **pluri-annuel** s'il possède des jours strictement positifs (`> 0`) sur au moins 2 années distinctes dans le périmètre filtré (`activeYearsCount >= 2`).
  - Filtre de portée par défaut : `multiYearOnly = true` dès que `availableYears.length >= 2` ; si une seule année est chargée dans le store, la vue bascule automatiquement sur l'affichage complet (`all`) avec un bandeau informatif.
- **Alternative écartée** : filtrer durement les traces `< 1 j` par défaut, ce qui ferait diverger les totaux affichés par rapport aux autres vues de synthèse.

### 3. Architecture de l'agrégateur pur (`multi-year-projects.aggregator.ts`)
- **Choix** : deux fonctions pures distinctes pour garder le calcul rapide (~75 000 lignes) et réactif dans des `computed()` Angular :
  1. `buildMultiYearProjectsOverview(entries, filters)` : produit les années disponibles (avec indication de complétude mensuelle par année, ex. mois min–max), les options de filtres (sites, types de ressource), les KPI synthétiques, les lignes projets agrégées (`daysByYear`, `pctByYear`, `totalDays`, `evolutionPct`, `lifecycleStatus`, `interneDays`, `externeDays`, `distinctResourcesCount`, `chantiers`, `historicalLabels`) et les totaux par année de la liste filtrée.
  2. `buildMultiYearProjectDetail(entries, filters, projectKey)` : calculée uniquement pour le projet actuellement déplié (lazy `computed()`), retourne la ventilation annuelle par parent direct (`libelleParentDirect` / `chantier`) et le classement des contributeurs (`ressource`, `typeRessource`, `daysByYear`, `totalDays`, `sharePct`).
- **Alternative écartée** : pré-calculer la ventilation lots + contributeurs pour les 119 projets à chaque frappe dans la barre de recherche (surcoût mémoire et CPU inutile).

### 4. Graphique comparatif multi-projets et extension de `ChartCanvasComponent`
- **Choix** :
  - L'utilisateur peut cocher de 1 à 8 projets dans le tableau pour les superposer sur le graphique comparatif (avec boutons rapides `Top 5` et `Vider la sélection`, et pastilles amovibles pour chaque projet sélectionné).
  - Lorsqu'aucun projet n'est coché manuellement, le graphique affiche automatiquement le **Top 5** de la liste filtrée courante (triée par total décroissant) avec un libellé explicite *« Top 5 automatique »*.
  - Trois modes d'affichage commutables : `groupedBar` (défaut), `line` (courbes) et `stackedBar` (barres empilées).
  - Enregistrer `LineController`, `LineElement` et `PointElement` dans `src/app/shared/chart-canvas/chart-canvas.component.ts` (cohérent avec ADR-0003).
  - Réutiliser `app-chart-data-table` pour fournir un tableau de données accessible associé au graphique comparatif.
- **Alternative écartée** : créer un second composant Chart.js dédié aux courbes (duplication inutile du cycle de vie Canvas/Signals).

### 5. Indicateur d'évolution et cycle de vie
- **Choix** :
  - `lifecycleStatus` par projet (calculé par rapport à la dernière année disponible dans le jeu `maxYear`) :
    - `active` : consommation `> 0` sur `maxYear` et au moins une année antérieure.
    - `new` : consommation `> 0` uniquement sur `maxYear`.
    - `completed` : consommation `= 0` sur `maxYear` (projet terminé avant la dernière année).
  - `evolutionPct` : variation en pourcentage entre l'avant-dernière et la dernière année **consécutives actives** du projet (ou `null` si le projet n'a qu'une seule année active). Le tooltip précise explicitement les deux années comparées (ex. `2025 -> 2026`).

## Risks / Trade-offs

- **[Comparaison année partielle vs années complètes]** La dernière année importée peut être en cours (ex. 2026 Janvier–Novembre face à 2023–2025 complets), ce qui peut rendre certaines variations négatives artificielles -> **Mitigation** : afficher dans l'en-tête et en sous-titre de colonne la couverture mensuelle de chaque année lorsqu'elle est inférieure à 12 mois (ex. `2026 (M1–M11)`).
- **[Lisibilité du graphique au-delà de 8 séries]** Superposer trop de projets rend les barres groupées et les courbes illisibles -> **Mitigation** : plafonner la sélection manuelle à 8 projets avec un message discret indiquant la limite atteinte et une palette de 8 couleurs contrastées distinctes.
- **[Confusion avec le sélecteur d'année global du bandeau]** L'utilisateur peut croire que le sélecteur d'année du header filtre aussi cette vue -> **Mitigation** : afficher un badge explicite dans l'en-tête de la vue (*« Vue multi-annuelle : 2023 → 2026 — indépendante du sélecteur d'année »*) et conserver le filtrage sur l'unité active.
- **[Performance sur ~75 000 lignes lors de la saisie recherche]** Re-parcourir toutes les lignes à chaque frappe -> **Mitigation** : séparer le filtrage des entrées (statut, site, type ressource, catégories) du filtrage texte/état/tri des projets agrégés dans des `computed()` distincts ; la recherche texte ne filtre ainsi que ~120 objets projets agrégés en < 1 ms.
