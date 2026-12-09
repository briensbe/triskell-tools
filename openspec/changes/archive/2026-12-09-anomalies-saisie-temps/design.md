## Context

Les anomalies de saisie sont aujourd'hui calculées à deux endroits :
- le radar du Dashboard (`analytics-dashboard.aggregator.ts`), par mois ;
- la page « Mon Service » (`service-team.aggregator.ts`), sur l'année.

Les deux ne comptent que les journées présentes dans l'export (`0 < total < 1`) : une journée ou une semaine sans aucune saisie est invisible. Les données sont à la maille jour (`tri` = `YYYYMMDD`) et les absences comme les jours fériés sont saisis par les personnes, sous forme d'activités non productives.

Le store expose :
- `allEntries` (toutes sources fusionnées, toutes années) ;
- `entries` (année active) ;
- `scopedEntries` (année active ∩ unité active, cf. ADR-0005).

L'export ne contient aucune adresse e-mail. Les libellés `Ressource` suivent le format `Prénom NOM` (nom en majuscules), avec parfois un suffixe `(Fin de mission)` ou `(Société)`. Sur les 100 ressources des exports actuels, seules 2 adresses réelles s'écartent de la règle de déduction.

ADR en vigueur pris en compte :
- ADR-0001 : tout local, IndexedDB purgé par GPO ;
- ADR-0004 : fusion multi-sources ;
- ADR-0005 : périmètre d'unité dans le store, sans contrôle d'accès.

## Goals / Non-Goals

**Goals:**
- Calculer les anomalies par ressource et par semaine ISO (`INCOMPLETE`, `NON_SOUMISE`), sur une période choisie, avec la date du jour comme référence.
- Afficher une grille ressource × semaine avec drill-down jour par jour.
- Générer un mail de relance par personne, avec une adresse déduite ou surchargée, ouvert via `mailto:`.

**Non-Goals:**
- Envoi d'e-mails par l'application (SMTP, Graph API) ou envoi groupé.
- Persistance des corrections d'adresse saisies à la main (IndexedDB purgé).
- Prise en compte des temps partiels, dates d'arrivée ou de départ : 5 j attendus pour toute semaine passée.
- Modification du radar du Dashboard ou de la page « Mon Service ».

## Decisions

