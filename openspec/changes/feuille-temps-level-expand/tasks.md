## 1. Logique d'état du dépliement par niveau

- [ ] 1.1 Remplacer `expandedIds` par `targetDepth` (défaut `0`) et `manualOverrides` (`Map<string, boolean>`) dans `src/app/features/synthese-feuille-temps/synthese-feuille-temps.component.ts`
- [ ] 1.2 Définir la liste ordonnée des 6 niveaux cliquables (`Unité` à `Ressource`, profondeurs `0` à `5`) et la méthode `setTargetDepth(depth)` qui met à jour `targetDepth` et vide `manualOverrides`
- [ ] 1.3 Mettre à jour `toggleNode(node)` pour enregistrer uniquement les écarts par rapport à `node.depth < targetDepth` (et supprimer la clé quand l'état revient au défaut)
- [ ] 1.4 Mettre à jour `visibleRows` et exposer `isCustomExpanded` (vrai uniquement si au moins une surcharge manuelle s'applique aux nœuds de l'arbre filtré courant), puis supprimer `expandAll()` et `collapseAll()`

## 2. Interface utilisateur et styles CSS

- [ ] 2.1 Remplacer le texte statique du `<th>` de la colonne libellé par un fil d'Ariane interactif de boutons accessibles (`type="button"`, `aria-pressed`, `title`) avec mise en évidence progressive jusqu'à `targetDepth` et badge `Personnalisé` conditionnel dans `src/app/features/synthese-feuille-temps/synthese-feuille-temps.component.html`
- [ ] 2.2 Supprimer le bloc `.tree-actions` (`Tout déplier` / `Tout replier`) du template HTML et ses styles devenus inutilisés dans `src/app/features/synthese-feuille-temps/synthese-feuille-temps.component.css`
- [ ] 2.3 Ajouter les styles CSS natifs du fil d'Ariane interactif (segments cliquables, état actif/survol, retour à la ligne propre dans `.sticky-col-label` et badge `Personnalisé`) dans `src/app/features/synthese-feuille-temps/synthese-feuille-temps.component.css`

## 3. Tests unitaires et vérifications

- [ ] 3.1 Créer `src/app/features/synthese-feuille-temps/synthese-feuille-temps.component.spec.ts` couvrant l'état initial replié (`Unité`), le dépliement par niveau (`0` à `5`), la cohérence du niveau cible après changement de filtre (`Statut`, `Mois`, `Recherche`), le passage en état `Personnalisé` lors d'un clic manuel et le retour à l'état nominal (annulation manuelle ou clic sur un niveau)
- [ ] 3.2 Vérifier l'absence de régression avec `pnpm test --watch=false` et `pnpm build`
