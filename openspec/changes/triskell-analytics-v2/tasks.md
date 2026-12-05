## 1. Dépendance, modèles analytiques et composant Chart.js partagé

- [x] 1.1 Installer `chart.js` (v4) via `pnpm add chart.js`
- [x] 1.2 Définir les modèles analytiques stricts dans `src/app/core/models/analytics.models.ts` (filtres, KPIs Dashboard & Dev, séries graphiques, lignes d'anomalies, cellules et détail du calendrier mensuel, top contributions) et les exporter via `src/app/core/models/index.ts`
- [x] 1.3 Créer le composant partagé `src/app/shared/chart-canvas/chart-canvas.component.{ts,html,css}` encapsulant `chart.js` v4 (imports tree-shakeables uniquement, garde-fou `getContext('2d')`, mise à jour réactive via `effect()` et nettoyage via `DestroyRef`)

## 2. Moteurs d'agrégation analytiques purs et tests Vitest

- [x] 2.1 Implémenter `src/app/core/aggregators/analytics-dashboard.aggregator.ts` calculant les 4 KPIs, l'évolution mensuelle empilée par type d'activité, le mix d'activité global, le Top 10 (mode `Activité racine` et mode `Chantier`), la répartition mensuelle `Interne` vs `Externe` et le Radar Conformité & Anomalies (`Booked`/`Changed`, jours `< 1j`, jours `> 1j`)
- [x] 2.2 Implémenter `src/app/core/aggregators/developer-workspace.aggregator.ts` calculant les 4 KPIs personnels (total jours, % Build, dispersion activités/tâches, jours à régulariser), la grille calendrier mensuelle (lundi à dimanche avec états `ok`, `absence`, `incomplete`, `unconsolidated`, `empty` et détail des tâches par jour), l'évolution mensuelle du mix et les top contributions
- [x] 2.3 Exporter les nouveaux agrégateurs dans `src/app/core/aggregators/index.ts` et écrire une suite complète de tests unitaires Vitest dans `src/app/core/aggregators/analytics-aggregators.spec.ts`

## 3. Vue Dashboard Pilotage (Manager)

- [x] 3.1 Créer le composant `src/app/features/dashboard/dashboard.component.{ts,html,css}` avec barre de filtres (Période, Site, Type, Statuts consolidés vs tous), grille des 4 cartes KPI, les 4 graphiques `ChartCanvasComponent` (dont la bascule `Activité racine` / `Chantier` sur le Top 10) et le tableau `Radar Conformité & Anomalies` en CSS standard natif

## 4. Vue Mon Espace (Développeur)

- [x] 4.1 Créer le composant `src/app/features/developer-space/developer-space.component.{ts,html,css}` avec sélecteur de ressource (mémorisation opportuniste `localStorage` avec dégradation gracieuse GPO), filtre période, 4 cartes KPI personnelles, calendrier/heatmap mensuel en CSS Grid natif avec panneau de détail du jour sélectionné, graphique `ChartCanvasComponent` d'évolution mensuelle et section `Mes Top contributions`

## 5. Navigation, route par défaut et vérification finale

- [x] 5.1 Mettre à jour `src/app/app.routes.ts` et `src/app/app.html` (+ `app.css` si besoin) pour ajouter les onglets `Dashboard Pilotage` (`/dashboard`) et `Mon Espace` (`/mon-espace`) en tête de navigation et rediriger la route par défaut vers `/dashboard`
- [x] 5.2 Exécuter `pnpm exec ng test --watch=false` et `pnpm build` et vérifier qu'il n'y a aucune erreur TypeScript ni régression
