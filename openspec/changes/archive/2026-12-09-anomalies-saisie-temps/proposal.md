## Why

Le radar d'anomalies du Dashboard et la page « Mon Service » comptent des jours incomplets ou non consolidés, mais uniquement par mois ou sur l'année, et ne voient pas les journées sans aucune saisie. Un responsable ne peut donc pas savoir, semaine par semaine, qui n'a pas saisi ou pas soumis ses temps, ni relancer facilement les personnes concernées : il recompose aujourd'hui la liste et les mails à la main.

## What Changes

- Nouvelle page **« Anomalies de saisie »** (`/anomalies-saisie`), dans la navigation principale, soumise au périmètre d'unité global existant.
- **Population de référence** : les ressources présentes dans l'export pour le périmètre courant. Une option (désactivée par défaut) permet d'exclure les ressources dont le libellé contient « (Fin de mission) ».
- **Filtres** : semaine de début et semaine de fin (semaines ISO, du lundi au vendredi).
- **Détection par ressource et par semaine**, avec la date du jour comme référence :
  - `INCOMPLETE` : semaine passée totalisant moins de 5 j saisis, une semaine sans aucune saisie comprise (les jours fériés sont saisis par les personnes) ;
  - `NON_SOUMISE` : au moins une saisie de la semaine au statut non consolidé (`Booked`, `Changed`, …) ;
  - les deux anomalies peuvent se cumuler ;
  - la semaine en cours n'est jamais en anomalie tant que le mois de la date du jour n'est pas terminé ; les semaines suivantes sont ignorées.
- **Vue en grille ressource × semaine** avec drill-down par personne : semaines en anomalie, jours saisis, jours non soumis.
- **Proposition de mail par personne** (sujet et corps listant les semaines et les anomalies), avec destinataire modifiable à la main, ouverte dans le client mail par défaut via un lien `mailto:`.
- **Déduction de l'adresse e-mail** à partir du libellé `Ressource` (`Prénom NOM`) :
  - Interne : `prenom.nom@ca-titres.fr` ; Externe : `prenom.nom-ext@ca-titres.fr` ;
  - suffixe entre parenthèses retiré, accents retirés, minuscules, espaces multiples réduits ;
  - les mots du nom sont reliés par `-`, les tirets sont conservés et les apostrophes retirées ;
  - les adresses qui ne suivent pas cette règle sont listées dans un fichier d'exceptions embarqué dans `public/`.

## Capabilities

### New Capabilities
- `timesheet-anomalies`: page « Anomalies de saisie » (population de référence, filtres de semaines, règles de détection hebdomadaire, grille et drill-down).
- `anomaly-mail-proposal`: déduction de l'adresse e-mail, fichier d'exceptions, génération du sujet et du corps du mail, ouverture via `mailto:`.

### Modified Capabilities
<!-- Aucune : le radar du Dashboard et la page Mon Service restent inchangés. -->

## Impact

- `src/app/core/state/timesheet.store.ts` : nouveau `computed` `unitEntriesAllYears` (toutes années ∩ unité active).
- Nouvel agrégateur hebdomadaire dans `src/app/core/aggregators/`.
- Nouveaux utilitaires dans `src/app/core/utils/` : semaines ISO, normalisation de nom et adresse e-mail, construction du `mailto:`.
- Nouveau composant `src/app/features/anomalies-saisie/`, et ajout de la route et de l'onglet dans `app.routes.ts` et `app.html`.
- Nouveau fichier statique `public/email-overrides.json` (2 exceptions connues), chargé au démarrage de la page.
- Aucune nouvelle dépendance, aucun changement du format d'import ni du stockage IndexedDB.
- Limite connue : la longueur des URL `mailto:` varie selon les clients mail (environ 2 000 caractères) ; le corps doit rester synthétique.
