## 1. Socle projet et modèles de domaine

- [ ] 1.1 Installer la dépendance `fflate` via `pnpm add fflate`
- [ ] 1.2 Définir les modèles TypeScript stricts dans `src/app/core/models/` (`TimesheetEntry`, `DatasetMetadata`, `TimesheetDataset`, types de statuts, types de parents directs et structures de synthèse des 4 vues)
- [ ] 1.3 Mettre en place les variables CSS globales et les styles de base (typographie, palette, tableaux denses, colonnes/en-têtes figés) dans `src/styles.css` en CSS standard natif (sans TailwindCSS)

## 2. Parsing OpenXML et cache local IndexedDB

- [ ] 2.1 Implémenter le parseur OpenXML `src/app/core/parsers/triskell-xlsm.parser.ts` utilisant `fflate` et `DOMParser` pour localiser et lire `$$trk_Temps Passés V2023`, résoudre les chaînes partagées (`sharedStrings.xml`), valider les 24 colonnes attendues et normaliser chaque ligne en `TimesheetEntry`
- [ ] 2.2 Écrire les tests unitaires Vitest du parseur (fichier `.xlsm`/`.xlsx` valide, extension/archive invalide, feuille manquante, colonnes manquantes, normalisation des nombres/dates/cellules vides)
- [ ] 2.3 Implémenter `src/app/core/storage/timesheet-cache.service.ts` pour enregistrer, restaurer et vider le jeu de données courant dans `IndexedDB` (`triskell-tools-db`) avec dégradation gracieuse si le stockage est vidé par GPO ou indisponible
- [ ] 2.4 Écrire les tests unitaires Vitest du service de cache `IndexedDB` (y compris la dégradation gracieuse en cas d'erreur)

## 3. Store applicatif, écran d'import et navigation

- [ ] 3.1 Implémenter `src/app/core/state/timesheet.store.ts` avec Angular Signals (état de chargement, erreur, `dataset`, restauration initiale depuis `IndexedDB`, actions `loadFile` et `clearDataset`)
- [ ] 3.2 Créer le composant d'import `src/app/features/import/` (`.ts`, `.html`, `.css`) gérant le glisser-déposer, le sélecteur `.xlsm`/`.xlsx`, l'indicateur de chargement et l'affichage des erreurs explicites
- [ ] 3.3 Mettre à jour `src/app/app.ts`, `src/app/app.html`, `src/app/app.css` et `src/app/app.routes.ts` pour intégrer le shell applicatif (en-tête avec métadonnées du fichier chargé, bouton *"Changer de fichier / Vider"*, navigation entre les 4 vues)

## 4. Moteurs d'agrégation purs (et tests Vitest)

- [ ] 4.1 Implémenter l'agrégateur pur de `Synthèse Feuille de Temps` (arbre 6 niveaux `Unité > Activité racine > Libellé parent direct > Libellé contribution > Ressource > Tâche` × dates, filtre par statut et par mois, arrondi contrôlé) et ses tests unitaires
- [ ] 4.2 Implémenter l'agrégateur pur de `CDG Suivi ESN` (groupement `Dpt > Unité` × `Mois 1..12 + Total`, filtre par défaut `Type = Externe` hors `Jours fériés`, calcul `ETP = jours / 206` avec base configurable, filtres ressource/type/activité racine) et ses tests unitaires
- [ ] 4.3 Implémenter l'agrégateur pur de `Synthèse Ressource` (groupement `Unité > Ressource` × `Mois > Statut feuille de temps`, sous-totaux mensuels, total général, filtres recherche/type/site) et ses tests unitaires
- [ ] 4.4 Implémenter l'agrégateur pur de `Synthèse Site` (groupement `Unité > Code activité racine > Activité racine > Code parent direct > Libellé parent direct > Type parent direct` × `Mois 1..12 + Total`, filtres par type de parent direct et recherche textuelle) et ses tests unitaires

## 5. Vues de synthèse (composants Angular standalone)

- [ ] 5.1 Créer la vue `src/app/features/synthese-feuille-temps/` (`.ts`, `.html`, `.css`) avec arborescence **repliée par défaut au niveau `Unité`**, boutons *Tout déplier / Tout replier*, sélecteur de mois/année, filtre par statut et bandeau d'avertissement sur la consolidation (`Submitted` / `Re-Submitted`)
- [ ] 5.2 Créer la vue `src/app/features/cdg-suivi-esn/` (`.ts`, `.html`, `.css`) affichant les filtres (`Ressource`, `Type de ressource`, `Activité racine`), le tableau des jours saisis et le tableau des ETP ESN (base 206j)
- [ ] 5.3 Créer la vue `src/app/features/synthese-ressource/` (`.ts`, `.html`, `.css`) avec en-têtes groupés `Mois > Statut`, sous-totaux mensuels, ligne `Total général`, filtres (recherche, Interne/Externe, Site) et rappel de consolidation
- [ ] 5.4 Créer la vue `src/app/features/synthese-site/` (`.ts`, `.html`, `.css`) avec tableau mensuel par activité racine / parent direct, badges de type (`Lot`, `Evolution`, `Maintenance`, `Activité Récurrente`, `Activité Non Productive`), filtres et ligne `Total général`

## 6. Vérification finale

- [ ] 6.1 Vérifier les résultats des 4 agrégateurs sur le fichier réel de référence (`private/Temps_passs_v2026-Janvier-Novembre.xlsm`) pour confirmer la concordance exacte des totaux (ex. 4 932,42 jours externes et 23,94 ETP sur `CDG_Suivi_ESN`)
- [ ] 6.2 Exécuter `pnpm test` et `pnpm build` et vérifier qu'il n'y a aucune erreur TypeScript ni régression
