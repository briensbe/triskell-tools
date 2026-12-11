import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { DeveloperSpaceComponent } from './developer-space.component';

function makeEntry(overrides: Partial<TimesheetEntry>): TimesheetEntry {
  return {
    idRessource: '1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: '1',
    tache: 'Tâche',
    tri: '20260803',
    mois: 8,
    tempsSaisi: 1,
    statutFeuilleTemps: 'Submitted',
    unite: 'Unité A',
    dpt: 'Dpt',
    codeContribution: 'C1',
    libelleContribution: 'Contribution',
    chantier: 'Chantier',
    codeParentDirect: 'L1',
    libelleParentDirect: 'Lot',
    typeParentDirect: 'Lot',
    codeActiviteRacine: 'R1',
    activiteRacine: 'Projet',
    annee: 2026,
    dateDebutConso: '',
    dateFinConso: '',
    periode: '',
    ...overrides,
  };
}

describe('DeveloperSpaceComponent', () => {
  it('ouvre le calendrier sur le dernier mois saisi par la ressource, pas par l’export', async () => {
    localStorage.setItem('triskell-tools:selected-resource', 'Alice MARTIN');
    const entries = [
      makeEntry({}),
      makeEntry({ idRessource: '2', ressource: 'Bob DUPONT', tri: '20261201', mois: 12 }),
    ];
    await TestBed.configureTestingModule({
      imports: [DeveloperSpaceComponent],
      providers: [
        {
          provide: TimesheetStore,
          useValue: {
            scopedEntries: signal(entries),
            activeYear: signal(2026),
            metadata: signal(null),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(DeveloperSpaceComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const heading = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(heading).toContain('Août 2026');
    localStorage.removeItem('triskell-tools:selected-resource');
  });
});
