## Why

La page « Anomalies de saisie » attend 5 j par semaine pour toute ressource de la population, sur toute la période. Elle signale donc en `INCOMPLETE` des semaines où la personne n'était pas encore arrivée (Aimeric MONTANGÉ, Franck DUBOIS avant S37) ou était déjà partie (Charles BORDIER après S36, les « (Fin de mission) »). Le bruit est massif pour les unités Opérations et Produits, dont l'export ne commence qu'en décembre.

Sur les 3 exports réels (100 ressources), aucune ressource n'a de semaine entièrement vide entre sa première et sa dernière saisie (les absences sont saisies). Une semaine vide hors de cette fenêtre signifie donc une absence de présence, pas un oubli.

## What Changes

- **Fenêtre de présence** calculée par ressource, à partir de sa première et de sa dernière saisie dans l'unité (toutes années chargées).
- **Arrivée** : les jours avant la première saisie sont « hors présence ». Une semaine entièrement hors présence ne porte aucune anomalie et s'affiche « Hors présence » (grisée).
- **Départ présumé** : si au moins **4 semaines passées consécutives** suivent la semaine de la dernière saisie sans aucune saisie, la ressource est présumée partie. Les jours après sa dernière saisie sont « hors présence », et la ligne affiche « Départ présumé (dernière saisie Sxx) ». En dessous de ce seuil, les semaines vides restent des anomalies (oubli possible).
- **Fin de mission** : une ressource dont le libellé contient « (Fin de mission) » est considérée partie juste après sa dernière saisie, quel que soit le seuil. L'option « Exclure les fins de mission » est conservée.
- **Semaines partielles** : l'attendu d'une semaine devient le nombre de jours ouvrés (lundi à vendredi) situés dans la fenêtre de présence (5 j pour une semaine pleine). Une arrivée un mardi n'attend que 4 j sur cette semaine. L'affichage et le mail utilisent « X j saisis sur Y ».
- Les changements d'identifiant (ex. Guillaume PORCHER, Externe → Interne en S40) sont traités naturellement : chaque identifiant a sa propre fenêtre, sans fusion.

## Capabilities

### New Capabilities
<!-- Aucune -->

### Modified Capabilities
- `timesheet-anomalies`: ajout de la fenêtre de présence (arrivée, départ présumé, fin de mission) ; l'attendu hebdomadaire et l'état « hors présence » modifient la détection des semaines incomplètes, l'évaluabilité et la grille.
- `anomaly-mail-proposal`: le corps du mail indique « X j saisis sur Y » avec Y = jours attendus dans la fenêtre de présence.

## Impact

- `src/app/core/aggregators/timesheet-anomalies.aggregator.ts` : calcul de la fenêtre de présence, de l'attendu par semaine et du nouvel état.
- `src/app/core/models/anomalies.models.ts` : état `absent`, `expectedDays` par cellule, informations de présence par ligne.
- `src/app/core/utils/anomaly-mail.utils.ts` : « sur Y » au lieu de « sur 5 ».
- `src/app/features/anomalies-saisie/` : rendu « Hors présence », badge « Départ présumé », détail jour par jour avec attendu.
- Aucune nouvelle dépendance, aucun changement d'import ni de stockage.
