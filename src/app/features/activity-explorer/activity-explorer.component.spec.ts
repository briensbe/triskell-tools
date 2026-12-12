import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { ActivityExplorerComponent } from './activity-explorer.component';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: 'R1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: 'T1',
    tache: 'Conception API',
    tri: '20260105',
    mois: 1,
    tempsSaisi: 4,
    statutFeuilleTemps: 'Submitted',
    unite: 'SIDI-Distribution',
    dpt: 'DPT1',
    codeContribution: 'C1',
    libelleContribution: 'Architecture',
    chantier: 'Distribution',
    codeParentDirect: 'P1',
    libelleParentDirect: 'Lot 1 - Socle',
    typeParentDirect: 'Lot',
    codeActiviteRacine: 'ACT-MC',
    activiteRacine: 'Migration Core',
    annee: 2026,
    dateDebutConso: '05/01/2026',
    dateFinConso: '05/01/2026',
    periode: '2026-01',
    ...overrides,
  };
}

const SAMPLE_ENTRIES: readonly TimesheetEntry[] = [
  makeEntry({
    idRessource: 'R1',
    ressource: 'Alice MARTIN',
    typeRessource: 'Interne',
    siteRessource: 'Annecy',
    mois: 1,
    tempsSaisi: 6,
    activiteRacine: 'Migration Core',
    libelleParentDirect: 'Lot 1 - Socle',
    typeParentDirect: 'Lot',
  }),
  makeEntry({
    idRessource: 'R2',
    ressource: 'Bob DUPONT',
    typeRessource: 'Externe',
    siteRessource: 'Paris',
    mois: 2,
    tempsSaisi: 4,
    activiteRacine: 'Migration Core',
    libelleParentDirect: 'TMA Core',
    typeParentDirect: 'Maintenance',
  }),
  makeEntry({
    idRessource: 'R3',
    ressource: 'Claire BERNARD',
    typeRessource: 'Interne',
    siteRessource: 'Annecy',
    mois: 1,
    tempsSaisi: 5,
    chantier: 'Transverse',
    activiteRacine: 'Portail Client',
    libelleParentDirect: 'Évo Portail',
    typeParentDirect: 'Evolution',
  }),
];

async function render(
  entries: readonly TimesheetEntry[],
  queryParams: Record<string, string> = {}
) {
  const paramMap = convertToParamMap(queryParams);
  const queryParamMap$ = new BehaviorSubject(paramMap);

  await TestBed.configureTestingModule({
    imports: [ActivityExplorerComponent],
    providers: [
      provideRouter([]),
      {
        provide: TimesheetStore,
        useValue: {
          scopedEntries: signal(entries),
        },
      },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { queryParamMap: paramMap },
          queryParamMap: queryParamMap$.asObservable(),
        },
      },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(ActivityExplorerComponent);
  fixture.detectChanges();
  return fixture;
}

describe('ActivityExplorerComponent', () => {
  it('initialise le drill-down et les filtres depuis queryParams et consomme scopedEntries', async () => {
    const fixture = await render(SAMPLE_ENTRIES, {
      mode: 'drilldown',
      dim: 'activiteRacine',
      val: 'Migration Core',
      site: 'Annecy',
    });

    const el = fixture.nativeElement as HTMLElement;
    const breadcrumb = el.querySelector('.breadcrumb-list')?.textContent ?? '';
    expect(breadcrumb).toContain('Toutes les activités');
    expect(breadcrumb).toContain('Migration Core');

    // Sur Annecy uniquement : Migration Core = 6 j (Lot 1 - Socle)
    const rows = el.querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Lot 1 - Socle');
    expect(rows[0].textContent).toContain('6,00 j');
  });

  it('permet de descendre dans un enfant puis de remonter via le fil d Ariane', async () => {
    const fixture = await render(SAMPLE_ENTRIES);
    const el = fixture.nativeElement as HTMLElement;

    // Niveau racine : 2 activités racines (Migration Core, Portail Client)
    expect(el.querySelectorAll('tbody tr').length).toBe(2);

    const firstDescendBtn = el.querySelector(
      'tbody button.row-action-btn'
    ) as HTMLButtonElement;
    firstDescendBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.breadcrumb-current')?.textContent?.trim()).toBe(
      'Migration Core'
    );
    expect(el.querySelectorAll('tbody tr').length).toBe(2); // Lot 1 - Socle & TMA Core

    // Remontée à la racine via le fil d'Ariane
    const rootBtn = el.querySelector(
      '.breadcrumb-btn'
    ) as HTMLButtonElement;
    rootBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.breadcrumb-current')?.textContent?.trim()).toBe(
      'Toutes les activités'
    );
  });

  it('affiche un bandeau explicite et un retour racine lorsque val est absente du périmètre', async () => {
    const fixture = await render(SAMPLE_ENTRIES, {
      mode: 'drilldown',
      dim: 'activiteRacine',
      val: 'ActiviteInexistante',
    });

    const el = fixture.nativeElement as HTMLElement;
    const banner = el.querySelector('.node-missing-banner');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('ActiviteInexistante');

    const resetBtn = banner?.querySelector('button') as HTMLButtonElement;
    resetBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.node-missing-banner')).toBeNull();
    expect(el.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('bascule vers Comparaison croisée, passe en 100 % et permet de Décomposer une ligne', async () => {
    const fixture = await render(SAMPLE_ENTRIES);
    const el = fixture.nativeElement as HTMLElement;

    const compareTab = el.querySelector('#tab-compare') as HTMLButtonElement;
    compareTab.click();
    fixture.detectChanges();

    expect(compareTab.getAttribute('aria-selected')).toBe('true');
    const heatmapTable = el.querySelector('.heatmap-table');
    expect(heatmapTable).not.toBeNull();

    // Bascule vers 100 %
    const pctBtn = Array.from(
      el.querySelectorAll('button.seg-btn') as NodeListOf<HTMLButtonElement>
    ).find((b) => b.textContent?.trim() === '100 %');
    pctBtn?.click();
    fixture.detectChanges();

    expect(el.querySelector('.heatmap-table tbody')?.textContent).toContain('%');

    // Clic sur Décomposer de la première ligne (Migration Core)
    const decomposeBtn = el.querySelector(
      '.heatmap-table button.row-action-btn'
    ) as HTMLButtonElement;
    decomposeBtn.click();
    fixture.detectChanges();

    expect(
      el.querySelector('#tab-drilldown')?.getAttribute('aria-selected')
    ).toBe('true');
    expect(el.querySelector('.breadcrumb-current')?.textContent?.trim()).toBe(
      'Migration Core'
    );
  });

  it('normalise automatiquement les axes lorsque rowDim === colDim dans les queryParams', async () => {
    const fixture = await render(SAMPLE_ENTRIES, {
      mode: 'compare',
      rowDim: 'site',
      colDim: 'site',
    });

    const el = fixture.nativeElement as HTMLElement;
    const colSelect = el.querySelector('#cmp-col-dim') as HTMLSelectElement;
    expect(colSelect.value).toBe('typeActivite');
  });
});
