## Why

Dans la vue **Synthèse Feuille de Temps**, l'utilisateur ne dispose actuellement que de deux actions globales (« Tout déplier » et « Tout replier ») pour naviguer dans une arborescence à 6 niveaux (`Unité › Activité racine › Parent › Contribution › Tâche › Ressource`). Lorsqu'il souhaite analyser les temps à un niveau intermédiaire (par exemple au niveau `Activité racine`, `Parent` ou `Tâche`), il doit soit déplier manuellement de nombreuses branches, soit tout déplier et perdre la lisibilité.

## What Changes

- Rendre interactif le fil d'Ariane dans l'en-tête du tableau de la vue **Synthèse Feuille de Temps** (`Unité › Activité racine › Parent › Contribution › Tâche › Ressource`) afin qu'un clic sur un niveau déplie ou replie l'ensemble de l'arborescence jusqu'à cette profondeur.
- Mettre en évidence visuellement les niveaux actifs jusqu'au niveau cible sélectionné dans l'en-tête.
- Maintenir le niveau cible actif lors des changements de filtres (`Statut`, `Mois`, `Recherche`) afin que tous les nœuds affichés restent cohérents avec la profondeur demandée.
- Gérer un état **Personnalisé** dès qu'un nœud est déplié ou replié manuellement (`▸` / `▾`), avec retour automatique à l'état nominal si l'écart est annulé ou dès qu'un niveau du fil d'Ariane est sélectionné.
- Supprimer les boutons `Tout déplier` et `Tout replier` de la barre de filtres, remplacés avantageusement par le fil d'Ariane interactif (`Unité` = tout replier, `Ressource` = tout déplier).
- Aligner la spécification `timesheet-summary-views` sur l'ordre hiérarchique actuel (`Tâche › Ressource`).

## Capabilities

### New Capabilities
<!-- Aucune nouvelle capacité autonome : le changement enrichit la vue Synthèse Feuille de Temps existante. -->

### Modified Capabilities
- `timesheet-summary-views`: mise à jour du requirement `Vue Synthèse Feuille de Temps hiérarchique et repliable` pour refléter l'ordre `Tâche › Ressource`, le dépliement par niveau via le fil d'Ariane cliquable en en-tête, la persistance du niveau cible face aux filtres et la gestion de l'état personnalisé.

## Impact

- Composant Angular : `src/app/features/synthese-feuille-temps/synthese-feuille-temps.component.ts`, `.html` et `.css`.
- Tests unitaires : ajout de tests couvrant la logique d'état de dépliement par niveau, la cohérence lors du filtrage et les surcharges manuelles (`Personnalisé`).
- Aucun impact sur le parser Excel, le modèle de données ou les autres vues de synthèse.
