# ADR-0003 : Utilisation de `chart.js` v4 en direct pour les visualisations analytiques

- **Statut** : accepted
- **Date** : 2026-12-05
- **Supersedes** : —

## Context

La V2 introduit des graphiques analytiques interactifs (barres empilées mensuelles, doughnut de mix d'activité, barres horizontales Top 10, comparatif Interne/Externe) dans une application Angular 22 légère en CSS standard natif (sans TailwindCSS).

Les options évaluées étaient :
- **SVG natif Angular** : zéro dépendance mais coût d'implémentation élevé pour les tooltips dynamiques, légendes interactives et gestion responsive.
- **`chart.js` v4 en direct (tree-shakeable)** : bibliothèque standard MIT, maintenue sur npm (~65 Ko gzippé), encapsulée dans un petit composant Angular maison piloté par Signals.
- **`ng2-charts`** : wrapper Angular supplémentaire souvent en décalage sur les versions majeures récentes d'Angular (Angular 22).
- **Apache ECharts** : très riche mais lourd (~300 Ko) pour 5 graphiques standards.

## Decision

Adopter **`chart.js` v4** utilisé directement via un composant standalone réutilisable (`ChartCanvasComponent`) avec enregistrement explicite (tree-shaking) des seuls contrôleurs et éléments nécessaires (`BarController`, `DoughnutController`, `BarElement`, `ArcElement`, `CategoryScale`, `LinearScale`, `Tooltip`, `Legend`), sans wrapper tiers.

Les visualisations non couvertes nativement par `chart.js` — comme le **calendrier / heatmap mensuel** de `Mon Espace` — sont implémentées en **CSS Grid natif**.

## Consequences

- **Positif** : dépendance unique légère et standard, zéro couplage à un wrapper Angular tiers, compatibilité immédiate avec Angular 22 et les Signals, gestion propre de la destruction des instances Canvas.
- **Négatif / Trade-off** : les tests unitaires sous `jsdom` ne disposent pas d'un contexte 2D Canvas complet ; le composant doit garder un garde-fou sur `getContext('2d')` et toute la logique analytique reste couverte par les tests unitaires des agrégateurs purs.
