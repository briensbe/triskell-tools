import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../models';
import { localNoon } from '../utils/iso-week.utils';
import { buildTimesheetAnomalies } from './timesheet-anomalies.aggregator';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: '1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: '10',
    tache: 'Développement API',
    tri: '20261109',
    mois: 11,
    tempsSaisi: 1,
    statutFeuilleTemps: 'Submitted',
    unite: 'Unité A',
    dpt: 'Dpt',
    codeContribution: 'Cn1',
    libelleContribution: 'DED - API',
    chantier: 'Chantier Alpha',
    codeParentDirect: 'Lo1',
    libelleParentDirect: 'Lot API',
    typeParentDirect: 'Lot',
    codeActiviteRacine: '2026_001',
    activiteRacine: 'Projet Alpha',
    annee: 2026,
    dateDebutConso: '',
    dateFinConso: '',
    periode: '',
    ...overrides,
  };
}

/** Une saisie de 1 j par date fournie. */
function days(
  overrides: Partial<TimesheetEntry>,
  tris: readonly string[]
): TimesheetEntry[] {
  return tris.map((tri) => makeEntry({ ...overrides, tri }));
}

const FULL_WEEKS = [
  // S46, S47, S48, S49, S50 (lundi à vendredi)
  ...['09', '10', '11', '12', '13'].map((d) => `202611${d}`),
  ...['16', '17', '18', '19', '20'].map((d) => `202611${d}`),
  ...['23', '24', '25', '26', '27'].map((d) => `202611${d}`),
  ...['30'].map((d) => `202611${d}`),
  ...['01', '02', '03', '04'].map((d) => `202612${d}`),
];

const TODAY = localNoon(2026, 12, 9); // mercredi, S50
const BASE = {
  startWeek: { year: 2026, week: 46 },
  endWeek: { year: 2026, week: 51 },
  today: TODAY,
  excludeEndOfMission: false,
};

function cells(res: ReturnType<typeof buildTimesheetAnomalies>, name: string) {
  return res.rows.find((r) => r.ressource === name)!.cells;
}

