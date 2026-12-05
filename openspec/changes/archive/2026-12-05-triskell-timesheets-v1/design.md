## Context

Le projet `triskell-tools` est une application Angular 22 autonome (`standalone: true`, TypeScript strict, Vitest) actuellement au stade de squelette vierge. Le besoin métier consiste à remplacer un classeur Excel à macros (`.xlsm`) généré par Triskell, qui contient une table brute unique (`$$trk_Temps Passés V2023`, ~19 500 lignes × 24 colonnes) et 4 tableaux croisés dynamiques (TCD) de synthèse.

Contraintes structurantes identifiées :
- **Mode 100 % local (zéro backend)** : les données de temps passés restent exclusivement dans le navigateur de l'utilisateur.
- **Environnement poste d'entreprise (GPO)** : le stockage local du navigateur peut être purgé automatiquement à la fermeture. Le cache local sert donc à la fluidité en cours de session, jamais comme source de vérité permanente.
- **Standard au maximum** : CSS standard natif uniquement (pas de TailwindCSS), dépendances minimales et maintenues sur le registre npm public (pas de SheetJS `0.18.5` figé avec CVEs).
- **Évolutivité V2** : le modèle de données et les agrégations doivent être découplés des vues V1 afin de brancher ultérieurement un dashboard analytique (graphiques, KPIs, vue Développeur, vue Manager).

## Goals / Non-Goals

