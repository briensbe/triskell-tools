import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent
      ),
    title: 'Dashboard Pilotage — Triskell Tools',
  },
  {
    path: 'explorateur-activites',
    loadComponent: () =>
      import('./features/activity-explorer/activity-explorer.component').then(
        (m) => m.ActivityExplorerComponent
      ),
    title: "Explorateur d'activités — Triskell Tools",
  },
  {
    path: 'projets-pluriannuels',
    loadComponent: () =>
      import(
        './features/multi-year-projects/multi-year-projects.component'
      ).then((m) => m.MultiYearProjectsComponent),
    title: 'Projets pluri-annuels — Triskell Tools',
  },
  {
    path: 'mon-service',
    loadComponent: () =>
      import('./features/service-team/service-team.component').then(
        (m) => m.ServiceTeamComponent
      ),
    title: 'Mon Service — Triskell Tools',
  },
  {
    path: 'anomalies-saisie',
    loadComponent: () =>
      import('./features/anomalies-saisie/anomalies-saisie.component').then(
        (m) => m.AnomaliesSaisieComponent
      ),
    title: 'Anomalies de saisie — Triskell Tools',
  },
  {
    path: 'mon-espace',
    loadComponent: () =>
      import('./features/developer-space/developer-space.component').then(
        (m) => m.DeveloperSpaceComponent
      ),
    title: 'Mon Espace — Triskell Tools',
  },
  {
    path: 'synthese-feuille-temps',
    loadComponent: () =>
      import(
        './features/synthese-feuille-temps/synthese-feuille-temps.component'
      ).then((m) => m.SyntheseFeuilleTempsComponent),
    title: 'Synthèse Feuille de Temps — Triskell Tools',
  },
  {
    path: 'cdg-suivi-esn',
    loadComponent: () =>
      import('./features/cdg-suivi-esn/cdg-suivi-esn.component').then(
        (m) => m.CdgSuiviEsnComponent
      ),
    title: 'CDG Suivi ESN — Triskell Tools',
  },
  {
    path: 'synthese-ressource',
    loadComponent: () =>
      import('./features/synthese-ressource/synthese-ressource.component').then(
        (m) => m.SyntheseRessourceComponent
      ),
    title: 'Synthèse Ressource — Triskell Tools',
  },
  {
    path: 'synthese-site',
    loadComponent: () =>
      import('./features/synthese-site/synthese-site.component').then(
        (m) => m.SyntheseSiteComponent
      ),
    title: 'Synthèse Site — Triskell Tools',
  },
  { path: '**', redirectTo: 'dashboard' },
];
