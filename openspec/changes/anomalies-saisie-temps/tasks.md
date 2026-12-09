## 1. Store et utilitaires de semaines

- [x] 1.1 Ajouter le `computed` `unitEntriesAllYears` dans `timesheet.store.ts` (`allEntries` ∩ `activeUnit`, sans filtre d'année) et le tester (unité vide = toutes les unités)
- [x] 1.2 Créer `core/utils/iso-week.utils.ts` (`isoWeekOf`, `mondayOf`, `weekKey`, `listWeeks`, parsing de `tri` en date locale à midi) avec des tests : S01 et S53 2026, semaine à cheval 2026/2027, bornes inversées

## 2. Agrégateur d'anomalies

- [x] 2.1 Ajouter les types du résultat (semaine, état `ok`/`anomaly`/`current`/`future`, indicateurs `incomplete`/`unsubmitted`, détail lundi → vendredi) dans `core/models/` et les exporter
- [x] 2.2 Implémenter `buildTimesheetAnomalies(entries, { startWeek, endWeek, today, excludeEndOfMission })` dans `core/aggregators/timesheet-anomalies.aggregator.ts`, l'exporter dans `index.ts`
- [x] 2.3 Tests de l'agrégateur, un par scénario de la spec `timesheet-anomalies` :
  - semaines complète, partielle et sans saisie ;
  - `Booked` / `Changed` en `NON_SOUMISE` ;
  - cumul des anomalies ;
  - semaine en cours et semaines futures sans anomalie ;
  - population sur les années couvertes ;
  - option « Exclure les fins de mission » ;
  - tri par nombre de semaines en anomalie

## 3. Adresses e-mail

- [x] 3.1 Créer `core/utils/resource-email.utils.ts` (`normalizeResourceLabel`, `splitResourceName`, `deriveEmail`) avec des tests couvrant tous les exemples de la spec `anomaly-mail-proposal`
- [x] 3.2 Créer `public/email-overrides.json` avec les 2 exceptions (« Martin DE RANCOURT », « Thomas VAN WYNENDAELE »)
- [x] 3.3 Créer `EmailDirectoryService` (chargement unique du fichier par `fetch`, repli sur un dictionnaire vide en cas d'erreur, `resolveEmail(label, type)` exception > déduction) avec des tests

## 4. Proposition de mail

- [x] 4.1 Créer `core/utils/anomaly-mail.utils.ts` (`buildAnomalyMail` → `{ subject, body }`, `buildMailtoUrl`) avec des tests : sujet sur une ou plusieurs semaines, lignes `INCOMPLETE` / `NON_SOUMISE` / cumul, encodage et `%0D%0A`, détection de dépassement des 2 000 caractères

## 5. Page « Anomalies de saisie »

- [x] 5.1 Créer le composant `features/anomalies-saisie/` :
  - filtres semaine début/fin (défaut : 4 semaines avant la semaine en cours + la semaine en cours), type d'anomalie, « Afficher toute la population », « Exclure les fins de mission » ;
  - compteur des ressources en anomalie ;
  - date d'export la plus récente affichée ;
  - état vide sans données
- [x] 5.2 Grille ressource × semaine (total, badges d'anomalie, états « en cours » et « ignorée ») avec une ligne dépliable pour le drill-down jour par jour
- [x] 5.3 Panneau mail par ressource : destinataire, sujet et corps éditables (en mémoire uniquement), bouton « Ouvrir dans mon client mail » (`mailto:`), avertissement et bouton « Copier le corps » au-delà de 2 000 caractères
- [x] 5.4 Ajouter la route `/anomalies-saisie` dans `app.routes.ts` et l'onglet dans `app.html`
- [x] 5.5 Test du composant : rendu de la grille, filtre par type, génération du lien `mailto:`

## 6. Vérification

- [x] 6.1 Lancer les tests (`pnpm test`) et le build, corriger les échecs
- [x] 6.2 Valider manuellement avec les exports de `private/` :
  - anomalies cohérentes avec le calendrier de « Mon Espace » ;
  - adresses correctes pour les 7 cas confirmés ;
  - ouverture du client mail