**Goals:**
- Parser un fichier `.xlsm` ou `.xlsx` Triskell de ~20 000 lignes directement dans le navigateur en moins d'une seconde.
- Reproduire fidèlement les agrégations, hiérarchies et règles métier des 4 onglets TCD existants (`Synthèse_Feuille_De_Temps`, `CDG_Suivi_ESN`, `Synthèse ressource`, `Synthèse site`).
- Offrir une ergonomie nettement supérieure à Excel sur les tableaux volumineux (notamment l'arborescence repliée par défaut au niveau `Unité` et le filtrage mensuel sur `Synthèse_Feuille_De_Temps`).
- Persister les données parsées en `IndexedDB` pendant la session tout en gérant gracieusement un stockage vide ou indisponible.
- Structurer la couche domaine en fonctions pures facilement testables avec Vitest.

**Non-Goals:**
- Exécuter ou analyser les macros VBA du fichier `.xlsm` (les macros Excel ne servent qu'à rafraîchir les TCD).
- Implémenter dès la V1 des graphiques, KPIs analytiques, vue personnelle Développeur ou export `.xlsx` stylé (réservés à la V2).
- Mettre en place une authentification, une base de données distante ou un partage multi-utilisateurs.

## Decisions

### 1. Parsing OpenXML maison léger avec `fflate` (au lieu de SheetJS, `exceljs` ou `tabularjs`)
- **Choix** : utiliser `fflate` (~8 Ko, MIT, maintenu sur npm) pour décompresser l'archive ZIP `.xlsm`/`.xlsx`, puis lire `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/sharedStrings.xml` et la feuille cible `$$trk_Temps Passés V2023` via un parseur OpenXML dédié (utilisant `DOMParser` natif ou un parseur XML léger).
- **Justification** :
  - `xlsx` (SheetJS) sur npm est figé en `0.18.5` (2022) avec des vulnérabilités connues ; ses versions récentes ne sont distribuées que hors npm.
  - `@protobi/exceljs` est lourd (~500 Ko) et surdimensionné pour de la lecture seule sans formules.
  - `read-excel-file` ne supporte pas `.xlsm`.
  - L'onglet `$$trk_Temps Passés V2023` ne contient aucune formule : uniquement des valeurs brutes (chaînes partagées et nombres). Un parseur dédié reste sous ~150 lignes de TypeScript strict, sans polyfill Node, facilement testable unitairement.
- **Alternative écartée** : `tabularjs` (bon candidat généraliste, mais plus jeune et moins maîtrisable qu'un parseur ciblé avec `fflate`).

### 2. Modèle de données canonique et moteur d'agrégation en fonctions pures
- **Choix** : convertir chaque ligne de `$$trk_Temps Passés V2023` en un objet typé `TimesheetEntry` (24 champs normalisés : nombres pour `tempsSaisi`, `mois`, `annee`, chaîne ISO/tri `YYYYMMDD` pour les dates, union stricte pour `typeRessource`, `statutFeuilleTemps`, `typeParentDirect`).
- **Architecture** :
  ```text
  src/app/
    core/
      models/        -> TimesheetEntry, DatasetMetadata, types de vues
      parsers/       -> triskell-xlsm.parser.ts (fflate + OpenXML)
      aggregators/   -> 4 moteurs purs (un par vue V1, reutilisables en V2)
      storage/       -> timesheet-cache.service.ts (IndexedDB)
      state/         -> timesheet.store.ts (Angular Signals)
    features/
      import/        -> ecran d'accueil & barre d'import rapide
      synthese-feuille-temps/
      cdg-suivi-esn/
      synthese-ressource/
      synthese-site/
  ```
- **Justification** : la séparation stricte `parsers` -> `state (Signals)` -> `aggregators (fonctions pures)` -> `features (composants standalone)` garantit une testabilité maximale avec Vitest et permet d'ajouter des agrégateurs analytiques V2 sans toucher à l'import ni au stockage.

### 3. Persistance locale via `IndexedDB` avec dégradation gracieuse
- **Choix** : stocker le jeu de données courant (`metadata` + tableau `entries`) dans une base `IndexedDB` dédiée (`triskell-tools-db`, object store `datasets`, clé `current`).
- **Justification** : `localStorage` est plafonné à ~5 Mo et synchrone (bloquant sur 19 500 lignes). `IndexedDB` gère aisément plusieurs dizaines de Mo de façon asynchrone. En cas d'échec ou de purge par GPO, le service retombe silencieusement sur l'état mémoire et affiche directement la zone d'import.

### 4. Ergonomie de `Synthèse_Feuille_De_Temps` (arborescence repliée & filtre temporel)
- **Choix** : construire un arbre hiérarchique à 6 niveaux (`Unité > Activité racine > Libellé parent direct > Libellé contribution > Ressource > Tâche`), **replié par défaut au niveau `Unité`**, avec actions *Tout déplier / Tout replier* et sélecteur de période par mois (ou année complète).
- **Justification** : afficher à plat 1 332 lignes × 261 colonnes de jours dégraderait à la fois la lisibilité et les performances DOM. Le repliement par défaut au niveau `Unité` offre une synthèse immédiate et un drill-down fluide à la demande.

### 5. Styles en CSS standard natif
- **Choix** : utiliser exclusivement du CSS standard (variables CSS dans `src/styles.css`, Grid, Flexbox, `position: sticky` pour les en-têtes et premières colonnes de tableaux) avec la structure séparée `.ts`, `.html`, `.css` pour chaque composant.
- **Justification** : conforme aux règles d'architecture du projet, zéro dépendance CSS externe, maîtrise fine des tableaux denses et des colonnes figées.

## Risks / Trade-offs

- **[Variation de nom d'onglet ou de colonnes lors d'une future version Triskell]** → Valider explicitement les en-têtes attendus lors de l'import, rechercher `$$trk_Temps Passés V2023` (avec fallback contrôlé si le préfixe `$$trk_Temps Passés` change de millésime), et afficher un message d'erreur détaillé listant les colonnes manquantes.
- **[Précision flottante sur les sommes de temps en jours (ex. `0.125`, `0.33`)]** → Arrondir systématiquement à l'affichage (2 à 3 décimales utiles) et éviter l'accumulation d'artefacts binaires (`21.999999999999996`) via un arrondi contrôlé (`Math.round(val * 10000) / 10000`).
- **[Rendu DOM sur `Synthèse_Feuille_De_Temps` lorsque l'utilisateur déplie toute l'année]** → Limiter le rendu par défaut au niveau `Unité` replié et proposer un filtre par mois actif ou rapide afin de garder un nombre de cellules DOM raisonnable.
- **[Purge du stockage navigateur par GPO d'entreprise]** → Traiter `IndexedDB` comme un cache opportuniste non bloquant et maintenir un bouton *"Charger un fichier"* accessible en permanence dans l'en-tête.
- **[Filtre exact de `CDG_Suivi_ESN`]** → Reproduire les filtres par défaut observés dans le TCD (`Type de ressource = Externe`, exclusion de `Jours fériés`, division par 206 pour les ETP) tout en laissant les filtres (`Ressource`, `Type de ressource`, `Activité racine`, base ETP configurable par défaut à `206`) ajustables dans l'interface.
