## Context

L'application est 100 % locale (ADR-0001) et fusionne plusieurs exports par tranche `(dpt, unite, annee, mois)` (ADR-0004). Le `TimesheetStore` expose `allEntries` (toutes années) et `entries` (année active) ; toutes les vues et agrégateurs lisent `store.entries()`. Le champ `unite` est présent sur 100 % des lignes de l'export actuel (3 unités, 83 ressources, aucune ressource multi-unités pour l'instant). Le `Dpt` est parfois vide et n'est pas utile ici. La feuille « Unité d'appartenance » du classeur est vide : il n'existe pas de table de rattachement ressource → unité, seule `unite` des saisies fait foi. Il n'y a pas d'authentification.

## Goals / Non-Goals

**Goals:**
- Permettre à chaque service de voir simplement SON dashboard et SES équipes.
- Appliquer le périmètre de façon uniforme à toutes les vues, sans dupliquer de logique de filtrage.
- Conserver le comportement actuel par défaut (vue globale).

**Non-Goals:**
- Contrôle d'accès, authentification, masquage de données sensibles.
- Table de rattachement importée, sous-équipes (par chantier, activité…).
- Filtre par `Dpt`.
- Multi-sélection d'unités.

## Decisions

### D1 — Le périmètre vit dans le store, en amont des vues
Ajout dans `TimesheetStore` de `activeUnit` (signal), `availableUnits` (computed sur les entrées de l'année active) et `scopedEntries` (entrées de l'année active filtrées par unité). Les features lisent `scopedEntries` à la place de `entries`.
*Alternatives* : filtre local par page (incohérent d'une page à l'autre, à refaire à chaque navigation) ; filtre dans chaque agrégateur (duplication). `entries` reste inchangé pour les usages qui ont besoin de la vue non filtrée (liste des unités, métadonnées d'en-tête).

### D2 — Équipe dérivée des saisies
L'équipe d'une unité = ressources distinctes avec au moins une saisie sous cette unité. Une ressource multi-unités apparaît dans chacune, avec les seuls jours de cette unité : le filtrage par ligne rend le double comptage impossible par construction.
*Alternative* : table de rattachement importée — écartée, la feuille source est vide.

### D3 — Persistance et URL
Valeur mémorisée en `localStorage` (clé `triskell-tools:active-unit`, dégradation gracieuse comme `mon-espace`) et paramètre `?unite=` lu au démarrage, prioritaire. Une unité absente des données retombe sur « Toutes les unités ». Le défaut est la vue globale pour ne rien changer aux utilisateurs actuels.

### D4 — Page « Mon Service » dédiée
Nouvelle route `/mon-service` avec un agrégateur `buildServiceTeam(entries, unit)` dans `core/aggregators/` (pur, testable) : lignes par ressource (type, site, jours par mois, total, complétude, anomalies) et KPI réutilisant les règles de `buildDashboardAnalytics`. Les graphiques détaillés restent dans le Dashboard, déjà filtré par D1.
*Alternative* : transformer le Dashboard en écran service — écartée, il sert aussi la vue globale.

### D5 — Pas de contrôle d'accès
Le sélecteur est un filtre de lecture ; tous les exports restent chargés en mémoire. Un libellé l'indique dans l'interface.

## Risks / Trade-offs

- [Oubli d'une vue qui lit encore `entries()`] → remplacer toutes les lectures par `scopedEntries` et couvrir par des tests de non-régression avec vue globale.
- [Unité absente de l'année active après changement d'année] → recalcul de `availableUnits` et repli sur la vue globale.
- [Ressource dont `unite` change dans l'année] → apparaît dans les deux équipes, comportement voulu.
- [Perception de sécurité] → libellé explicite « filtre de lecture, pas un contrôle d'accès ».

## Migration Plan

Aucune migration de données (ni IndexedDB, ni format d'import). Le défaut « Toutes les unités » préserve le comportement actuel ; un retour arrière consiste à retirer le sélecteur et à relire `entries`.

## Open Questions

- Défaut au premier lancement : la vue globale est retenue par hypothèse ; une invitation à choisir une unité pourrait être préférée.
- Pas d'ADR en vigueur à revoir : ADR-0001 à ADR-0004 restent compatibles.
