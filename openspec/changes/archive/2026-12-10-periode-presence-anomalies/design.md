## Context

La page « Anomalies de saisie » (change archivé `anomalies-saisie-temps`) évalue chaque ressource de la population sur toutes les semaines de la période, avec 5 j attendus. Les ressources arrivées ou parties en cours de période, ainsi que les unités dont l'export ne couvre que la fin de l'année, génèrent donc des semaines `INCOMPLETE` à 0 j qui ne sont pas des oublis.

Analyse des 3 exports réels (53 semaines, 100 ressources) :
- aucune ressource n'a de semaine à 0 j entre sa première et sa dernière saisie (les absences sont saisies) ;
- sans saisie depuis la dernière : 5 à 46 semaines pour les départs réels, 0 pour les ressources présentes ;
- arrivées en cours d'année : de S10 à S40 ; unités Opérations et Produits : première saisie en S49 (début de l'export) ;
- un changement d'identifiant (Guillaume PORCHER, `494` Externe jusqu'en S40, `1683` Interne à partir de S40).

L'agrégateur `buildTimesheetAnomalies` reçoit `unitEntriesAllYears` (toutes années, unité active) et une date `today` injectée.

ADR en vigueur : ADR-0001 à ADR-0006. Ce change n'en remet aucun en cause.

## Goals / Non-Goals

**Goals:**
- Ne plus signaler d'anomalie hors de la période de présence réelle d'une ressource.
- Garder visible un oubli récent (moins de 4 semaines).
- Ajuster l'attendu des semaines d'arrivée et de départ au nombre de jours de présence.

**Non-Goals:**
- Référentiel externe des arrivées et départs (RH, annuaire).
- Seuil de départ configurable dans l'interface.
- Fusion des identifiants d'une même personne.
- Temps partiels (toujours 1 j attendu par jour ouvré de présence).

## Decisions

### D1. Fenêtre de présence calculée sur toutes les saisies de l'unité
Le premier et le dernier `tri` valides par ressource sont calculés sur **toutes** les entrées reçues par l'agrégateur, avant le filtre par années couvertes. Le filtre sur les années couvertes reste réservé à la population. Une ressource partie en 2025 mais encore dans un export ne réapparaît donc pas en anomalie sur 2026.
- *Alternative écartée* : limiter le calcul à la période filtrée, qui ferait d'une personne arrivée avant la période une « arrivée » au début de la période.

### D2. Départ présumé : 4 semaines passées consécutives après la semaine de la dernière saisie
`lastPastWeek` = semaine précédant la semaine de `today`. Écart = nombre de semaines ISO strictement après la semaine de la dernière saisie, jusqu'à `lastPastWeek` incluse. Si l'écart est d'au moins 4 (constante `PRESUMED_DEPARTURE_WEEKS`), la fenêtre se termine au jour de la dernière saisie. Une saisie anticipée sur une semaine future rend l'écart nul.
- *Pourquoi 4* : environ un mois. Les départs réels observés ont 5 semaines ou plus d'écart, les présents 0. Seuil validé par l'utilisateur.
- *Alternative écartée* : fermer la fenêtre dès la dernière saisie. Un oubli serait alors invisible, alors que c'est le cas d'usage principal de la page.

### D3. Fin de mission : départ immédiat
Le libellé « (Fin de mission) » (même motif que l'option d'exclusion) force la fermeture de la fenêtre au jour de la dernière saisie, quel que soit l'écart. Le libellé est un signal explicite de la source, plus fiable que l'heuristique.

### D4. Attendu par semaine au jour près
`expectedDays` = nombre de jours du lundi au vendredi compris dans `[firstTri, lastTri]` (`lastTri` uniquement si la ressource est partie). Une semaine passée avec un attendu de 0 prend l'état `absent` ; sinon `incomplete = total < expectedDays − 0.001`. Cela couvre les arrivées en milieu de semaine et le début d'export un mardi (S49), sans règle spéciale. Les semaines `current` et `future` gardent leur état, avec un attendu calculé pour l'affichage.
- *Alternative écartée* : neutraliser entièrement les semaines d'arrivée et de départ, au risque de masquer une vraie semaine incomplète.

### D5. Modèle et affichage
- `AnomalyWeekState` gagne `'absent'`. `ResourceWeekCell` gagne `expectedDays`. `AnomalyDayDetail` gagne `inPresence`.
- `ResourceAnomalyWeeksRow` gagne `firstTri`, `lastTri` et `presumedDeparture: { lastWeekLabel: string; reason: 'inactivity' | 'end-of-mission' } | null`.
- Grille : cellule grisée « Hors présence ». Badge « Départ présumé (dernière saisie Sxx année) » sous le nom. L'attendu n'est affiché qu'en cas d'écart (« 3 / 4 j »).
- Mail : « X j saisis sur {expectedDays} ».

## Risks / Trade-offs

- [Oubli prolongé de 4 semaines ou plus : la personne passe en « Départ présumé » et ses semaines ne sont plus en anomalie] → Badge visible en affichant toute la population. Le seuil est un compromis validé par l'utilisateur.
- [Arrivée sans saisie les premiers jours : ces jours ne sont pas attendus] → Accepté : faute de date d'arrivée dans l'export, la première saisie est le seul indicateur.
- [Ressource partie puis revenue : la fenêtre couvre la période d'absence] → Les semaines vides intermédiaires sont signalées. Cas non observé dans les données.
- [Un export partiel (une unité couverte seulement à partir d'une date) fait passer une ressource pour une arrivée] → Effet voulu : pas de faux positifs faute de données.

## Migration Plan

Changement de calcul côté client uniquement, sans migration de données. Retour arrière possible en revenant au commit précédent.

## Open Questions

- Faudra-t-il plus tard rendre le seuil `PRESUMED_DEPARTURE_WEEKS` réglable dans la page ? Non prévu pour l'instant.
