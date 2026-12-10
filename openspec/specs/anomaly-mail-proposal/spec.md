# anomaly-mail-proposal Specification

## Purpose

TBD - created by archiving change anomalies-saisie-temps. Update Purpose after archive.

## Requirements

### Requirement: Déduction de l'adresse e-mail
Le système SHALL déduire l'adresse e-mail du libellé `Ressource` (`Prénom NOM`) : suffixe `(…)` retiré, espaces réduits ; nom = mots en majuscules joints par `-`, tirets conservés ; accents et apostrophes retirés ; minuscules. Type `Interne` : `prenom.nom@ca-titres.fr` ; autre type : `prenom.nom-ext@ca-titres.fr`.

#### Scenario: Interne simple
- **WHEN** la ressource est « Julien BREDA », de type Interne
- **THEN** l'adresse proposée est `julien.breda@ca-titres.fr`

#### Scenario: Externe avec suffixe
- **WHEN** la ressource est « Baptiste MONNIER (Fin de mission) », de type Externe
- **THEN** l'adresse proposée est `baptiste.monnier-ext@ca-titres.fr`

#### Scenario: Nom à particules
- **WHEN** la ressource est « Hamid IDRISSI EL AMRANI », de type Externe
- **THEN** l'adresse proposée est `hamid.idrissi-el-amrani-ext@ca-titres.fr`

#### Scenario: Espaces multiples
- **WHEN** la ressource est « Dimitri  LE DOUARIN », de type Interne
- **THEN** l'adresse proposée est `dimitri.le-douarin@ca-titres.fr`

#### Scenario: Prénom et nom composés avec tiret
- **WHEN** la ressource est « Jean-Luc ROBERT », de type Interne, ou « Mehdy GRARD-LAURENT », de type Externe
- **THEN** les adresses proposées sont `jean-luc.robert@ca-titres.fr` et `mehdy.grard-laurent-ext@ca-titres.fr`

#### Scenario: Apostrophe
- **WHEN** la ressource est « Caroline L'HOTE », de type Externe
- **THEN** l'adresse proposée est `caroline.lhote-ext@ca-titres.fr`

### Requirement: Fichier d'exceptions d'adresses embarqué
Le système SHALL charger un fichier statique `public/email-overrides.json` qui associe un libellé de ressource normalisé (suffixe entre parenthèses retiré, espaces réduits) à une adresse e-mail. Ce fichier ne MUST contenir que les ressources dont l'adresse réelle diffère de la règle générale. Une adresse du fichier d'exceptions MUST remplacer l'adresse déduite. Si le fichier est absent ou invalide, le système MUST appliquer la règle générale sans bloquer la page.

#### Scenario: Exception connue
- **WHEN** la ressource est « Martin DE RANCOURT »
- **THEN** l'adresse proposée est `martin.derancourt@ca-titres.fr`, issue du fichier d'exceptions

#### Scenario: Exception avec séparateur point
- **WHEN** la ressource est « Thomas VAN WYNENDAELE »
- **THEN** l'adresse proposée est `thomas.van.wynendaele-ext@ca-titres.fr`, issue du fichier d'exceptions

#### Scenario: Fichier indisponible
- **WHEN** le chargement de `email-overrides.json` échoue
- **THEN** les adresses sont déduites par la règle générale et la page reste utilisable

### Requirement: Modification manuelle du destinataire
Le système SHALL permettre de modifier à la main l'adresse du destinataire avant l'ouverture du mail. La modification MUST rester en mémoire pour la session en cours uniquement : elle n'est pas persistée.

#### Scenario: Correction manuelle
- **WHEN** l'utilisateur remplace l'adresse proposée puis ouvre le mail
- **THEN** le lien `mailto:` utilise l'adresse saisie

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

### Requirement: Envoi via le client mail par défaut
Le système SHALL ouvrir le mail dans le client mail par défaut via un lien `mailto:` contenant le destinataire, le sujet et le corps encodés (`encodeURIComponent`, sauts de ligne en `%0D%0A`). Lorsque l'URL générée dépasse 2 000 caractères, le système MUST avertir l'utilisateur et proposer de copier le corps dans le presse-papier.

#### Scenario: Ouverture du client mail
- **WHEN** l'utilisateur clique sur « Ouvrir dans mon client mail »
- **THEN** le navigateur ouvre une URL `mailto:<adresse>?subject=…&body=…` avec le sujet et le corps encodés

#### Scenario: Corps trop long
- **WHEN** l'URL `mailto:` dépasse 2 000 caractères
- **THEN** un avertissement s'affiche avec un bouton « Copier le corps »
