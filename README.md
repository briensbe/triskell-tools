# Triskell Tools

Application web (Angular) de suivi des temps passés à partir des exports Excel de Triskell.
Tout est traité **localement dans le navigateur** : aucune donnée n'est envoyée sur un serveur
(cache IndexedDB entre deux rafraîchissements).

## Données à charger

Chargez un ou plusieurs exports Excel Triskell de type
**« TEMPS PASSES - Feuilles des Temps passés (OPTIM) »** (`.xlsm` ou `.xlsx`).

Pour l'obtenir dans Triskell :

1. Ouvrez **Portefeuille D'activités** (menu de gauche ou favoris).
2. Allez dans l'onglet **Rapports**.
3. Sur la ligne **TEMPS PASSES - Feuilles des Temps passés (OPTIM)**, cliquez sur l'icône verte
   **Générer XLS**.

![Rapport « TEMPS PASSES - Feuilles des Temps passés (OPTIM) » dans Triskell](docs/triskell-export-temps-passes.png)

Plusieurs exports peuvent être cumulés (années ou périodes différentes) : pour chaque tranche
`(dpt, unité, année, mois)`, l'export le plus récent remplace les précédents.

## Vues

- **Dashboard Pilotage** et **Mon Service** : indicateurs et répartition par unité / service.
- **Anomalies de saisie** : semaines incomplètes ou non soumises par ressource, avec préparation
  et envoi (client mail) d'un mail de relance.
- **Mon Espace** : calendrier, KPIs et top contributions d'une ressource.
- **Synthèse Feuille de Temps**, **CDG Suivi ESN**, **Synthèse Ressource**, **Synthèse Site**.

Le sélecteur d'unité est un filtre de lecture, pas un contrôle d'accès.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