### D1. Source des données : nouveau `computed` `unitEntriesAllYears` dans le store
Le store expose `unitEntriesAllYears` = `allEntries` ∩ `activeUnit`, sans filtre d'année. L'agrégateur le consomme. Les semaines ISO chevauchent les années (S53 2026 va jusqu'au 3 janvier 2027) et la période choisie peut couvrir deux années. Le filtrage par unité reste dans le store, conformément à l'ADR-0005.
- *Alternative écartée* : `scopedEntries`, qui tronquerait les semaines de fin et de début d'année.
- *Alternative écartée* : filtrer par unité dans le composant, ce qui contredit l'ADR-0005 (les vues consomment des entrées déjà filtrées).

### D2. Agrégateur pur `buildTimesheetAnomalies(entries, options)`
Il est placé dans `core/aggregators/timesheet-anomalies.aggregator.ts`. Ses options sont `startWeek`, `endWeek`, `today`, `excludeEndOfMission`. La date `today` est injectée pour rendre les tests déterministes. Il renvoie, pour chaque ressource, ses semaines et, pour chaque semaine :
- l'état : `ok` | `anomaly` | `current` | `future` ;
- les indicateurs `incomplete` et `unsubmitted` ;
- `totalDays` ;
- le détail lundi → vendredi (total et statuts par jour).

Il renvoie aussi la liste des semaines de la période. Ce choix suit le modèle des agrégateurs existants : fonctions pures et testées, composants légers.

### D3. Semaines ISO 8601 calculées sans dépendance
De petits utilitaires dans `core/utils/iso-week.utils.ts` :
- `isoWeekOf(date)` renvoie `{ year, week }` ;
- `mondayOf(year, week)` ;
- `weekKey` au format `"2026-W47"`, triable ;
- `listWeeks(start, end)`.

La date d'une saisie vient de `tri` (`YYYYMMDD`), interprétée en date locale à midi pour éviter les décalages de fuseau. Une saisie sans `tri` valide est ignorée.
- *Alternative écartée* : `date-fns`. C'est une dépendance pour 4 fonctions, contraire à la sobriété des ADR-0002/0003.

### D4. Règles d'évaluation
Pour chaque couple ressource × semaine :
- `total` = somme de `tempsSaisi` de toutes les saisies datées du lundi au dimanche ;
- `incomplete` = `total < 4.999` ;
- `unsubmitted` = au moins une saisie dont le statut est hors de `CONSOLIDATED_TIMESHEET_STATUSES`.

Seules les semaines dont le dimanche est antérieur à `today` sont évaluées. La semaine contenant `today` est `current`, sans anomalie. Les semaines suivantes sont `future`, sans anomalie.

La population est l'ensemble des ressources (clé `idRessource || ressource`) ayant au moins une saisie dans l'unité sur les années civiles couvertes par la période. On réutilise `roundDays` pour les sommes.

### D5. Adresse e-mail : règle de convention + exceptions statiques
`core/utils/resource-email.utils.ts` :
- `normalizeResourceLabel(label)` : suppression de `(…)`, des espaces multiples, trim ;
- `splitResourceName(label)` : les mots entièrement en majuscules forment le nom, les autres le prénom ;
- `deriveEmail(label, type)` :
  - suppression des accents par `normalize('NFD')` et retrait des diacritiques, puis des apostrophes ;
  - minuscules ;
  - mots du nom joints par `-` ;
  - suffixe `-ext` si `type !== 'Interne'`, puis `@ca-titres.fr`.

`public/email-overrides.json` est un objet `{ "<libellé normalisé>": "<adresse>" }`. Il ne contient au départ que « Martin DE RANCOURT » et « Thomas VAN WYNENDAELE ». Un petit service `EmailDirectoryService` le charge une seule fois avec `fetch` (même origine, fichier statique). En cas d'erreur, il renvoie un dictionnaire vide.
- *Alternative écartée* : CSV de surcharge à charger à chaque session. Les surcharges seraient perdues à chaque purge GPO, et l'utilisateur a choisi un fichier embarqué.
- *Alternative écartée* : clé `id_ressource`. Elle est moins lisible à maintenir à la main, et le libellé normalisé suffit sur le périmètre.
- Décision durable, réutilisable par d'autres vues : voir ADR-0006.

### D6. Mail : modèle texte et `mailto:`
`core/utils/anomaly-mail.utils.ts` construit, de façon pure et testable :
- `{ subject, body }` à partir de la ligne de la ressource ;
- `buildMailtoUrl(to, subject, body)` : `encodeURIComponent` sur chaque partie, sauts de ligne `\r\n`.

L'interface affiche un panneau pour la ressource sélectionnée : destinataire, sujet et corps éditables, gardés dans des signaux du composant. Le bouton « Ouvrir dans mon client mail » passe par `window.location.href = url`. Si `url.length > 2000`, un avertissement s'affiche avec « Copier le corps » (`navigator.clipboard.writeText`).
- *Alternative écartée* : `.eml` téléchargeable. Plus robuste pour les longs corps, mais l'utilisateur veut rester sur `mailto:` pour l'instant.

### D7. Composant `features/anomalies-saisie/`
Composant autonome chargé à la demande sur la route `/anomalies-saisie` (titre « Anomalies de saisie — Triskell Tools »), avec un onglet dans `app.html`. Il contient :
- les filtres : semaine début, semaine fin, type d'anomalie, « Afficher toute la population », « Exclure les fins de mission » ;
- un compteur ;
- la grille, avec une ligne dépliable pour le drill-down ;
- le panneau mail.

Les listes de semaines proposées vont de la plus ancienne semaine présente dans les données jusqu'à la semaine en cours.

## Risks / Trade-offs

- [Nouvel arrivant ou départ en cours de période : ses semaines hors présence sont marquées `INCOMPLETE`] → Option « Exclure les fins de mission ». L'utilisateur juge s'il envoie le mail. Une détection des dates d'arrivée ou de départ pourra venir plus tard.
- [Temps partiel : 5 j attendus pour tous] → Accepté pour cette version. L'utilisateur voit le total et décide.
- [Libellé ne respectant pas `Prénom NOM` (nom en minuscules, prénom en majuscules)] → Adresse éditable à la main. Ajout au fichier d'exceptions.
- [Adresses nominatives dans `public/`, donc dans le build et dans git] → Fichier limité aux seules exceptions, choix assumé par l'utilisateur.
- [Longueur `mailto:` limitée selon les clients] → Corps synthétique (une ligne par semaine), avertissement au-delà de 2 000 caractères et copie dans le presse-papier.
- [Export ancien : la date du jour comme référence marque des semaines récentes comme incomplètes faute de données] → Choix de l'utilisateur. On affiche la date d'export la plus récente dans l'en-tête de la page pour le rendre visible.
- [Fuseau horaire sur les dates] → Dates construites en local à midi, comparaisons sur des clés `YYYYMMDD`.

## Migration Plan

Fonctionnalité additive : pas de migration de données ni de changement du format IndexedDB. Retour arrière possible en retirant la route, l'onglet et le fichier `email-overrides.json`.

## Open Questions

- Adresses non vérifiées qui suivent la règle générale : `samy.ben-harzallah@` et `caroline.lhote-ext@`. À confirmer, puis à ajouter aux exceptions si besoin.
- Faudra-t-il plus tard un modèle de mail personnalisable (signature, formule) ? Pour l'instant, le texte est éditable avant envoi.
