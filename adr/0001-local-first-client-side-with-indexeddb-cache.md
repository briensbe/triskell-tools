# ADR-0001 : Architecture 100 % locale avec cache opportuniste IndexedDB

- **Statut** : accepted
- **Date** : 2026-12-05
- **Supersedes** : —

## Context

L'application `triskell-tools` exploite des exports Excel Triskell contenant des données RH et projet nominatives (~20 000 lignes par année). Les utilisateurs travaillent sur des postes d'entreprise où une GPO purge régulièrement le stockage navigateur (à la fermeture du navigateur ou de la session), et ne disposent pas (ni ne souhaitent pour la V1) d'un serveur backend ou d'une base de données distante à administrer.

## Decision

L'application fonctionne **100 % côté client** dans le navigateur : aucune donnée métier n'est transmise sur le réseau. Le jeu de données parsé est conservé en mémoire vive (via les Signals Angular) et mis en cache localement dans **`IndexedDB`** (`triskell-tools-db`) afin d'éviter un rechargement lors d'un rafraîchissement de page (F5) en cours de session.

En cas de purge par GPO ou d'indisponibilité d'`IndexedDB`, l'application se dégrade silencieusement vers un fonctionnement purement en mémoire et propose un écran d'import immédiat en un geste.

## Consequences

- **Positif** : confidentialité totale des données, déploiement statique trivial, latence quasi nulle après chargement, meilleure performance et capacité que `localStorage` (~5 Mo synchrones).
- **Négatif / Trade-off** : chaque utilisateur doit charger son fichier localement après une purge GPO ; le partage multi-utilisateurs ou l'historique multi-exports persistant nécessitera un futur ADR si un backend est introduit ultérieurement.
