## Why

Le suivi des temps passés de l'unité repose actuellement sur un classeur Excel à macros (`.xlsm`) exporté depuis Triskell (~19 500 lignes et 4 tableaux croisés dynamiques). L'ouverture, l'actualisation des TCD et le filtrage dans Excel sont lourds et peu ergonomiques au quotidien. Cette V1 transforme ce classeur en une application web Angular 100 % locale permettant de charger le fichier directement dans le navigateur pour consulter les 4 synthèses existantes, tout en posant un socle de données modulaire prêt pour un futur dashboard analytique V2 (graphiques, KPIs, vues dédiées développeurs et managers).

## What Changes

- **Import local de fichiers Triskell (`.xlsm` / `.xlsx`)** : écran d'accueil avec glisser-déposer et sélecteur de fichier, décompression et parsing OpenXML côté navigateur (via `fflate` et `DOMParser`), validation de l'onglet source `$$trk_Temps Passés V2023` (24 colonnes attendues), et affichage immédiat des métadonnées du fichier chargé (nom, période couverte, nombre de lignes et de ressources).
- **Cache de session local (`IndexedDB`)** : persistance locale des données parsées pour éviter un rechargement à chaque rafraîchissement de page, avec bouton dédié pour charger un nouveau fichier ou vider le cache (adapté aux postes soumis à une GPO purgeant le stockage navigateur à la fermeture).
- **Reproduction fidèle des 4 vues existantes** accessibles par navigation dédiée :
  1. **Synthèse Feuille de Temps** : arborescence hiérarchique (`Unité > Activité racine > Libellé parent direct > Libellé contribution > Ressource > Tâche`) **repliée par défaut au niveau `Unité`**, croisée par jour avec sélecteur de mois/période, filtre par statut de feuille de temps et rappel de la règle de consolidation (`Submitted` / `Re-Submitted`).
  2. **CDG Suivi ESN** : suivi mensuel des jours saisis par les ressources `Externe` (hors jours fériés) et calcul automatique des ETP ESN (base 206 jours/an), avec filtres par ressource, type de ressource et activité racine.
  3. **Synthèse Ressource** : matrice `Unité > Ressource` × `Mois > Statut feuille de temps` (`Submitted`, `Re-Submitted`, `Booked`, `Changed`) avec sous-totaux mensuels et total général.
  4. **Synthèse Site** : matrice `Unité > Code activité racine > Activité racine > Code parent direct > Libellé parent direct > Type parent direct` × `Mois` (1 à 12) et total général.
- **Interface en CSS standard natif** : mise en page sobre, lisible et réactive reposant exclusivement sur du CSS standard (variables CSS, Grid, Flexbox), sans TailwindCSS.

## Capabilities

### New Capabilities

- `triskell-file-import`: Import côté client de fichiers Excel Triskell (`.xlsm` / `.xlsx`), parsing OpenXML léger de l'onglet `$$trk_Temps Passés V2023`, normalisation typée des lignes de temps et mise en cache locale via IndexedDB.
- `timesheet-summary-views`: Consultation interactive des 4 vues de synthèse reproduisant les TCD du classeur Excel (`Synthèse_Feuille_De_Temps`, `CDG_Suivi_ESN`, `Synthèse ressource`, `Synthèse site`) avec filtrage et arborescence repliable.

### Modified Capabilities

*(Aucune — premier changement fonctionnel du projet.)*

## Impact

- **Code applicatif (`src/app/`)** : création de la couche domaine/modèles (`core/models`), du parser OpenXML et du service IndexedDB (`core/services`), du store Angular basé sur les Signals (`core/state`), du shell de navigation et des 4 composants de vues (`features/`).
- **Dépendances (`package.json`)** : ajout d'une unique dépendance runtime légère `fflate` (licence MIT, ~8 Ko) pour la décompression ZIP côté navigateur.
- **Styles (`src/styles.css` et feuilles `.css` par composant)** : mise en place d'un socle de variables CSS natives sans framework utilitaire.
- **Périmètre exclu de la V1 (préparé pour la V2)** : graphiques analytiques, KPIs avancés, vue personnelle Développeur, alertes d'anomalies automatiques, export `.xlsx` stylé et backend/partage multi-utilisateurs.
