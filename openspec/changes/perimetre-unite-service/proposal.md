## Why

Le fichier `Temps_passs_v2023-fullSIDI` regroupe plusieurs unités (Opérations, Produits, Développements Distribution). Aujourd'hui, un responsable de service voit les chiffres de tout le monde : aucune vue ne permet de ne regarder que SON unité, ni de lister SES équipes. Le filtre « Unité » n'existe nulle part, alors que la donnée `unite` est renseignée sur 100 % des lignes.

## What Changes

- Ajout d'un **périmètre « Unité »** global : un sélecteur dans l'en-tête de l'application, mémorisé en `localStorage` et pilotable par un paramètre d'URL `?unite=…` (lien partageable).
- Ce périmètre est appliqué **en amont des agrégateurs** : Dashboard Pilotage, Synthèses, CDG Suivi ESN et Mon Espace ne voient que les saisies de l'unité choisie.
- Nouvelle page **« Mon Service »** (`/mon-service`) : KPI de l'unité et tableau d'équipe listant les ressources de l'unité (type, site, jours saisis par mois, complétude, anomalies).
- Règles de rattachement : une **équipe = les ressources ayant au moins une saisie sous l'unité** ; le `Dpt` est ignoré ; une personne présente dans plusieurs unités apparaît dans chacune, avec uniquement les jours saisis sous cette unité (pas de double comptage).
- Par défaut, sans choix mémorisé, la vue reste **globale** (« Toutes les unités ») : aucun changement de comportement pour les utilisateurs existants.
- Le choix de l'unité est un confort de lecture, **pas un contrôle d'accès** (application locale, sans authentification).

## Capabilities

### New Capabilities
- `unit-scope`: périmètre global par unité (sélecteur, persistance, paramètre d'URL, filtrage amont de toutes les vues).
- `service-team-view`: page « Mon Service » avec KPI de l'unité et tableau d'équipe (ressources de l'unité).

### Modified Capabilities
<!-- Aucune exigence des specs existantes ne change : le filtre est transparent pour les vues. -->

## Impact

- `src/app/core/state/timesheet.store.ts` : état `activeUnit`, `availableUnits`, entrées filtrées par unité.
- `src/app/app.html`, `app.ts`, `app.routes.ts` : sélecteur d'unité dans l'en-tête, onglet et route `/mon-service`.
- Features existantes (`dashboard`, `developer-space`, `synthese-*`, `cdg-suivi-esn`) : lecture des entrées filtrées au lieu de `store.entries()`.
- Nouvel agrégateur d'équipe dans `src/app/core/aggregators/` et nouveau composant `features/service-team/`.
- Aucune nouvelle dépendance ; pas de changement de format d'import ni de stockage IndexedDB.
