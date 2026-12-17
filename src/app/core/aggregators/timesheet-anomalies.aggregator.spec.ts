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

  it('ne porte aucune anomalie sur la semaine en cours ni sur une semaine future complète ou vide', () => {
    const entries = [
      ...days({}, FULL_WEEKS.slice(0, 5)),
      ...days({ statutFeuilleTemps: 'Booked' }, ['20261207']), // S50 en cours
      ...days({}, ['20261214', '20261215', '20261216', '20261217', '20261218']), // S51 future complète et soumise
    ];
    const res = buildTimesheetAnomalies(entries, BASE);
    const row = cells(res, 'Alice MARTIN');
    const s50 = row[4];
    const s51 = row[5];

    expect(s50).toMatchObject({ state: 'current', incomplete: false, unsubmitted: false, totalDays: 1 });
    expect(s51).toMatchObject({ state: 'future', incomplete: false, unsubmitted: false });
  });

  it('signale une semaine future partielle comme incomplète et non soumise, et une semaine future complète non soumise', () => {
    const entries = [
      ...days({}, FULL_WEEKS.slice(0, 5)),
      ...days({ statutFeuilleTemps: 'Booked' }, ['20261214']), // S51 future : 1 jour sur 5
      ...days({ statutFeuilleTemps: 'Booked' }, ['20261221', '20261222', '20261223', '20261224', '20261225']), // S52 complète
    ];
    const res = buildTimesheetAnomalies(entries, { ...BASE, endWeek: { year: 2026, week: 52 } });
    const row = cells(res, 'Alice MARTIN');
    const s51 = row[5];
    const s52 = row[6];

    expect(s51).toMatchObject({ state: 'anomaly', incomplete: true, unsubmitted: true, totalDays: 1, expectedDays: 5 });
    expect(s51.days[1]).toMatchObject({ totalDays: 0, inPresence: true });
    expect(s52).toMatchObject({ state: 'anomaly', incomplete: false, unsubmitted: true });
  });

  it("exclut des jours attendus les jours d'une année absente des données (S53 2026)", () => {
    const entries = days({}, ['20261228', '20261229', '20261230', '20261231']);
    const res = buildTimesheetAnomalies(entries, {
      ...BASE,
      startWeek: { year: 2026, week: 53 },
      endWeek: { year: 2026, week: 53 },
      today: localNoon(2027, 1, 13),
    });
    const s53 = cells(res, 'Alice MARTIN')[0];

    expect(s53).toMatchObject({ state: 'ok', totalDays: 4, expectedDays: 4, incomplete: false });
    expect(s53.days[4]).toMatchObject({ tri: '20270101', outOfExport: true, inPresence: false });
  });

  it('évalue la semaine dès le samedi une fois le vendredi passé', () => {
    const entries = [
      ...days({}, FULL_WEEKS.slice(0, 5)),
      ...days({ statutFeuilleTemps: 'Booked' }, ['20261207']), // S50 incomplète et non soumise
    ];

    const friday = buildTimesheetAnomalies(entries, { ...BASE, today: localNoon(2026, 12, 11) });
    expect(cells(friday, 'Alice MARTIN')[4]).toMatchObject({ state: 'current', incomplete: false });

    const saturday = buildTimesheetAnomalies(entries, { ...BASE, today: localNoon(2026, 12, 12) });
    expect(saturday.weeks[4].timing).toBe('past');
    expect(cells(saturday, 'Alice MARTIN')[4]).toMatchObject({
      state: 'anomaly',
      incomplete: true,
      unsubmitted: true,
      totalDays: 1,
    });

    const sunday = buildTimesheetAnomalies(entries, { ...BASE, today: localNoon(2026, 12, 13) });
    expect(sunday.weeks[4].timing).toBe('past');
    expect(cells(sunday, 'Alice MARTIN')[4].state).toBe('anomaly');
  });

  it('inclut dans la population les ressources sans saisie sur la période, sur les années couvertes', () => {
    const entries = [
      ...days({ idRessource: '1' }, FULL_WEEKS.slice(0, 5)),
      // Bob : présent avant la période et encore en S49 -> S47 et S48 vides en anomalie
      makeEntry({ idRessource: '2', ressource: 'Bob DUPONT', tri: '20260105', mois: 1 }),
      makeEntry({ idRessource: '2', ressource: 'Bob DUPONT', tri: '20261204' }),
      // Dan : dernière saisie en janvier -> départ présumé, entièrement hors présence
      makeEntry({ idRessource: '4', ressource: 'Dan PETIT', tri: '20260105', mois: 1 }),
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

    expect(res.rows.map((r) => r.ressource).sort()).toEqual([
      'Alice MARTIN',
      'Bob DUPONT',
      'Dan PETIT',
    ]);
    expect(res.populationSize).toBe(3);
    expect(cells(res, 'Bob DUPONT').filter((c) => c.state === 'anomaly')).toHaveLength(4);
    const dan = res.rows.find((r) => r.ressource === 'Dan PETIT')!;
    expect(dan.anomalyWeeksCount).toBe(0);
    expect(dan.cells.slice(0, 4).every((c) => c.state === 'absent')).toBe(true);
    expect(dan.presumedDeparture).toEqual({ lastWeekLabel: 'S02 2026', reason: 'inactivity' });
  });

  it('ne signale rien avant la première saisie et ajuste l attendu de la semaine d arrivée', () => {
    // Arrivée le mercredi 18/11 (S47) : 3 j attendus en S47, S46 hors présence
    const entries = days({}, ['20261118', '20261119', '20261120', ...FULL_WEEKS.slice(10, 20)]);
    const [s46, s47, s48] = cells(buildTimesheetAnomalies(entries, BASE), 'Alice MARTIN');

    expect(s46).toMatchObject({ state: 'absent', expectedDays: 0, incomplete: false });
    expect(s47).toMatchObject({ state: 'ok', expectedDays: 3, totalDays: 3 });
    expect(s47.days.map((d) => d.inPresence)).toEqual([false, false, true, true, true]);
    expect(s48).toMatchObject({ state: 'ok', expectedDays: 5 });
  });

  it('attend 4 j quand l export commence un mardi', () => {
    // Saisies à partir du mardi 1er décembre (S49)
    const entries = days({}, ['20261201', '20261202', '20261203', '20261204']);
    const row = cells(buildTimesheetAnomalies(entries, BASE), 'Alice MARTIN');

    expect(row.slice(0, 3).every((c) => c.state === 'absent')).toBe(true);
    expect(row[3]).toMatchObject({ state: 'ok', expectedDays: 4, totalDays: 4 });
  });

  it('présume un départ à partir de 4 semaines passées sans saisie', () => {
    const today = localNoon(2026, 12, 9); // dernière semaine passée : S49
    const run = (lastTri: string) =>
      buildTimesheetAnomalies(days({}, [lastTri]), { ...BASE, today }).rows[0];

    // Dernière saisie S47 (2 semaines vides) : oubli, pas de départ
    const forgot = run('20261116');
    expect(forgot.presumedDeparture).toBeNull();
    expect(forgot.cells[2]).toMatchObject({ state: 'anomaly', incomplete: true, expectedDays: 5 });

    // Dernière saisie S45 (4 semaines vides) : seuil atteint
    const left = run('20261106');
    expect(left.presumedDeparture).toEqual({ lastWeekLabel: 'S45 2026', reason: 'inactivity' });
    expect(left.cells.slice(0, 4).every((c) => c.state === 'absent')).toBe(true);
    expect(left.anomalyWeeksCount).toBe(0);
  });

  it('ne présume pas de départ en cas de saisie anticipée', () => {
    const entries = [makeEntry({ tri: '20261020' }), makeEntry({ tri: '20261214' })];
    const row = buildTimesheetAnomalies(entries, BASE).rows[0];

    expect(row.presumedDeparture).toBeNull();
    expect(row.anomalyWeeksCount).toBe(5); // 4 semaines passées + S51 future partielle
  });

  it('considère une fin de mission partie juste après sa dernière saisie', () => {
    const entries = days(
      { ressource: 'Messaoud IKENE (Fin de mission)' },
      [...FULL_WEEKS.slice(0, 7)] // S46 complète, puis lundi et mardi de S47
    );
    const row = buildTimesheetAnomalies(entries, BASE).rows[0];

    expect(row.presumedDeparture).toEqual({ lastWeekLabel: 'S47 2026', reason: 'end-of-mission' });
    expect(row.cells[1]).toMatchObject({ state: 'ok', expectedDays: 2, totalDays: 2 });
    expect(row.cells[2].state).toBe('absent');
    expect(row.cells[3].state).toBe('absent');
  });

  it('évalue chaque identifiant sur sa propre fenêtre lors d un changement d identifiant', () => {
    const entries = [
      ...days({ idRessource: '494', ressource: 'Guillaume PORCHER (SYNC DIGITALS SA)', typeRessource: 'Externe' }, FULL_WEEKS.slice(0, 10)),
      ...days({ idRessource: '1683', ressource: 'Guillaume PORCHER' }, FULL_WEEKS.slice(10, 20)),
    ];
    const res = buildTimesheetAnomalies(entries, { ...BASE, today: localNoon(2027, 1, 13) });

    // Externe : départ présumé après S47 ; Interne : arrivée en S48
    const ext = res.rows.find((r) => r.id === '494')!;
    const int = res.rows.find((r) => r.id === '1683')!;
    expect(ext.anomalyWeeksCount).toBe(0);
    expect(int.anomalyWeeksCount).toBe(0);
    expect(int.cells.slice(0, 2).every((c) => c.state === 'absent')).toBe(true);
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