describe('buildTimesheetAnomalies', () => {
  it('distingue semaine complète, partielle et sans saisie', () => {
    const entries = [
      ...days({}, FULL_WEEKS.slice(0, 5)), // S46 complète
      ...days({}, FULL_WEEKS.slice(5, 8)), // S47 : 3 j
      // S48 : aucune saisie
      ...days({}, FULL_WEEKS.slice(15, 16)), // S49 : 1 j
    ];
    const res = buildTimesheetAnomalies(entries, BASE);
    const [s46, s47, s48, s49] = cells(res, 'Alice MARTIN');

    expect(s46).toMatchObject({ state: 'ok', totalDays: 5, incomplete: false });
    expect(s47).toMatchObject({ state: 'anomaly', totalDays: 3, incomplete: true });
    expect(s48).toMatchObject({ state: 'anomaly', totalDays: 0, incomplete: true });
    expect(s49).toMatchObject({ state: 'anomaly', totalDays: 1, incomplete: true });
    expect(res.weeks.map((w) => w.label)).toEqual([
      'S46 2026',
      'S47 2026',
      'S48 2026',
      'S49 2026',
      'S50 2026',
      'S51 2026',
    ]);
  });

  it('marque NON_SOUMISE les semaines avec Booked ou Changed et cumule avec INCOMPLETE', () => {
    const entries = [
      ...days({ statutFeuilleTemps: 'Booked' }, FULL_WEEKS.slice(0, 5)),
      ...days({ statutFeuilleTemps: 'Submitted' }, FULL_WEEKS.slice(5, 7)),
      ...days({ statutFeuilleTemps: 'Changed' }, FULL_WEEKS.slice(7, 8)),
    ];
    const res = buildTimesheetAnomalies(entries, BASE);
    const [s46, s47] = cells(res, 'Alice MARTIN');

    expect(s46).toMatchObject({ unsubmitted: true, incomplete: false, state: 'anomaly' });
    expect(s47).toMatchObject({ unsubmitted: true, incomplete: true, totalDays: 3 });
    expect(s46.days.every((d) => d.hasUnsubmitted)).toBe(true);
    expect(s47.days[2]).toMatchObject({ statuses: ['Changed'], hasUnsubmitted: true });
  });

  it('ne porte aucune anomalie sur la semaine en cours ni sur les semaines futures', () => {
    const entries = [
      ...days({}, FULL_WEEKS.slice(0, 5)),
      ...days({ statutFeuilleTemps: 'Booked' }, ['20261207']), // S50 en cours
      ...days({ statutFeuilleTemps: 'Booked' }, ['20261214']), // S51 future
    ];
    const res = buildTimesheetAnomalies(entries, BASE);
    const row = cells(res, 'Alice MARTIN');
    const s50 = row[4];
    const s51 = row[5];

    expect(s50).toMatchObject({ state: 'current', incomplete: false, unsubmitted: false, totalDays: 1 });
    expect(s51).toMatchObject({ state: 'future', incomplete: false, unsubmitted: false });
  });

  it('inclut dans la population les ressources sans saisie sur la période, sur les années couvertes', () => {
    const entries = [
      ...days({ idRessource: '1' }, FULL_WEEKS.slice(0, 5)),
      // Bob : saisie en 2026 hors période -> dans la population, toutes semaines incomplètes
      makeEntry({ idRessource: '2', ressource: 'Bob DUPONT', tri: '20260105', mois: 1 }),
      // Carla : uniquement en 2025, année non couverte -> hors population
      makeEntry({
        idRessource: '3',
        ressource: 'Carla DURAND',
        tri: '20251210',
        mois: 12,
        annee: 2025,
      }),
    ];
    const res = buildTimesheetAnomalies(entries, BASE);

    expect(res.rows.map((r) => r.ressource).sort()).toEqual(['Alice MARTIN', 'Bob DUPONT']);
    expect(res.populationSize).toBe(2);
    expect(cells(res, 'Bob DUPONT').filter((c) => c.state === 'anomaly')).toHaveLength(4);
  });

  it('compte les semaines à cheval sur deux années sur les deux années', () => {
    const entries = [
      ...days({}, ['20261228', '20261229', '20261230', '20261231']),
      makeEntry({ tri: '20270101', annee: 2027, mois: 1 }),
    ];
    const res = buildTimesheetAnomalies(entries, {
      startWeek: { year: 2026, week: 53 },
      endWeek: { year: 2026, week: 53 },
      today: localNoon(2027, 1, 20),
      excludeEndOfMission: false,
    });

    expect(cells(res, 'Alice MARTIN')[0]).toMatchObject({ state: 'ok', totalDays: 5 });
  });

  it('exclut les fins de mission à la demande', () => {
    const entries = [
      ...days({ idRessource: '1' }, FULL_WEEKS.slice(0, 5)),
      makeEntry({
        idRessource: '2',
        ressource: 'Baptiste MONNIER (Fin de mission)',
        tri: '20261109',
      }),
    ];

    expect(buildTimesheetAnomalies(entries, BASE).rows).toHaveLength(2);
    const res = buildTimesheetAnomalies(entries, { ...BASE, excludeEndOfMission: true });
    expect(res.rows.map((r) => r.ressource)).toEqual(['Alice MARTIN']);
  });

  it('trie par nombre de semaines en anomalie décroissant puis par nom', () => {
    const entries = [
      ...days({ idRessource: '1', ressource: 'Alice MARTIN' }, FULL_WEEKS.slice(0, 20)),
      makeEntry({ idRessource: '2', ressource: 'Zoé ZED', tri: '20261109' }),
      makeEntry({ idRessource: '3', ressource: 'Bob DUPONT', tri: '20261109' }),
    ];
    const res = buildTimesheetAnomalies(entries, BASE);

    expect(res.rows.map((r) => r.ressource)).toEqual(['Bob DUPONT', 'Zoé ZED', 'Alice MARTIN']);
    expect(res.resourcesInAnomaly).toBe(2);
    expect(res.rows[0].incompleteWeeksCount).toBe(4);
  });

  it('ignore les saisies sans date valide et inverse les bornes', () => {
    const entries = [
      makeEntry({ tri: '' }),
      ...days({}, FULL_WEEKS.slice(0, 5)),
    ];
    const res = buildTimesheetAnomalies(entries, {
      ...BASE,
      startWeek: BASE.endWeek,
      endWeek: BASE.startWeek,
    });

    expect(res.weeks[0].label).toBe('S46 2026');
    expect(cells(res, 'Alice MARTIN')[0].state).toBe('ok');
  });
});
