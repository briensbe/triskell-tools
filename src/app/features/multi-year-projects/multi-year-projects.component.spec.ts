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

  it('entre en mode Focus, conserve l état global au retour, gère la tranche Autres et la bascule Lots/Contributeurs', () => {
    const entries: TimesheetEntry[] = [];
    for (let i = 1; i <= 7; i++) {
      entries.push(
        makeEntry({
          codeActiviteRacine: 'EVOL_SCE',
          activiteRacine: 'Enveloppe Sécurité',
          typeParentDirect: 'Evolution',
          codeParentDirect: `L${i}`,
          libelleParentDirect: i <= 6 ? `Obsolescence Lot ${i}` : 'Audit Pentest',
          idRessource: `R${(i % 2) + 1}`,
          ressource: i % 2 === 0 ? 'Alice MARTIN' : 'Bob DUPONT',
          annee: 2024,
          tempsSaisi: i * 10,
        }),
        makeEntry({
          codeActiviteRacine: 'EVOL_SCE',
          activiteRacine: 'Enveloppe Sécurité',
          typeParentDirect: 'Evolution',
          codeParentDirect: `L${i}`,
          libelleParentDirect: i <= 6 ? `Obsolescence Lot ${i}` : 'Audit Pentest',
          idRessource: `R${(i % 2) + 1}`,
          ressource: i % 2 === 0 ? 'Alice MARTIN' : 'Bob DUPONT',
          annee: 2025,
          tempsSaisi: i * 12,
        })
      );
    }

    const fixture = createComponent(entries);
    const comp = fixture.componentInstance as unknown as {
      searchQuery: { set: (v: string) => void; (): string };
      toggleProjectSelection: (k: string) => void;
      activeSelectedKeys: () => string[];
      enterFocus: (k: string) => void;
      exitFocus: () => void;
      setFocusAxis: (a: 'parents' | 'contributors') => void;
      focusSearch: { set: (v: string) => void };
      setFocusChartMode: (m: 'groupedBar' | 'line' | 'stackedBar') => void;
      toggleFocusItemSelection: (k: string) => void;
      focusChartConfig: () => {
        type: string;
        data: { datasets: { label: string }[] };
      };
      focusSortedItems: () => { label: string }[];
    };

    // État global avant entrée en Focus
    comp.searchQuery.set('Sécurité');
    comp.toggleProjectSelection('EVOL_SCE');
    fixture.detectChanges();

    // Entrée en mode Focus
    comp.enterFocus('EVOL_SCE');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Tous les projets');
    expect(text).toContain('Enveloppe Sécurité');
    expect(comp.focusSortedItems()).toHaveLength(7);

    // En barres empilées avec 7 lots, Top 5 + série "Autres (2 lots)" = 6 datasets
    const stackedLabels = comp
      .focusChartConfig()
      .data.datasets.map((d) => d.label);
    expect(stackedLabels).toHaveLength(6);
    expect(stackedLabels[5]).toBe('Autres (2 lots)');

    // Recherche locale "Obsolescence" filtre tableau + graphique (6 lots -> Top 5 + Autres 1 lot)
    comp.focusSearch.set('Obsolescence');
    fixture.detectChanges();
    expect(comp.focusSortedItems()).toHaveLength(6);

    // Sélection manuelle + mode Courbes (pas de tranche Autres)
    comp.toggleFocusItemSelection('L1');
    comp.toggleFocusItemSelection('L2');
    comp.setFocusChartMode('line');
    fixture.detectChanges();
    expect(comp.focusChartConfig().type).toBe('line');
    expect(comp.focusChartConfig().data.datasets).toHaveLength(2);

    // Bascule sur l'axe Contributeurs
    comp.setFocusAxis('contributors');
    fixture.detectChanges();
    expect(comp.focusSortedItems()).toHaveLength(2);

    // Retour à la liste globale : l'état global est intact
    comp.exitFocus();
    fixture.detectChanges();
    expect(comp.searchQuery()).toBe('Sécurité');
    expect(comp.activeSelectedKeys()).toEqual(['EVOL_SCE']);
  });
});
