import { Routes } from '@angular/router';
import { CdgSuiviEsnComponent } from './features/cdg-suivi-esn/cdg-suivi-esn.component';
import { SyntheseFeuilleTempsComponent } from './features/synthese-feuille-temps/synthese-feuille-temps.component';
import { SyntheseRessourceComponent } from './features/synthese-ressource/synthese-ressource.component';
import { SyntheseSiteComponent } from './features/synthese-site/synthese-site.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'synthese-feuille-temps' },
  {
    path: 'synthese-feuille-temps',
    component: SyntheseFeuilleTempsComponent,
    title: 'Synthèse Feuille de Temps — Triskell Tools',
  },
  {
    path: 'cdg-suivi-esn',
    component: CdgSuiviEsnComponent,
    title: 'CDG Suivi ESN — Triskell Tools',
  },
  {
    path: 'synthese-ressource',
    component: SyntheseRessourceComponent,
    title: 'Synthèse Ressource — Triskell Tools',
  },
  {
    path: 'synthese-site',
    component: SyntheseSiteComponent,
    title: 'Synthèse Site — Triskell Tools',
  },
  { path: '**', redirectTo: 'synthese-feuille-temps' },
];
