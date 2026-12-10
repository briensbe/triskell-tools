## MODIFIED Requirements

### Requirement: Proposition de mail par personne
Pour chaque ressource en anomalie, le système SHALL proposer un mail individuel, avec un sujet et un corps visibles et modifiables avant l'envoi :
- sujet « Saisie des temps à régulariser – S<première> à S<dernière> <année> », bornes = semaines en anomalie ;
- corps saluant par le prénom, listant les seules semaines en anomalie (dates, « X j saisis sur Y » avec Y = jours attendus, et/ou « saisies non soumises ») et demandant la régularisation dans Triskell.

#### Scenario: Mail avec anomalies cumulées
- **WHEN** Alice MARTIN a S47 2026 à 3 j sur 5 et S48 2026 complète mais non soumise
- **THEN** le sujet est « Saisie des temps à régulariser – S47 à S48 2026 » et le corps liste « S47 (16/11 au 20/11) : 3 j saisis sur 5 » et « S48 (23/11 au 27/11) : saisies non soumises »

#### Scenario: Semaine d'arrivée incomplète
- **WHEN** une ressource arrivée le mercredi de S47 n'a saisi que 2 j sur cette semaine
- **THEN** le corps liste « S47 (16/11 au 20/11) : 2 j saisis sur 3 »

#### Scenario: Ressource sans anomalie
- **WHEN** une ressource n'a aucune anomalie sur la période
- **THEN** aucune proposition de mail n'est disponible pour elle
