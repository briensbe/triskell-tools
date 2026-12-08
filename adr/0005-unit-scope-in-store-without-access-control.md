# ADR-0005 : Périmètre par unité appliqué dans le store, sans contrôle d'accès

- **Statut** : accepted
- **Date** : 2026-12-08
- **Supersedes** : —

## Context

Un export Triskell regroupe plusieurs unités. Les responsables de service veulent ne voir que leur unité et leurs ressources. L'application est locale et sans authentification (ADR-0001) ; les exports sont fusionnés par tranche `(dpt, unite, annee, mois)` (ADR-0004), et aucune table de rattachement ressource → unité n'existe dans les sources.

## Decision

- Le périmètre « unité » est un état global du `TimesheetStore`, appliqué aux entrées **avant** tout agrégateur ; les vues consomment les entrées déjà filtrées.
- L'appartenance d'une ressource à une unité est dérivée des saisies (`unite` de chaque ligne) ; le `Dpt` n'intervient pas.
- Le choix d'unité est un filtre de lecture mémorisé localement et partageable par URL ; il n'est **pas** une frontière de sécurité.

## Consequences

- Toute nouvelle vue doit lire les entrées filtrées pour respecter le périmètre.
- Une ressource multi-unités apparaît dans chaque unité avec ses seuls jours sous cette unité.
- Si un vrai contrôle d'accès devient nécessaire, il imposera une nouvelle décision (backend ou chiffrement), qui supersédera celle-ci sur ce point.
