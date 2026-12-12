## 1. Modèles et agrégateur pur de l'Explorateur d'activités

- [x] 1.1 Créer `src/app/core/models/activity-explorer.models.ts` (et réexporter dans `src/app/core/models/index.ts`) définissant les types stricts pour les filtres, les niveaux de drill-down (`chantier`, `activiteRacine`, `parentDirect`, `contribution`, `tache`, `ressource`), les nœuds enfants ventilés (`ActivityCategory` + `Interne`/`Externe`), les KPIs de nœud, la série mensuelle double ventilation et la matrice de comparaison multi-dimensions.
- [x] 1.2 Implémenter `buildActivityDrilldown` dans `src/app/core/aggregators/activity-explorer.aggregator.ts` (réexporté dans `src/app/core/aggregators/index.ts`) avec filtrage cohérent avec le Dashboard, gestion des deux entrées (`activiteRacine` et `chantier`), fil d'Ariane, KPIs du nœud (part parent, part périmètre, Build/Run, Externe/ETP, nb ressources), enfants ventilés, série mensuelle et détection `nodeNotFound`.
- [x] 1.3 Implémenter `buildDimensionComparison` dans `src/app/core/aggregators/activity-explorer.aggregator.ts` gérant le croisement de deux dimensions distinctes, le garde-fou axes identiques, le tri métier/chronologique des colonnes, le regroupement `Autres` au-delà de 10 colonnes, la portée (`top10` / `top20` / `all`), la sous-sélection manuelle et les pourcentages ligne + `maxCellDays`.
- [x] 1.4 Écrire la suite de tests unitaires `src/app/core/aggregators/activity-explorer.aggregator.spec.ts` couvrant la conservation stricte des totaux (`roundDays`), les libellés vides, la descente multi-niveaux (depuis `Activité racine` et `Chantier`), le cas `nodeNotFound`, les croisements multi-dimensions (dont `× Mois` et `× Interne/Externe` en 100 %), le regroupement `Autres` et la sous-sélection manuelle.

## 2. Pont de drill-down depuis le Dashboard Pilotage et liens sortants

- [x] 2.1 Étendre `ChartDataTableComponent` (`src/app/shared/chart-data-table/`) de manière rétro-compatible pour supporter une colonne d'action optionnelle (`RouterLink` + `queryParams`) par ligne et couvrir ce comportement dans `chart-data-table.component.spec.ts`.
- [x] 2.2 Mettre à jour `buildTopConsumersTable` (`src/app/shared/chart-data-table/chart-table.builders.ts`) et `DashboardComponent` (`src/app/features/dashboard/dashboard.component.{ts,html,css}`) : ajouter `onClick` et le curseur interactif `pointer` sur `topConsumersChart`, le lien `Explorer tout ↗` dans l'en-tête de la carte et l'action `Explorer ↗` sur chaque ligne du tableau avec transmission des filtres courants via `queryParams`.
- [x] 2.3 Ajouter la lecture optionnelle de `?ressource=` dans `DeveloperSpaceComponent` et de `?search=` dans `SyntheseFeuilleTempsComponent` (sans casser la persistance existante) afin que les raccourcis sortants depuis l'Explorateur ouvrent directement le bon contexte.

## 3. Composant dédié « Explorateur d'activités » — Structure, filtres et Mode Décomposition

- [x] 3.1 Créer le composant standalone en 3 fichiers `src/app/features/activity-explorer/activity-explorer.component.{ts,html,css}` consommant `TimesheetStore.scopedEntries()`, avec la barre de filtres alignée sur le Dashboard, la bascule de mode (`Décomposition` / `Comparaison croisée`) et la lecture/synchronisation résiliente des `queryParams`.
- [x] 3.2 Implémenter l'interface du mode `Décomposition` : sélecteur d'entrée (`Activité racine` / `Chantier`), fil d'Ariane cliquable, état vide contextuel en cas de `nodeNotFound`, bandeau de 4 cartes KPI du nœud courant, graphique `Chart.js` en barres horizontales empilées cliquables (coloration `Type d'activité` ↔ `Interne vs Externe`, plafond graphique configurable + hauteur dynamique), graphique d'évolution mensuelle et tableau détaillé triable avec liens vers `Mon Espace` et `Synthèse Feuille de Temps`.

## 4. Mode Comparaison croisée multi-dimensions

- [x] 4.1 Implémenter les contrôles du mode `Comparaison croisée` : sélecteurs `Axe principal` et `Axe de comparaison` (avec prévention d'axes identiques), sélecteur de portée (`Top 10` / `Top 20` / `Tous`), panneau de sous-sélection manuelle filtrable d'éléments de l'axe principal, et bascule d'échelle `Jours` ↔ `100 %`.
- [x] 4.2 Implémenter le graphique `Chart.js` en barres horizontales empilées synchronisé (`Jours` ou `100 %`) ainsi que la matrice Heatmap en table HTML / CSS standard natif (en-têtes et première colonne collants, intensité proportionnelle via variable CSS avec bascule de contraste texte au-delà de 55 %, tri par total ou par colonne, totaux lignes/colonnes et action `Décomposer` vers le mode Décomposition).

## 5. Routage, navigation et vérifications finales

- [x] 5.1 Déclarer la route lazy-loaded `/explorateur-activites` dans `src/app/app.routes.ts` et ajouter l'onglet `Explorateur d'activités` dans `src/app/app.html` juste après `Dashboard Pilotage`.
- [x] 5.2 Ajouter les tests de composant `src/app/features/activity-explorer/activity-explorer.component.spec.ts` vérifiant l'initialisation par `queryParams`, le respect de `scopedEntries()`, la navigation dans le fil d'Ariane, la bascule `Décomposition` ↔ `Comparaison croisée`, le mode `100 %` et l'état `nodeNotFound`.
- [x] 5.3 Exécuter `pnpm test` et `pnpm build` et vérifier qu'aucune régression ni avertissement TypeScript/Angular n'est introduit.
