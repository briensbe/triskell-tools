import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TimesheetEntry } from '../../core/models';
import { EmailDirectoryService } from '../../core/state/email-directory.service';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { deriveEmail } from '../../core/utils/resource-email.utils';
import { ANOMALIES_TODAY, AnomaliesSaisieComponent } from './anomalies-saisie.component';

function makeEntry(overrides: Partial<TimesheetEntry>): TimesheetEntry {
  return {
    idRessource: '1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: '1',
    tache: 'Tâche',
    tri: '20261109',
    mois: 11,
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

const WORKING_DAYS = [
  '20261109', '20261110', '20261111', '20261112', '20261113',
  '20261116', '20261117', '20261118', '20261119', '20261120',
  '20261123', '20261124', '20261125', '20261126', '20261127',
  '20261130', '20261201', '20261202', '20261203', '20261204',
];

const ENTRIES: TimesheetEntry[] = [
  // Alice : S46 complète, S47 à 3 j, S48 complète mais Booked, S49 sans saisie
  ...WORKING_DAYS.slice(0, 5).map((tri) => makeEntry({ tri })),
  ...WORKING_DAYS.slice(5, 8).map((tri) => makeEntry({ tri })),
  ...WORKING_DAYS.slice(10, 15).map((tri) => makeEntry({ tri, statutFeuilleTemps: 'Booked' })),
  // Bob : tout est saisi et soumis sur S46 à S49
  ...WORKING_DAYS.map((tri) =>
    makeEntry({ tri, idRessource: '2', ressource: 'Bob DUPONT' })
  ),
  // Carla : une seule journée soumise (semaines incomplètes uniquement)
  makeEntry({ tri: '20261109', idRessource: '3', ressource: 'Carla DURAND' }),
  // Dan : dernière saisie en S44 -> départ présumé, hors présence sur la période
  makeEntry({ tri: '20261030', idRessource: '4', ressource: 'Dan PETIT' }),
];

async function render() {
  await TestBed.configureTestingModule({
    imports: [AnomaliesSaisieComponent],
    providers: [
      {
        provide: TimesheetStore,
        useValue: {
          hasData: signal(true),
          sources: signal([{ exportDate: '2026-12-08T10:00:00.000Z' }]),
          unitEntriesAllYears: signal(ENTRIES),
        },
      },
      {
        provide: EmailDirectoryService,
        useValue: {
          load: async () => undefined,
          resolveEmail: (label: string, type: string) => deriveEmail(label, type),
        },
      },
      { provide: ANOMALIES_TODAY, useValue: () => new Date(2026, 11, 9, 12) },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(AnomaliesSaisieComponent);
  fixture.detectChanges();
  return fixture;
}

function names(root: HTMLElement): string[] {
  return Array.from(root.querySelectorAll('tr.resource-row .link-button')).map((button) =>
    (button.textContent ?? '').replace(/[▸▾]/g, '').trim()
  );
}

function rowOf(root: HTMLElement, name: string): HTMLElement {
  return Array.from(root.querySelectorAll<HTMLElement>('tr.resource-row')).find((tr) =>
    tr.textContent?.includes(name)
  )!;
}

describe('AnomaliesSaisieComponent', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('conserve la coche « mail envoyé » après navigation, pour la session uniquement', async () => {
    const opened = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const first = await render();
    (rowOf(first.nativeElement, 'Alice MARTIN').querySelector('.send-btn') as HTMLButtonElement).click();
    opened.mockRestore();
    first.destroy();
    TestBed.resetTestingModule();

    const second = await render();
    const root = second.nativeElement as HTMLElement;
    expect(rowOf(root, 'Alice MARTIN').querySelector('.mail-sent')).not.toBeNull();

    sessionStorage.clear();
    TestBed.resetTestingModule();
    const third = await render();
    expect(rowOf(third.nativeElement, 'Alice MARTIN').querySelector('.mail-sent')).toBeNull();
  });

  it('affiche par défaut les seules ressources en anomalie et filtre par type', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    // Tri par défaut sur la colonne Ressource croissant : Alice puis Carla
    expect(names(root)).toEqual(['Alice MARTIN', 'Carla DURAND']);
    expect(root.querySelector('#anomalies-count')?.textContent).toContain(
      '2 ressource(s) en anomalie sur 4'
    );
    expect(root.querySelectorAll('thead th').length).toBeGreaterThan(5);

    const type = root.querySelector('#anomalies-type') as HTMLSelectElement;
    type.value = 'NON_SOUMISE';
    type.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(names(root)).toEqual(['Alice MARTIN']);
  });

  it('génère un mailto vers l adresse déduite puis la destination modifiée', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    (rowOf(root, 'Alice MARTIN').querySelector('.mail-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    const link = root.querySelector('#mail-open') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toMatch(/^mailto:alice\.martin@ca-titres\.fr\?subject=/);
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain('S47');
    expect(root.querySelector('#mail-too-long')).toBeNull();

    const to = root.querySelector('#mail-to') as HTMLInputElement;
    to.value = 'autre@ca-titres.fr';
    to.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(
      (root.querySelector('#mail-open') as HTMLAnchorElement).getAttribute('href')
    ).toMatch(/^mailto:autre@ca-titres\.fr\?/);

    const content = root.querySelector('#mail-content') as HTMLTextAreaElement;
    content.value = 'x'.repeat(2100);
    content.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelector('#mail-too-long')).not.toBeNull();
  });

  it('envoie directement le mail généré sans ouvrir le panneau', async () => {
    const opened: string[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        opened.push(this.href);
      });
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    (rowOf(root, 'Alice MARTIN').querySelector('.send-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    click.mockRestore();

    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatch(/^mailto:alice\.martin@ca-titres\.fr\?subject=/);
    expect(decodeURIComponent(opened[0])).toContain('S47');
    expect(root.querySelector('#anomalies-mail')).toBeNull();
    expect(rowOf(root, 'Alice MARTIN').querySelector('.mail-sent')).not.toBeNull();
    expect(rowOf(root, 'Carla DURAND').querySelector('.mail-sent')).toBeNull();
  });

  it('coche la ligne après « Envoyer le mail » dans le panneau, pas après simple préparation', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    (rowOf(root, 'Alice MARTIN').querySelector('.mail-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(rowOf(root, 'Alice MARTIN').querySelector('.mail-sent')).toBeNull();

    const link = root.querySelector('#mail-open') as HTMLAnchorElement;
    expect(link.textContent).toContain('Envoyer le mail');
    link.addEventListener('click', (event) => event.preventDefault());
    link.click();
    fixture.detectChanges();
    expect(rowOf(root, 'Alice MARTIN').querySelector('.mail-sent')).not.toBeNull();
  });

  it('affiche les semaines hors présence et le badge de départ présumé dans toute la population', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    expect(names(root)).not.toContain('Dan PETIT');

    const showAll = Array.from(root.querySelectorAll<HTMLLabelElement>('label.check-field'))
      .find((label) => label.textContent?.includes('toute la population'))!
      .querySelector('input') as HTMLInputElement;
    showAll.checked = true;
    showAll.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const dan = rowOf(root, 'Dan PETIT');
    expect(dan.querySelector('.badge-departure')?.textContent).toContain(
      'Départ présumé (dernière saisie S44 2026)'
    );
    expect(dan.querySelectorAll('td.week-absent').length).toBe(4);
    expect(dan.textContent).toContain('Hors présence');
  });

  it('déplie le détail jour par jour d une ressource', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    (rowOf(root, 'Alice MARTIN').querySelector('.link-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const detail = root.querySelector('tr.detail-row') as HTMLElement;
    expect(detail.textContent).toContain('Aucune saisie');
    expect(detail.querySelectorAll('.detail-week').length).toBe(3);
  });

  it('filtre les ressources par texte saisi (insensible à la casse)', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    const search = root.querySelector('#anomalies-search') as HTMLInputElement;

    search.value = '  alice ';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(names(root)).toEqual(['Alice MARTIN']);

    search.value = 'inconnu';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(names(root)).toEqual([]);

    search.value = '';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(names(root)).toEqual(['Alice MARTIN', 'Carla DURAND']);
  });

  it('permet de trier les colonnes Ressource et Anomalies', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    const headers = Array.from(root.querySelectorAll<HTMLButtonElement>('thead th button'));
    const ressourceBtn = headers.find((b) => b.textContent?.includes('Ressource'))!;
    const anomaliesBtn = headers.find((b) => b.textContent?.includes('Anomalies'))!;

    expect(ressourceBtn.textContent).toContain('▲');
    expect(names(root)).toEqual(['Alice MARTIN', 'Carla DURAND']);

    ressourceBtn.click();
    fixture.detectChanges();
    expect(ressourceBtn.textContent).toContain('▼');
    expect(names(root)).toEqual(['Carla DURAND', 'Alice MARTIN']);

    anomaliesBtn.click();
    fixture.detectChanges();
    expect(anomaliesBtn.textContent).toContain('▲');
    expect(names(root)).toEqual(['Alice MARTIN', 'Carla DURAND']);

    anomaliesBtn.click();
    fixture.detectChanges();
    expect(anomaliesBtn.textContent).toContain('▼');
    expect(names(root)).toEqual(['Carla DURAND', 'Alice MARTIN']);
  });

  it('déplie et replie le détail au clic sur une ligne, sans déclencher sur les actions mail', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;
    const aliceRow = rowOf(root, 'Alice MARTIN');

    expect(root.querySelectorAll('tr.detail-row').length).toBe(0);

    aliceRow.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('tr.detail-row').length).toBe(1);

    const mailBtn = aliceRow.querySelector<HTMLButtonElement>('.mail-btn')!;
    mailBtn.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('tr.detail-row').length).toBe(1);
    expect(root.querySelector('.mail-panel')).not.toBeNull();

    aliceRow.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('tr.detail-row').length).toBe(0);
  });
});
