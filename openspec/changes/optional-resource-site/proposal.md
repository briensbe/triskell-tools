## Why

Certains exports Triskell historiques (notamment la variante `$$trk_Temps Passés V2023_2`, comme les archives de fin 2023) ne contiennent pas la colonne `Site de la ressource`. Aujourd'hui, le parser rejette l'intégralité du fichier avec une erreur bloquante alors que cette information est non essentielle au calcul des temps et peut souvent être déduite des autres exports déjà ou ultérieurement chargés.

## What Changes

- Rendre la colonne `Site de la ressource` optionnelle lors du parsing des fichiers Triskell (`.xlsm` / `.xlsx`) : son absence ne bloque plus l'import et normalise `siteRessource` en chaîne vide (`""`).
- Enrichir dynamiquement les entrées sans site (`siteRessource === ""`) lors de la fusion multi-sources (`mergeSources`), en récupérant le site connu de la ressource à partir des autres sources chargées, indépendamment de l'ordre d'import.
- Garantir un affichage propre dans les vues qui affichent `siteRessource` lorsqu'aucune source ne connaît le site de la ressource (éviter un séparateur orphelin dans `synthese-ressource` et afficher un repli cohérent dans `dashboard`).

## Capabilities

### New Capabilities

_(Aucune nouvelle capacité ; ce changement fait évoluer le comportement de deux capacités existantes.)_

### Modified Capabilities

- `triskell-file-import`: La colonne `Site de la ressource` devient optionnelle à l'import ; son absence produit une chaîne vide `""` au lieu de rejeter le fichier.
- `multi-year-sources`: La fusion multi-sources enrichit les lignes sans site à partir de l'annuaire de sites constitué sur l'ensemble des sources chargées, de manière déterministe et indépendante de l'ordre d'import.

## Impact

- **Parser** : `src/app/core/parsers/triskell-xlsm.parser.ts` (et ses tests unitaires `triskell-xlsm.parser.spec.ts`).
- **Fusion multi-sources** : `src/app/core/state/source-merge.ts` (et ses tests unitaires `source-merge.spec.ts`).
- **Vues / templates** : `src/app/features/synthese-ressource/synthese-ressource.component.html` et `src/app/features/dashboard/dashboard.component.html` (affichage de repli si `siteRessource` reste vide après fusion).
- **Modèles & stockage** : Aucun changement de schéma `TimesheetEntry` ni de migration IndexedDB requis (`siteRessource` reste une `string`).
