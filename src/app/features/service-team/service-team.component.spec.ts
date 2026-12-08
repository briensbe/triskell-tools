import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { ServiceTeamComponent } from './service-team.component';

function makeEntry(
  idRessource: string,
  ressource: string,
  tempsSaisi: number
): TimesheetEntry {
  return {
    idRessource,
    typeRessource: 'Interne',
    ressource,
    siteRessource: 'Annecy',
    idTache: '1',
    tache: 'Tâche',
    tri: '20260105',
    mois: 1,
    tempsSaisi,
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
    dateDebutConso: '05/01/2026',
    dateFinConso: '05/01/2026',
    periode: '1 / 2026',
  };
}

async function render(unit: string, entries: readonly TimesheetEntry[]) {
  await TestBed.configureTestingModule({
    imports: [ServiceTeamComponent],
    providers: [
      {
        provide: TimesheetStore,
        useValue: {
          activeUnit: signal(unit),
          scopedEntries: signal(entries),
        },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ServiceTeamComponent);
  fixture.detectChanges();
  return fixture;
}

describe('ServiceTeamComponent', () => {
  it('recherche et trie les ressources', async () => {
    const fixture = await render('Unité A', [
      makeEntry('2', 'Bruno DUPONT', 3),
      makeEntry('1', 'Alice MARTIN', 1),
    ]);

    const search = fixture.nativeElement.querySelector(
      '#service-search'
    ) as HTMLInputElement;
    search.value = 'Bruno';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Bruno DUPONT');
    expect(rows[0].textContent).not.toContain('Alice MARTIN');

    search.value = '';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const totalHeader = Array.from(
      fixture.nativeElement.querySelectorAll('thead button') as NodeListOf<HTMLButtonElement>
    )
      .find((button: HTMLButtonElement) => button.textContent?.startsWith('Total'));
    totalHeader?.click();
    totalHeader?.click();
    fixture.detectChanges();

    rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows[0].textContent).toContain('Bruno DUPONT');
  });

  it('invite à choisir une unité sans afficher de tableau global', async () => {
    const fixture = await render('', [makeEntry('1', 'Alice MARTIN', 1)]);

    expect(fixture.nativeElement.textContent).toContain(
      'Choisissez une unité dans l’en-tête'
    );
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
  });
});
