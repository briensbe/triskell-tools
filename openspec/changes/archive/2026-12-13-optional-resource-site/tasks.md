## 1. Parseur Excel Triskell (`Site de la ressource` optionnelle)

- [x] 1.1 Retirer `'Site de la ressource'` de `REQUIRED_COLUMNS` dans `src/app/core/parsers/triskell-xlsm.parser.ts` et résoudre son index de colonne de manière optionnelle (`""` si absente).
- [x] 1.2 Ajouter les tests unitaires dans `src/app/core/parsers/triskell-xlsm.parser.spec.ts` couvrant un export dépourvu de la colonne `Site de la ressource` (y compris sur une feuille `$$trk_Temps Passés V2023_2`), tout en vérifiant que l'absence d'une autre colonne obligatoire reste rejetée.

## 2. Enrichissement inter-sources dans `mergeSources`

- [x] 2.1 Construire l'annuaire de sites par `idRessource` (prioritaire) et par nom normalisé `ressource` (repli) sur toutes les sources triées chronologiquement dans `src/app/core/state/source-merge.ts`, et enrichir sans mutation les entrées fusionnées dont `siteRessource === ""`.
- [x] 2.2 Ajouter les tests unitaires dans `src/app/core/state/source-merge.spec.ts` vérifiant : import sans site avant/après import avec site (ordre indifférent), priorité à l'export le plus récent en cas de changement de site, conservation des sites explicites existants, repli par nom de ressource, conservation de `""` si aucune source n'a de site, et non-mutation des sources brutes.

## 3. Affichage de repli dans les vues UI

- [x] 3.1 Mettre à jour `src/app/features/synthese-ressource/synthese-ressource.component.html` pour conditionner l'affichage de `· {{ row.siteRessource }}` avec `@if (row.siteRessource)` et éviter un séparateur orphelin.
- [x] 3.2 Mettre à jour `src/app/features/dashboard/dashboard.component.html` pour afficher `{{ row.siteRessource || '(vide)' }}` en cohérence avec les autres vues.

## 4. Vérification

- [x] 4.1 Exécuter la suite de tests unitaires et `pnpm run build` pour vérifier la compilation stricte et l'absence de régression.
