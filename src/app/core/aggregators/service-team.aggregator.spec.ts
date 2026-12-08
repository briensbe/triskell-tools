import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../models';
import { buildDashboardAnalytics, buildServiceTeam } from './index';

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
    unite: 'Unité A',
    dpt: 'SI Distribution',
    codeContribution: 'C1',
    libelleContribution: 'Contribution',
    chantier: 'Chantier Alpha',
    codeParentDirect: 'L1',
    libelleParentDirect: 'Lot API',
    typeParentDirect: 'Lot',
    codeActiviteRacine: 'R1',
    activiteRacine: 'Projet Alpha',
    annee: 2026,
    dateDebutConso: '05/01/2026',
    dateFinConso: '05/01/2026',
    periode: '1 / 2026',
    ...overrides,
  };
}

describe('buildServiceTeam', () => {
  it('agrège les ressources et leurs anomalies par unité, indépendamment du département', () => {
    const entries = [
      makeEntry({ dpt: '' }),
      makeEntry({
        tri: '20260106',
        tempsSaisi: 0.5,
        statutFeuilleTemps: 'Booked',
        typeParentDirect: 'Maintenance',
      }),
      makeEntry({
        idRessource: '2',
        ressource: 'Bob DUPONT',
        typeRessource: 'Externe',
        tri: '20260107',
        statutFeuilleTemps: 'Re-Submitted',
        typeParentDirect: 'Evolution',
      }),
      makeEntry({
        tri: '20260108',
        tempsSaisi: 5,
        unite: 'Unité B',
      }),
    ];

    const result = buildServiceTeam(entries, 'Unité A');
    const dashboard = buildDashboardAnalytics(
      entries.filter((entry) => entry.unite === 'Unité A'),
      {
        mois: null,
        site: 'ALL',
        typeRessource: 'ALL',
        statutMode: 'ALL',
        topDimension: 'activiteRacine',
        excludeNonProductive: false,
      }
    );
    const alice = result.rows.find((row) => row.ressource === 'Alice MARTIN');

    expect(result.kpis.teamSize).toBe(2);
    expect(result.kpis.totalDays).toBe(dashboard.kpis.totalAllDays);
    expect(result.kpis.buildSharePct).toBe(dashboard.kpis.buildSharePct);
    expect(result.kpis.externalSharePct).toBe(dashboard.kpis.externalSharePct);
    expect(result.kpis.totalAnomalyAlerts).toBe(dashboard.kpis.totalAnomalyAlerts);
    expect(alice).toMatchObject({
      totalDays: 1.5,
      incompleteDaysCount: 1,
      unconsolidatedDaysCount: 1,
    });
    expect(alice?.daysByMonth[0]).toBe(1.5);
  });

  it('affiche une ressource dans chacune de ses unités avec les jours du seul périmètre', () => {
    const entries = [
      makeEntry({ tempsSaisi: 10 }),
      makeEntry({ unite: 'Unité B', tempsSaisi: 5 }),
    ];

    expect(buildServiceTeam(entries, 'Unité A').rows[0].totalDays).toBe(10);
    expect(buildServiceTeam(entries, 'Unité B').rows[0].totalDays).toBe(5);
  });
});
