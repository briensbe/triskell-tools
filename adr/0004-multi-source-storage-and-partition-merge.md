# ADR-0004 : Stockage multi-sources et fusion par tranche `(dpt, unite, annee, mois)`

- **Statut** : accepted
- **Date** : 2026-12-05
- **Supersedes** : —

## Context

L'application `triskell-tools` repose sur une architecture 100 % locale avec cache `IndexedDB` (ADR-0001) et parseur OpenXML `fflate` (ADR-0002). Jusqu'ici, un seul export Excel était conservé sous une clé unique (`current`) et chaque nouvel import remplaçait tout le jeu de données.

Pour cumuler plusieurs exports Triskell (plusieurs années, plusieurs unités, ou plusieurs extractions successives d'une même année en cours) tout en préparant de futures vues comparatives inter-annuelles, deux questions structurantes se posaient :
1. **Persistance** : stocker un unique tableau fusionné vs persister chaque fichier source individuellement.
2. **Stratégie de fusion** : dédoublonner ligne à ligne (`idRessource + idTache + tri`) vs remplacer par tranche logique `(dpt, unite, annee, mois)` selon la date d'export du fichier.

Un dédoublonnage ligne à ligne laisse subsister des **lignes fantômes** dès qu'une ressource supprime ou réaffecte une saisie vers une autre tâche entre deux exports, provoquant un double comptage. À l'inverse, un remplacement par année entière empêcherait de cumuler des exports mensuels successifs d'une même année.

## Decision

1. **Stockage individuel par source dans `IndexedDB` (v2)** : chaque fichier importé est persisté comme un enregistrement `ImportedSource` distinct dans l'object store `sources`, avec migration automatique transparente depuis l'ancienne clé v1 `datasets['current']`. La fusion est recalculée en mémoire à partir des sources présentes.
2. **Fusion déterministe par tranche `(dpt, unite, annee, mois)`** : les sources sont triées par ordre croissant de date d'export (`exportDate`, avec `importedAt` comme tie-breaker). Pour chaque tranche `(dpt, unite, annee, mois)` présente dans une source plus récente, l'ensemble des lignes de cette tranche remplace intégralement celles des sources antérieures.
3. **Origine de la date d'export** : la date d'export est extraite en priorité depuis `docProps/core.xml` (`dcterms:modified`, puis `dcterms:created`) dans l'archive OpenXML (zéro dépendance supplémentaire), avec repli sur `file.lastModified`, et affichée avec son origine dans le panneau des sources.
4. **Double exposition dans `TimesheetStore`** : le store expose `allEntries()` (jeu fusionné complet toutes années confondues pour les futures vues comparatives / pluri-annuelles) et `entries()` (filtré sur `activeYear()`, année la plus récente par défaut) afin de préserver intactes les 6 vues annuelles existantes.

## Consequences

- **Positif** : zéro ligne fantôme lors des mises à jour d'une année en cours, cumul fiable d'exports multi-années / multi-unités / multi-mois, suppression individuelle d'un fichier sans corrompre les autres, et compatibilité immédiate des 6 vues existantes sans réécriture de leurs agrégateurs.
- **Négatif / Trade-off** : la stratégie suppose qu'un export Triskell couvre l'intégralité du couple `(dpt, unite)` pour chaque mois qu'il contient (un export partiel filtré sur une seule ressource écraserait les autres ressources de la même unité sur ce mois) ; le panneau « Sources importées » affiche explicitement le nombre de lignes retenues vs remplacées pour rendre tout recouvrement immédiatement visible.
