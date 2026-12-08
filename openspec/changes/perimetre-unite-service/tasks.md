## 1. Périmètre unité dans le store

- [x] 1.1 Ajouter dans `timesheet.store.ts` les signaux/computed `activeUnit`, `availableUnits` et `scopedEntries` (filtre sur `unite` de l'année active)
- [x] 1.2 Persister `activeUnit` dans `localStorage` (clé `triskell-tools:active-unit`) avec dégradation gracieuse, et lire le paramètre d'URL `?unite=` au démarrage (prioritaire)
- [x] 1.3 Replier sur « Toutes les unités » si l'unité est absente des données (changement d'année, source supprimée)
- [x] 1.4 Tests du store : liste des unités, filtrage, repli, priorité URL, stockage indisponible

## 2. Sélecteur dans l'en-tête

- [x] 2.1 Ajouter le sélecteur d'unité et le libellé « filtre de lecture » dans `app.html` / `app.ts` / `app.css`
- [x] 2.2 Synchroniser le paramètre d'URL `unite` à la sélection

## 3. Application du périmètre aux vues existantes

- [x] 3.1 Remplacer `store.entries()` par `store.scopedEntries()` dans Dashboard, Mon Espace, Synthèse Feuille de Temps, CDG Suivi ESN, Synthèse Ressource et Synthèse Site
- [x] 3.2 Restreindre le sélecteur de ressource de Mon Espace aux ressources de l'unité
- [x] 3.3 Vérifier la non-régression en vue globale (comportement identique à l'existant)

## 4. Page « Mon Service »

- [x] 4.1 Créer l'agrégateur `buildServiceTeam` dans `core/aggregators/` (lignes par ressource : type, site, jours par mois, total, complétude, anomalies ; KPI du service) et l'exporter dans `index.ts`
- [x] 4.2 Tests de l'agrégateur : équipe, `Dpt` vide ignoré, ressource multi-unités sans double comptage, cohérence des KPI avec le Dashboard
- [x] 4.3 Créer le composant `features/service-team/` (KPI, tableau triable, recherche par nom, ligne de total, message si aucune unité active)
- [x] 4.4 Ajouter la route `/mon-service` dans `app.routes.ts` et l'onglet dans `app.html`

## 5. Vérification

- [x] 5.1 Lancer les tests (`pnpm test`) et le build, corriger les échecs
- [x] 5.2 Valider manuellement avec `Temps_passs_v2023-fullSIDI-Déc.08-12-2026.xlsm` : 3 unités, équipes cohérentes, vue globale inchangée
