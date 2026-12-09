# ADR-0006 : Adresses e-mail déduites par convention, exceptions statiques embarquées

- **Statut** : accepted
- **Date** : 2026-12-09
- **Supersedes** : —

## Context

Les exports Triskell ne contiennent aucune adresse e-mail. La page « Anomalies de saisie » doit proposer des mails de relance, et d'autres vues pourraient en avoir besoin. L'application est 100 % locale (ADR-0001) et `IndexedDB` est purgé par GPO : un annuaire saisi par l'utilisateur et stocké dans le navigateur serait perdu à chaque purge. Les libellés `Ressource` suivent le format `Prénom NOM`. Sur 100 ressources, seules 2 adresses réelles s'écartent de la convention de l'entreprise.

## Decision

- L'adresse e-mail d'une ressource est **déduite par convention** de son libellé `Ressource` et de son type, par une fonction pure partagée :
  - `prenom.nom@ca-titres.fr` pour un Interne, `prenom.nom-ext@ca-titres.fr` sinon ;
  - nom = mots en majuscules joints par `-`, accents et apostrophes retirés, suffixe `(…)` ignoré.
- Les adresses qui ne suivent pas la convention sont listées dans un **fichier statique embarqué** `public/email-overrides.json` (libellé normalisé → adresse). Ce fichier ne contient que les exceptions et prime sur la déduction.
- L'utilisateur peut corriger l'adresse à la main, mais cette correction n'est pas persistée.
- L'envoi se fait uniquement via le **client mail de l'utilisateur** (`mailto:`), sur action explicite : l'application n'envoie rien elle-même.

## Consequences

- **Positif** :
  - aucune saisie préalable ;
  - fonctionne après une purge GPO ;
  - un seul point de vérité pour toute vue qui a besoin d'une adresse.
- **Négatif / Trade-off** :
  - quelques adresses nominatives sont présentes dans le build et dans le dépôt, mais limitées aux exceptions ;
  - une ressource mal déduite n'est corrigée durablement qu'en modifiant le fichier et en redéployant ;
  - la longueur des URL `mailto:` limite la taille des mails.
- Un annuaire externe (LDAP, Graph API) ou un envoi côté serveur imposerait une nouvelle décision qui superséderait celle-ci.
