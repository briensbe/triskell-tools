# ADR-0002 : Parsing OpenXML léger côté navigateur avec `fflate`

- **Statut** : accepted
- **Date** : 2026-12-05
- **Supersedes** : —

## Context

L'application doit lire côté navigateur des fichiers Excel à macros (`.xlsm`) et standard (`.xlsx`) exportés par Triskell, en particulier la feuille de données brutes `$$trk_Temps Passés V2023` (~20 000 lignes, aucune formule).

L'évaluation des bibliothèques existantes montre :
- **`xlsx` (SheetJS)** : figé en version `0.18.5` (2022) sur le registre npm public avec deux vulnérabilités connues (`CVE-2023-30533`, `CVE-2024-22363`) ; les versions corrigées sont distribuées uniquement hors npm.
- **`@protobi/exceljs`** : bundle lourd (~500 Ko) et surdimensionné pour de la lecture seule sans calcul de formules.
- **`read-excel-file`** : ne supporte pas le format `.xlsm`.
- **`tabularjs`** : plus léger et compatible `.xlsm`, mais écosystème encore jeune.

## Decision

Utiliser **`fflate`** (décompression ZIP en TypeScript/JS, licence MIT, ~8 Ko, maintenu sur npm) combiné à un **parseur OpenXML dédié** s'appuyant sur les APIs standards du navigateur (`DOMParser`) pour extraire uniquement `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/sharedStrings.xml` et la feuille cible `$$trk_Temps Passés V2023`.

## Consequences

- **Positif** : dépendance unique minuscule (~8 Ko), zéro polyfill Node.js, audits npm propres, parsing très rapide (~20 000 lignes en quelques centaines de millisecondes), compatibilité native `.xlsm` et `.xlsx` (les macros VBA sont ignorées de manière sûre).
- **Négatif / Trade-off** : ne couvre que la **lecture** de valeurs brutes (pas d'évaluation de formules Excel ni de génération de classeurs `.xlsx` stylés). Si un export `.xlsx` avancé est requis en V2, il fera l'objet d'un choix dédié (export CSV natif suffisant à court terme).
