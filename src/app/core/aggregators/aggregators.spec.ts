import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../models';
import {
  DEFAULT_ETP_DIVISOR,
  buildCdgSuiviEsn,
  buildFeuilleTemps,
  buildSyntheseRessource,
  buildSyntheseSite,
} from './index';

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
    unite: 'SIDI-Développements Distribution',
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

describe('Agrégateurs V1', () => {
  const sampleEntries: TimesheetEntry[] = [
    makeEntry({
      ressource: 'Alice MARTIN',
      typeRessource: 'Interne',
      siteRessource: 'Annecy',
      mois: 1,
      tri: '20260105',
      dateDebutConso: '05/01/2026',
      tempsSaisi: 0.5,
      statutFeuilleTemps: 'Submitted',
    }),
    makeEntry({
      ressource: 'Alice MARTIN',
      typeRessource: 'Interne',
      siteRessource: 'Annecy',
      mois: 1,
      tri: '20260106',
      dateDebutConso: '06/01/2026',
      tempsSaisi: 0.25,
      statutFeuilleTemps: 'Booked',
    }),
    makeEntry({
      ressource: 'Bob DUPONT',
      typeRessource: 'Externe',
      siteRessource: 'Mer',
      mois: 1,
      tri: '20260105',
      dateDebutConso: '05/01/2026',
      tempsSaisi: 20.6,
      statutFeuilleTemps: 'Re-Submitted',
      typeParentDirect: 'Evolution',
      codeParentDirect: 'Ev1',
      libelleParentDirect: 'Évol B',
      codeActiviteRacine: 'EVOL_CBL',
      activiteRacine: 'Enveloppe COBEL',
    }),
    makeEntry({
      ressource: 'Bob DUPONT',
      typeRessource: 'Externe',
      siteRessource: 'Mer',
      mois: 1,
      tri: '20260101',
      dateDebutConso: '01/01/2026',
      tempsSaisi: 1,
      tache: 'Jours fériés',
      typeParentDirect: 'Activité Non Productive',
      activiteRacine: 'Activité Non Productive',
    }),
    makeEntry({
      ressource: 'Bob DUPONT',
      typeRessource: 'Externe',
      siteRessource: 'Mer',
      mois: 2,
      tri: '20260203',
      dateDebutConso: '03/02/2026',
      tempsSaisi: 10.3,
      statutFeuilleTemps: 'Submitted',
    }),
  ];

  describe('buildFeuilleTemps', () => {
    it('construit un arbre à 6 niveaux et calcule les totaux par date', () => {
      const res = buildFeuilleTemps(sampleEntries, {
        statut: 'ALL',
        mois: null,
        search: '',
      });

      expect(res.roots).toHaveLength(1);
      expect(res.roots[0].level).toBe('unite');
      expect(res.roots[0].total).toBe(32.65);
      expect(res.grandTotal).toBe(32.65);
      expect(res.dateColumns.map((c) => c.tri)).toEqual([
        '20260101',
        '20260105',
        '20260106',
        '20260203',
      ]);
      // Vérifie la profondeur de 0 (unite) à 5 (ressource), avec tache avant ressource
      const expectedLevels = [
        'unite',
        'activiteRacine',
        'parentDirect',
        'contribution',
        'tache',
        'ressource',
      ];
      let current = res.roots[0];
      for (let d = 0; d < 5; d++) {
        expect(current.depth).toBe(d);
        expect(current.level).toBe(expectedLevels[d]);
        expect(current.children.length).toBeGreaterThan(0);
        current = current.children[0];
      }
      expect(current.depth).toBe(5);
      expect(current.level).toBe('ressource');
    });

    it('filtre par statut consolidé et par mois', () => {
      const res = buildFeuilleTemps(sampleEntries, {
        statut: 'CONSOLIDATED',
        mois: 1,
        search: '',
      });
      // Exclut Booked (0.25) et mois 2 (10.3) -> 0.5 + 20.6 + 1 = 22.1
      expect(res.grandTotal).toBe(22.1);
      expect(res.dateColumns.every((c) => c.mois === 1)).toBe(true);
    });
  });

  describe('buildCdgSuiviEsn', () => {
    it('filtre les Externes hors Jours fériés et calcule les ETP (base 206)', () => {
      const res = buildCdgSuiviEsn(sampleEntries, {
        typeRessource: 'Externe',
        ressource: 'ALL',
        activiteRacine: 'ALL',
        excludeNonProductive: true,
        etpDivisor: DEFAULT_ETP_DIVISOR,
      });

      expect(res.rows).toHaveLength(1);
      expect(res.rows[0].months[1]).toBe(20.6);
      expect(res.rows[0].months[2]).toBe(10.3);
      expect(res.rows[0].total).toBe(30.9);
      expect(res.rows[0].etpMonths[1]).toBe(0.1);
      expect(res.rows[0].etpMonths[2]).toBe(0.05);
      expect(res.etpGrandTotal).toBe(0.15);
    });
  });

  describe('buildSyntheseRessource', () => {
    it('regroupe par ressource, mois et statut avec sous-totaux mensuels', () => {
      const res = buildSyntheseRessource(sampleEntries, {
        search: '',
        typeRessource: 'ALL',
        site: 'ALL',
      });

      expect(res.rows).toHaveLength(2);
      const alice = res.rows.find((r) => r.ressource === 'Alice MARTIN')!;
      expect(alice.byMonthStatus[1]['Submitted']).toBe(0.5);
      expect(alice.byMonthStatus[1]['Booked']).toBe(0.25);
      expect(alice.monthTotals[1]).toBe(0.75);
      expect(alice.grandTotal).toBe(0.75);

      expect(res.grandTotal).toBe(32.65);
    });

    it('filtre par site et recherche textuelle', () => {
      const res = buildSyntheseRessource(sampleEntries, {
        search: 'bob',
        typeRessource: 'Externe',
        site: 'Mer',
      });
      expect(res.rows).toHaveLength(1);
      expect(res.rows[0].ressource).toBe('Bob DUPONT');
      expect(res.grandTotal).toBe(31.9);
    });
  });

  describe('buildSyntheseSite', () => {
    it('regroupe par activité racine / parent direct / type et filtre par type', () => {
      const all = buildSyntheseSite(sampleEntries, {
        search: '',
        parentTypes: [],
      });
      expect(all.rows).toHaveLength(3);
      expect(all.grandTotal).toBe(32.65);

      const onlyEvol = buildSyntheseSite(sampleEntries, {
        search: '',
        parentTypes: ['Evolution'],
      });
      expect(onlyEvol.rows).toHaveLength(1);
      expect(onlyEvol.rows[0].typeParentDirect).toBe('Evolution');
      expect(onlyEvol.grandTotal).toBe(20.6);
    });
  });
});
