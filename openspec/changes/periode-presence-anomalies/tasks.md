## 1. Modèle

- [ ] 1.1 Étendre `anomalies.models.ts` : état `'absent'`, `expectedDays` sur `ResourceWeekCell`, `inPresence` sur `AnomalyDayDetail`, `firstTri`/`lastTri`/`presumedDeparture` sur `ResourceAnomalyWeeksRow`, constante `PRESUMED_DEPARTURE_WEEKS = 4`

## 2. Agrégateur

- [ ] 2.1 Calculer dans `timesheet-anomalies.aggregator.ts` la première et la dernière saisie par ressource sur toutes les entrées reçues (avant le filtre par années couvertes)
- [ ] 2.2 Déterminer le départ présumé (écart d'au moins 4 semaines passées après la semaine de la dernière saisie, ou libellé « (Fin de mission) ») et fermer la fenêtre de présence en conséquence
- [ ] 2.3 Calculer `expectedDays` et `inPresence` par jour ; état `absent` si l'attendu est nul sur une semaine passée ; `incomplete` comparé à l'attendu
- [ ] 2.4 Tests de l'agrégateur :
  - arrivée en cours de période ;
  - début d'export un mardi (attendu 4 j) ;
  - départ au-delà du seuil, oubli sous le seuil, seuil atteint exactement ;
  - saisie anticipée ;
  - fin de mission récente ;
  - changement d'identifiant ;
  - ressource entièrement hors présence ;
  - non-régression des tests existants

## 3. Mail

- [ ] 3.1 Utiliser `expectedDays` dans `anomaly-mail.utils.ts` (« X j saisis sur Y ») et ajouter le test de la semaine d'arrivée

## 4. Page

- [ ] 4.1 Afficher l'état « Hors présence » (cellule grisée), l'attendu lorsqu'il diffère de 5, le badge « Départ présumé (dernière saisie Sxx année) » et les jours hors présence grisés dans le détail
- [ ] 4.2 Compléter le test du composant : cellule « Hors présence » et badge de départ présumé

## 5. Vérification

- [ ] 5.1 Lancer les tests (`pnpm test`) et le build, corriger les échecs
- [ ] 5.2 Valider avec les exports de `private/` :
  - Aimeric MONTANGÉ et Franck DUBOIS sans anomalie avant S37 ;
  - Charles BORDIER présumé parti après S36 ;
  - Benoit BRIENS et les fins de mission sans anomalie ;
  - Opérations et Produits sans anomalie avant S49 et avec un attendu de 4 j en S49
