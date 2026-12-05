## Context

La V1 (`triskell-timesheets-v1`) a mis en place le socle d'import OpenXML (`fflate` + `DOMParser`), le cache local `IndexedDB` (`ADR-0001`, `ADR-0002`), le store Angular Signals (`TimesheetStore`) et les 4 vues tabulaires reproduisant le classeur Excel Triskell.

La V2 s'appuie directement sur `TimesheetStore.entries()` (100 % côté client, sans re-parsing ni backend) pour offrir deux vues analytiques complémentaires :
- **`Dashboard Pilotage`** (Manager, nouvelle vue par défaut après import) : KPIs, 4 graphiques `chart.js` et radar de conformité/anomalies.
- **`Mon Espace`** (Développeur) : suivi individuel avec KPIs personnels, calendrier/heatmap mensuel en CSS Grid natif, évolution mensuelle et top contributions.

ADRs en vigueur pris en compte :
- `adr/0001-local-first-client-side-with-indexeddb-cache.md` : tout calcul analytique reste 100 % navigateur ; la mémorisation de la ressource sélectionnée dans `Mon Espace` via `localStorage` est opportuniste et se dégrade gracieusement en cas de purge GPO.
- `adr/0002-lightweight-openxml-parsing-with-fflate.md` : inchangé, aucune nouvelle dépendance de parsing Excel.

## Goals / Non-Goals

**Goals:**
- Fournir des indicateurs et visualisations immédiatement actionnables pour les managers et les développeurs sur ~20 000 lignes de temps passés sans latence perceptible.
- Encapsuler `chart.js` v4 (imports tree-shakeables uniquement) dans un composant Angular standalone léger (`ChartCanvasComponent`) réutilisable dans toutes les vues analytiques.
- Calculer tous les KPIs, séries graphiques, anomalies et grilles calendaires dans des **agrégateurs purs** testables unitairement sous Vitest.
- Construire le calendrier/heatmap mensuel en **CSS Grid natif** (zéro dépendance supplémentaire) avec détail des tâches du jour sélectionné.
- Rester strictement en CSS standard natif (variables CSS, Grid, Flexbox, sans TailwindCSS) et en structure 3 fichiers (`.ts`, `.html`, `.css`).

**Non-Goals:**
- Export CSV ou Excel des graphiques ou tableaux (explicitement exclu de la V2).
- Comparaison multi-fichiers ou persistance d'historique multi-exports.
- Authentification ou détection automatique de l'identité Windows/SSO de l'utilisateur.

## Decisions

### 1. `chart.js` v4 en direct (tree-shakeable) via un composant Angular léger
- **Choix** : installer uniquement `chart.js` (v4, MIT) et enregistrer explicitement les composants utilisés (`BarController`, `DoughnutController`, `BarElement`, `ArcElement`, `CategoryScale`, `LinearScale`, `Tooltip`, `Legend`) dans un composant partagé `src/app/shared/chart-canvas/chart-canvas.component.{ts,html,css}` piloté par `input()` + `effect()` + `DestroyRef`.
- **Justification** : évite d'ajouter un wrapper tiers (`ng2-charts`) souvent en décalage sur les versions majeures d'Angular (Angular 22), garde un bundle maîtrisé (~65 Ko gzippé) et garantit la destruction propre des instances `Chart` lors des changements d'onglet ou de filtres.
- **Alternatives écartées** :
  - *SVG natif Angular* : zéro dépendance mais plus coûteux pour obtenir des tooltips dynamiques, des légendes interactives et un redimensionnement fluide.
  - *Apache ECharts* : trop lourd (~300 Ko) pour 5 graphiques standards.

### 2. Calendrier / Heatmap mensuel en CSS Grid natif
- **Choix** : générer la grille mensuelle (lundi à dimanche, alignée sur les jours réels du mois) dans `developer-workspace.aggregator.ts` et l'afficher en CSS Grid (`grid-template-columns: repeat(7, 1fr)`). Chaque cellule de jour porte un état calculé :
  - `ok` : total ≥ 1 jour et uniquement des statuts consolidés (`Submitted` / `Re-Submitted`), hors absence totale
  - `absence` : journée entièrement en `Activité Non Productive` (Congés, Jours fériés, Maladies, Temps partiels)
  - `incomplete` : journée saisie avec total `< 1` jour (hors week-end vide)
  - `unconsolidated` : au moins une saisie en `Booked` ou `Changed`
  - `empty` : aucune saisie (week-end ou jour sans ligne)
- **Justification** : `chart.js` ne propose pas de heatmap calendrier nativement ; une grille CSS Grid est ultra-légère, accessible au clavier et permet de cliquer sur un jour pour afficher immédiatement le détail de ses tâches.

### 3. Définition canonique des indicateurs et détection d'anomalies
- **Catégories d'activité** (mappées depuis `Type parent direct`) :
  - **Build** = `Lot` + `Evolution`
  - **Run / Maintenance** = `Maintenance`
  - **Récurrent** = `Activité Récurrente`
  - **Non productif** = `Activité Non Productive`
- **Anomalies de conformité** :
  - Temps non consolidés : lignes dont `statutFeuilleTemps` n'appartient pas à `{Submitted, Re-Submitted}` (`Booked`, `Changed`).
  - Journées incomplètes : couples `(ressource, tri)` dont la somme des temps saisis est strictement comprise entre `0` et `0.999` jour (`0 < total < 0.999`), et journées en sur-saisie (`total > 1.001`).
- **Dispersion individuelle** : nombre d'activités racines distinctes et nombre de tâches distinctes touchées (hors `Activité Non Productive`) sur la période filtrée.

### 4. Organisation du code V2
```text
src/app/
  core/
    models/
      analytics.models.ts       -> types KPI, séries Chart, anomalies, calendrier
    aggregators/
      analytics-dashboard.aggregator.ts
      developer-workspace.aggregator.ts
  shared/
    chart-canvas/               -> composant Chart.js réutilisable (.ts/.html/.css)
  features/
    dashboard/                  -> Dashboard Pilotage (Manager)
    developer-space/            -> Mon Espace (Développeur)
```

## Risks / Trade-offs

- **[Rendu canvas dans l'environnement de test jsdom]** → `jsdom` ne fournit pas de contexte 2D Canvas complet par défaut. Le composant `ChartCanvasComponent` doit vérifier la disponibilité du contexte `getContext('2d')` avant d'instancier `Chart`, et toute la logique métier/statistique est testée unitairement sur les agrégateurs purs.
- **[Purge `localStorage` par GPO pour la ressource mémorisée dans `Mon Espace`]** → Encapsuler l'accès `localStorage` dans un `try/catch` et sélectionner automatiquement la première ressource alphabétique si aucune préférence n'est mémorisée (ou si la ressource mémorisée n'existe pas dans le fichier chargé).
- **[Lisibilité des libellés longs sur le Top 10 horizontal]** → Tronquer proprement les libellés d'axe à ~36 caractères tout en affichant le libellé complet dans le tooltip `chart.js`.
- **[Chantiers vides sur certaines lignes]** → Lors du basculement sur la vue Top 10 par **Chantier**, exclure ou regrouper sous `(Hors chantier)` les lignes sans chantier renseigné afin de garder un classement métier lisible.
