import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { MultiYearProjectsComponent } from './multi-year-projects.component';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: 'R1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Lyon',
    idTache: 'T1',
    tache: 'Dev',
    tri: '20250110',
    mois: 1,
    tempsSaisi: 10,
    statutFeuilleTemps: 'Submitted',
    unite: 'DED',
    dpt: 'SIDI',
    codeContribution: 'C1',
    libelleContribution: 'Contrib',
    chantier: 'Chantier A',
    codeParentDirect: 'L1',
    libelleParentDirect: 'Lot 1',
    typeParentDirect: 'Lot',
    codeActiviteRacine: '2024_001',
    activiteRacine: 'Trajectoire mobile',
    annee: 2025,
    dateDebutConso: '10/01/2025',
    dateFinConso: '10/01/2025',
    periode: 'S02',
    ...overrides,
  };
}

function createComponent(entries: readonly TimesheetEntry[], activeUnit = '') {
  const unitEntriesAllYears = signal<TimesheetEntry[]>([...entries]);
  const unitSignal = signal<string>(activeUnit);

  TestBed.configureTestingModule({
    imports: [MultiYearProjectsComponent],
    providers: [
      {
        provide: TimesheetStore,
        useValue: {
          unitEntriesAllYears,
          activeUnit: unitSignal,
        },
      },
    ],
  });

  const fixture = TestBed.createComponent(MultiYearProjectsComponent);
  fixture.detectChanges();
  return fixture;
}

describe('MultiYearProjectsComponent', () => {
  it('affiche par défaut les projets Lot + Evolution pluri-annuels et le Top 5 automatique', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({ codeActiviteRacine: '2021_102', activiteRacine: 'Refonte des sites', annee: 2023, tempsSaisi: 100 }),
      makeEntry({ codeActiviteRacine: '2021_102', activiteRacine: 'Refonte sites Web', annee: 2024, tempsSaisi: 50 }),
      makeEntry({ codeActiviteRacine: 'EVOL_CBL', activiteRacine: 'Enveloppe COBEL', typeParentDirect: 'Evolution', annee: 2023, tempsSaisi: 40 }),
      makeEntry({ codeActiviteRacine: 'EVOL_CBL', activiteRacine: 'Enveloppe COBEL', typeParentDirect: 'Evolution', annee: 2024, tempsSaisi: 60 }),
      makeEntry({ codeActiviteRacine: 'MAIN_TEC', activiteRacine: 'Maintenance technique', typeParentDirect: 'Maintenance', annee: 2023, tempsSaisi: 500 }),
      makeEntry({ codeActiviteRacine: 'MAIN_TEC', activiteRacine: 'Maintenance technique', typeParentDirect: 'Maintenance', annee: 2024, tempsSaisi: 500 }),
    ];

    const fixture = createComponent(entries, 'DED');
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Projets pluri-annuels');
    expect(el.textContent).toContain('2023 → 2024');
    expect(el.textContent).toContain('Refonte sites Web');
    expect(el.textContent).toContain('Enveloppe COBEL');
    expect(el.textContent).not.toContain('Maintenance technique');
    expect(el.textContent).toContain('Top 5 automatique');
  });

  it('affiche un bandeau informatif lorsqu une seule année est chargée et conserve les projets', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({ codeActiviteRacine: '2026_007', activiteRacine: 'C Bourse', annee: 2026, tempsSaisi: 300 }),
    ];

    const fixture = createComponent(entries);
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Un seul exercice est actuellement chargé (2026)');
    expect(el.textContent).toContain('C Bourse');
  });

  it('permet de sélectionner des projets pour la comparaison, plafonne à 8 et change le mode graphique', () => {
    const entries: TimesheetEntry[] = [];
    for (let i = 1; i <= 10; i++) {
      entries.push(
        makeEntry({ codeActiviteRacine: `P${i}`, activiteRacine: `Projet ${i}`, annee: 2024, tempsSaisi: i * 10 }),
        makeEntry({ codeActiviteRacine: `P${i}`, activiteRacine: `Projet ${i}`, annee: 2025, tempsSaisi: i * 15 })
      );
    }

    const fixture = createComponent(entries);
    const comp = fixture.componentInstance as unknown as {
      toggleProjectSelection: (k: string) => void;
      setChartMode: (m: 'groupedBar' | 'line' | 'stackedBar') => void;
      activeSelectedKeys: () => string[];
      selectionLimitNotice: () => boolean;
      comparisonChartConfig: () => { type: string; data: { datasets: unknown[] } };
    };

    for (let i = 1; i <= 9; i++) {
      comp.toggleProjectSelection(`P${i}`);
    }
    fixture.detectChanges();

    expect(comp.activeSelectedKeys()).toHaveLength(8);
    expect(comp.selectionLimitNotice()).toBe(true);
    expect(comp.comparisonChartConfig().data.datasets).toHaveLength(8);

    comp.setChartMode('line');
    fixture.detectChanges();
    expect(comp.comparisonChartConfig().type).toBe('line');
  });

  it('déplie une ligne projet pour afficher ses anciens libellés, lots et contributeurs', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({
        codeActiviteRacine: '2021_095',
        activiteRacine: 'PERI 2023',
        libelleParentDirect: 'Lot Relevés',
        ressource: 'Alice MARTIN',
        annee: 2023,
        tempsSaisi: 40,
      }),
      makeEntry({
        codeActiviteRacine: '2021_095',
        activiteRacine: 'PERI Intégral',
        codeParentDirect: 'L2',
        libelleParentDirect: 'Lot PAS',
        idRessource: 'R2',
        ressource: 'Bob DUPONT',
        typeRessource: 'Externe',
        annee: 2024,
        tempsSaisi: 60,
      }),
    ];

    const fixture = createComponent(entries);
    const expandBtn = fixture.nativeElement.querySelector('.expand-btn') as HTMLButtonElement;
    expandBtn.click();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Historique des libellés');
    expect(text).toContain('PERI 2023');
    expect(text).toContain('Lot PAS');
    expect(text).toContain('Bob DUPONT');
  });
});
