import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TimesheetEntry } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { SyntheseFeuilleTempsComponent } from './synthese-feuille-temps.component';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: '1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: '10',
    tache: 'Développement API',
    tri: '20260105',
    mois: 1,
    tempsSaisi: 1,
    statutFeuilleTemps: 'Submitted',
    unite: 'SIDI-Distribution',
    dpt: 'SI Distribution',
    codeContribution: 'Cn1',
    libelleContribution: 'DED - API',
    chantier: 'Chantier A',
    codeParentDirect: 'Lo1',
    libelleParentDirect: 'Lot API',
    typeParentDirect: 'Lot',
    codeActiviteRacine: '2026_001',
    activiteRacine: 'Projet Alpha',
    annee: 2026,
    dateDebutConso: '05/01/2026',
    dateFinConso: '05/01/2026',
    periode: '1 / 2026',
    ...overrides,
  };
}

describe('SyntheseFeuilleTempsComponent', () => {
  let fixture: ComponentFixture<SyntheseFeuilleTempsComponent>;
  let entriesSignal: ReturnType<typeof signal<TimesheetEntry[]>>;

  const sampleEntries: TimesheetEntry[] = [
    makeEntry({
      mois: 1,
      tri: '20260105',
      dateDebutConso: '05/01/2026',
      statutFeuilleTemps: 'Submitted',
      activiteRacine: 'Projet Alpha',
      libelleParentDirect: 'Lot API',
      libelleContribution: 'DED - API',
      tache: 'Développement API',
      ressource: 'Alice MARTIN',
    }),
    makeEntry({
      mois: 2,
      tri: '20260203',
      dateDebutConso: '03/02/2026',
      statutFeuilleTemps: 'Booked',
      activiteRacine: 'Projet Beta',
      libelleParentDirect: 'Lot Front',
      libelleContribution: 'DED - UI',
      tache: 'Intégration UI',
      ressource: 'Bob DUPONT',
    }),
  ];

  function getBreadcrumbButtons(): HTMLButtonElement[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('.level-breadcrumb .level-btn')
    );
  }

  function getBodyRows(): HTMLTableRowElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('tbody tr'));
  }

  function getCustomBadge(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.custom-badge');
  }

  beforeEach(async () => {
    entriesSignal = signal<TimesheetEntry[]>(sampleEntries);

    await TestBed.configureTestingModule({
      imports: [SyntheseFeuilleTempsComponent],
      providers: [
        {
          provide: TimesheetStore,
          useValue: {
            entries: entriesSignal.asReadonly(),
            scopedEntries: entriesSignal.asReadonly(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SyntheseFeuilleTempsComponent);
    fixture.detectChanges();
  });

  it('affiche uniquement le niveau Unité par défaut avec le fil d Ariane interactif sans boutons Tout déplier / Tout replier', () => {
    const buttons = getBreadcrumbButtons();
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      'Unité',
      'Activité racine',
      'Parent',
      'Contribution',
      'Tâche',
      'Ressource',
    ]);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[0].classList.contains('level-btn-active')).toBe(true);
    expect(buttons[1].classList.contains('level-btn-active')).toBe(false);
    expect(getCustomBadge()).toBeNull();
    expect(fixture.nativeElement.querySelector('.tree-actions')).toBeNull();

    const rows = getBodyRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].classList.contains('depth-0')).toBe(true);
  });

  it('déplie et replie globalement jusqu au niveau cliqué dans le fil d Ariane', () => {
    const buttons = getBreadcrumbButtons();

    // Clic sur Parent (depth 2) -> 1 Unité + 2 Activités + 2 Parents = 5 lignes
    buttons[2].click();
    fixture.detectChanges();
    expect(getBodyRows().map((r) => r.className)).toEqual([
      'depth-0',
      'depth-1',
      'depth-2',
      'depth-1',
      'depth-2',
    ]);
    expect(buttons[0].classList.contains('level-btn-active')).toBe(true);
    expect(buttons[1].classList.contains('level-btn-active')).toBe(true);
    expect(buttons[2].classList.contains('level-btn-active')).toBe(true);
    expect(buttons[2].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[3].classList.contains('level-btn-active')).toBe(false);

    // Clic sur Ressource (depth 5) -> 1 + 2*(1+1+1+1+1) = 11 lignes
    buttons[5].click();
    fixture.detectChanges();
    const allRows = getBodyRows();
    expect(allRows).toHaveLength(11);
    expect(allRows.some((r) => r.classList.contains('depth-5'))).toBe(true);

    // Clic sur Unité (depth 0) -> tout replié
    buttons[0].click();
    fixture.detectChanges();
    expect(getBodyRows()).toHaveLength(1);
    expect(getBodyRows()[0].classList.contains('depth-0')).toBe(true);
  });

  it('conserve la cohérence du niveau cible lors des changements de filtres (Mois, Statut, Recherche)', () => {
    const buttons = getBreadcrumbButtons();
    const moisSelect: HTMLSelectElement = fixture.nativeElement.querySelector('#sft-mois');
    const statutSelect: HTMLSelectElement = fixture.nativeElement.querySelector('#sft-statut');
    const searchInput: HTMLInputElement = fixture.nativeElement.querySelector('#sft-search');

    // Filtrer d'abord sur le mois 1 (seul Projet Alpha est présent)
    moisSelect.value = '1';
    moisSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    // Déplier jusqu'à Parent (depth 2)
    buttons[2].click();
    fixture.detectChanges();
    expect(getBodyRows().map((r) => r.className)).toEqual(['depth-0', 'depth-1', 'depth-2']);

    // Revenir sur toute l'année : Projet Beta apparaît et doit aussi être déplié jusqu'à Parent
    moisSelect.value = 'ALL';
    moisSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(getBodyRows().map((r) => r.className)).toEqual([
      'depth-0',
      'depth-1',
      'depth-2',
      'depth-1',
      'depth-2',
    ]);

    // Filtrer par statut Booked : seul Projet Beta reste, toujours déplié jusqu'à Parent
    statutSelect.value = 'Booked';
    statutSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(getBodyRows().map((r) => r.className)).toEqual(['depth-0', 'depth-1', 'depth-2']);

    // Réinitialiser statut et filtrer par recherche "Alpha" : reste déplié jusqu'à Parent
    statutSelect.value = 'ALL';
    statutSelect.dispatchEvent(new Event('change'));
    searchInput.value = 'Alpha';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(getBodyRows().map((r) => r.className)).toEqual(['depth-0', 'depth-1', 'depth-2']);
  });

  it('passe en état Personnalisé lors d un clic manuel et revient à l état nominal à l annulation ou au clic sur un niveau', () => {
    const buttons = getBreadcrumbButtons();

    // Clic manuel sur le bouton toggle de la ligne Unité (alors que targetDepth = 0)
    const uniteToggle: HTMLButtonElement = fixture.nativeElement.querySelector('tbody .toggle-btn');
    uniteToggle.click();
    fixture.detectChanges();

    expect(getCustomBadge()?.textContent?.trim()).toBe('Personnalisé');
    expect(getBodyRows()).toHaveLength(3); // 1 Unité + 2 Activités
    expect(buttons.every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true);

    // Re-cliquer sur la même ligne Unité annule l'écart -> retour à l'état nominal
    const uniteToggleAgain: HTMLButtonElement =
      fixture.nativeElement.querySelector('tbody .toggle-btn');
    uniteToggleAgain.click();
    fixture.detectChanges();

    expect(getCustomBadge()).toBeNull();
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(getBodyRows()).toHaveLength(1);

    // Re-créer un état personnalisé puis cliquer sur Tâche (depth 4) pour réaligner
    fixture.nativeElement.querySelector('tbody .toggle-btn').click();
    fixture.detectChanges();
    expect(getCustomBadge()).not.toBeNull();

    buttons[4].click();
    fixture.detectChanges();
    expect(getCustomBadge()).toBeNull();
    expect(buttons[4].getAttribute('aria-pressed')).toBe('true');
    expect(getBodyRows().some((r) => r.classList.contains('depth-4'))).toBe(true);
    expect(getBodyRows().some((r) => r.classList.contains('depth-5'))).toBe(false);
  });

  it('virtualise le rendu des lignes et affiche un spinner discret sur un grand jeu de données', () => {
    const manyEntries: TimesheetEntry[] = Array.from({ length: 550 }, (_, i) =>
      makeEntry({
        activiteRacine: `Projet ${String(i).padStart(3, '0')}`,
        libelleParentDirect: `Lot ${i}`,
        libelleContribution: `Contrib ${i}`,
        tache: `Tâche ${i}`,
        ressource: `Dev ${i}`,
      })
    );
    entriesSignal.set(manyEntries);
    fixture.detectChanges();

    let rafCallback: FrameRequestCallback | null = null;
    const rafSpy = vi
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        rafCallback = cb;
        return 1;
      });

    try {
      const buttons = getBreadcrumbButtons();
      buttons[5].click();
      fixture.detectChanges();

      // Pendant la frame en attente : le spinner discret est visible
      expect(fixture.nativeElement.querySelector('.level-spinner')).not.toBeNull();
      expect(rafCallback).not.toBeNull();

      // Exécution de la frame : le spinner disparaît et le DOM reste borné par la virtualisation
      rafCallback!(16);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.level-spinner')).toBeNull();
      const dataRows = fixture.nativeElement.querySelectorAll('tbody tr:not(.virtual-spacer)');
      const spacers = fixture.nativeElement.querySelectorAll('tbody tr.virtual-spacer');
      expect(dataRows.length).toBeGreaterThan(0);
      expect(dataRows.length).toBeLessThan(100);
      expect(spacers.length).toBe(1);
    } finally {
      rafSpy.mockRestore();
    }
  });
});
