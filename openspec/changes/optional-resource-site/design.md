## Context

Le parseur OpenXML (`src/app/core/parsers/triskell-xlsm.parser.ts`, ADR-0002) valide la présence de 24 colonnes dans `REQUIRED_COLUMNS`, dont `'Site de la ressource'`. Or certains exports Triskell anciens (notamment les feuilles `$$trk_Temps Passés V2023_2` de 2023) omettent cette colonne tout en contenant les 23 autres colonnes attendues.

Par ailleurs, conformément à l'ADR-0004, `TimesheetStore` conserve chaque `ImportedSource` intact dans `IndexedDB` et recalcule la fusion de façon pure et réactive via `computed(() => mergeSources(this._sources()))`, en triant les sources par `exportDate` croissant (`sortSourcesChronologically`). Cette architecture permet d'enrichir les sites manquants au moment de la fusion, sans altérer les données brutes persistées ni dépendre de l'ordre dans lequel l'utilisateur importe ses fichiers.

Les agrégateurs existants (`service-team`, `timesheet-anomalies`, `activity-explorer`, `synthese-ressource`, `analytics-dashboard`) acceptent déjà `siteRessource: string` potentiellement vide (`""`) ; seuls deux templates (`synthese-ressource.component.html` et `dashboard.component.html`) affichent `row.siteRessource` sans gestion explicite du cas vide.

## Goals / Non-Goals

**Goals:**
- Autoriser l'import des fichiers Triskell dépourvus de la colonne `Site de la ressource` en la traitant comme optionnelle (`siteRessource = ""`).
- Combler automatiquement tout `siteRessource === ""` (colonne absente ou cellule vide) dans le jeu fusionné `mergeSources()` à partir des autres sources chargées, de manière déterministe et indépendante de l'ordre d'import.
- Ne jamais muter les objets `TimesheetEntry` des `ImportedSource` bruts stockés en mémoire / `IndexedDB`.
- Garantir un affichage propre dans `synthese-ressource` et `dashboard` lorsque `siteRessource` reste vide après fusion.

**Non-Goals:**
- Rendre d'autres colonnes de `REQUIRED_COLUMNS` optionnelles (seule `Site de la ressource` est concernée).
- Modifier le contrat TypeScript de `TimesheetEntry` (`siteRessource` reste `string`, pas `string | undefined`) ni migrer le schéma `IndexedDB`.
- Ajouter un filtre explicite « Sans site » dans les sélecteurs de site des vues (les filtres continuent de lister uniquement les sites non vides, comme pour les cellules vides existantes).

## Decisions

### 1. Retirer `Site de la ressource` de `REQUIRED_COLUMNS` et l'extraire en optionnel
Dans `src/app/core/parsers/triskell-xlsm.parser.ts` :
- Déplacer `'Site de la ressource'` hors de `REQUIRED_COLUMNS` (par exemple dans une constante `OPTIONAL_COLUMNS` ou résolution directe via `headerIndexMap.get(normalizeHeader('Site de la ressource'))`).
- Si l'index est `undefined`, `siteRessource` vaut `""` pour chaque ligne.
- **Alternative écartée** : remplacer par une sentinelle littérale (`"undefined"` ou `"Non renseigné"`) dès le parsing. Cela polluerait les listes `availableSites` de tous les filtres, casserait les `entry.siteRessource || '(vide)'` existants et compliquerait la détection des valeurs à enrichir lors de la fusion.

### 2. Enrichissement inter-sources dans `mergeSources()` (passe post-fusion pure)
Dans `src/app/core/state/source-merge.ts`, après le tri chronologique `ordered = sortSourcesChronologically(sources)` :
1. **Construction de l'annuaire** sur l'ensemble des entrées de `ordered` (du plus ancien au plus récent export) :
   - `siteByResourceId: Map<string, string>` (clé : `entry.idRessource.trim()`, si non vide).
   - `siteByResourceName: Map<string, string>` (clé : `entry.ressource.trim().toLowerCase()`, si non vide).
   - Pour chaque entrée dont `entry.siteRessource` est non vide, on met à jour les deux maps. Comme `ordered` est trié par `exportDate` croissant (avec `importedAt` puis `id` en tie-breakers), la valeur de l'export le plus récent écrase naturellement les valeurs antérieures.
2. **Résolution des entrées fusionnées** :
   - Pour chaque entrée retenue dans `mergedEntries` : si `entry.siteRessource` est déjà non vide, on la conserve telle quelle (pas de copie inutile).
   - Sinon, on cherche `siteByResourceId.get(idKey) ?? siteByResourceName.get(nameKey)`. Si un site non vide est trouvé, on émet une copie superficielle `{ ...entry, siteRessource: resolvedSite }` afin de ne jamais muter l'entrée stockée dans `source.entries`.
- **Alternative écartée** : enrichir au moment de `addFiles()` dans `TimesheetStore` en mutant les sources persistées. Cette approche dépendrait de l'ordre d'import, nécessiterait de réécrire IndexedDB lors de chaque import ou suppression de source, et rendrait impossible de distinguer un site d'origine d'un site déduit.

### 3. Affichage de repli UI sans changer les agrégateurs
- Dans `src/app/features/synthese-ressource/synthese-ressource.component.html` : n'afficher `· {{ row.siteRessource }}` que si `row.siteRessource` est non vide (via `@if (row.siteRessource)`), afin d'éviter un séparateur `·` orphelin.
- Dans `src/app/features/dashboard/dashboard.component.html` : afficher `{{ row.siteRessource || '(vide)' }}` pour rester cohérent avec `service-team` et `timesheet-anomalies`.

## Risks / Trade-offs

- **[Homonymie sur le repli par nom]** : si `idRessource` est vide et que deux ressources portent exactement le même nom, le repli `siteByResourceName` pourrait associer le site de l'une à l'autre. → **Mitigation** : `idRessource` est toujours prioritaire ; le nom n'est consulté que si `idRessource` est absent ou inconnu de l'annuaire.
- **[Mobilité géographique rétroactive]** : si une ressource a changé de site entre 2023 et 2025, ses lignes 2023 sans site recevront son site de 2025. → **Mitigation** : comportement assumé et cohérent avec la règle « l'export le plus récent fait foi » de l'ADR-0004 ; les lignes qui possèdent déjà un site explicite ne sont jamais écrasées.
- **[Performance sur grands volumes]** : un parcours supplémentaire des entrées pour bâtir l'annuaire + copies superficielles des seules lignes sans site. → **Mitigation** : complexité linéaire $O(N)$ en quelques millisecondes pour ~20 000–60 000 lignes, et zéro allocation pour les lignes ayant déjà un site.

## Open Questions

Aucune question ouverte bloquante. Aucun ADR existant n'est remis en cause (l'ADR-0004 est prolongé de manière cohérente).
