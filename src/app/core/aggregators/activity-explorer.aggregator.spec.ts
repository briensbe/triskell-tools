import { describe, expect, it } from 'vitest';
import {
  EMPTY_ACTIVITY_LABEL,
  EMPTY_CHANTIER_LABEL,
  EMPTY_GENERIC_LABEL,
  OTHER_COLUMN_KEY,
  buildActivityDrilldown,
  buildDimensionComparison,
  resolveDistinctSecondaryDimension,
} from './activity-explorer.aggregator';
import { ExplorerFilters, TimesheetEntry, roundDays } from '../models';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: 'R1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: 'T1',
    tache: 'Développement API',
    tri: '20260105',
    mois: 1,
    tempsSaisi: 1,
    statutFeuilleTemps: 'Submitted',
    unite: 'SIDI-Distribution',
    dpt: 'DPT1',
    codeContribution: 'C1',
    libelleContribution: 'Architecture',
    chantier: 'Distribution',
    codeParentDirect: 'P1',
    libelleParentDirect: 'Lot 1 - Socle',
    typeParentDirect: 'Lot',
    codeActiviteRacine: 'ACT1',
    activiteRacine: 'Migration Core',
    annee: 2026,
    dateDebutConso: '05/01/2026',
    dateFinConso: '05/01/2026',
    periode: '2026-01',
    ...overrides,
  };
}

const DEFAULT_FILTERS: ExplorerFilters = {
  mois: null,
  site: 'ALL',
  typeRessource: 'ALL',
  statutMode: 'ALL',
  excludeNonProductive: true,
};

describe('activity-explorer.aggregator', () => {
  describe('buildActivityDrilldown', () => {
    const sampleEntries: TimesheetEntry[] = [
      makeEntry({
        idRessource: 'R1',
        ressource: 'Alice MARTIN',
        typeRessource: 'Interne',
        siteRessource: 'Annecy',
        mois: 1,
        tempsSaisi: 3.5,
        chantier: 'Distribution',
        activiteRacine: 'Migration Core',
        codeActiviteRacine: 'ACT-MC',
        libelleParentDirect: 'Lot 1 - Socle',
        typeParentDirect: 'Lot',
        libelleContribution: 'Architecture',
        tache: 'Conception API',
      }),
      makeEntry({
        idRessource: 'R2',
        ressource: 'Bob DUPONT',
        typeRessource: 'Externe',
        siteRessource: 'Paris',
        mois: 2,
        tempsSaisi: 2.25,
        chantier: 'Distribution',
        activiteRacine: 'Migration Core',
        codeActiviteRacine: 'ACT-MC',
        libelleParentDirect: 'Lot 1 - Socle',
        typeParentDirect: 'Evolution',
        libelleContribution: 'Développement',
        tache: 'Endpoints REST',
      }),
      makeEntry({
        idRessource: 'R2',
        ressource: 'Bob DUPONT',
        typeRessource: 'Externe',
        siteRessource: 'Paris',
        mois: 3,
        tempsSaisi: 1.75,
        chantier: 'Distribution',
        activiteRacine: 'Migration Core',
        codeActiviteRacine: 'ACT-MC',
        libelleParentDirect: 'TMA Core',
        typeParentDirect: 'Maintenance',
        libelleContribution: 'Correctifs',
        tache: 'Bugfix #42',
      }),
      makeEntry({
        idRessource: 'R3',
        ressource: 'Claire BERNARD',
        typeRessource: 'Interne',
        siteRessource: 'Annecy',
        mois: 1,
        tempsSaisi: 4,
        chantier: 'Transverse',
        activiteRacine: 'Portail Client',
        codeActiviteRacine: 'ACT-PC',
        libelleParentDirect: 'Run Portail',
        typeParentDirect: 'Activité Récurrente',
        libelleContribution: 'Exploitation',
        tache: 'Support N2',
      }),
      makeEntry({
        idRessource: 'R1',
        ressource: 'Alice MARTIN',
        typeRessource: 'Interne',
        siteRessource: 'Annecy',
        mois: 1,
        tempsSaisi: 2,
        chantier: '',
        activiteRacine: 'Congés',
        codeActiviteRacine: 'ABS',
        libelleParentDirect: 'CP',
        typeParentDirect: 'Activité Non Productive',
        libelleContribution: 'Absences',
        tache: 'Congés payés',
      }),
    ];

    it('calcule la racine Activité racine avec exclusion Non productif et conservation stricte des totaux', () => {
      const res = buildActivityDrilldown(
        sampleEntries,
        DEFAULT_FILTERS,
        [],
        'activiteRacine'
      );

      expect(res.nodeNotFound).toBe(false);
      expect(res.currentLevel).toBeNull();
      expect(res.childLevel).toBe('activiteRacine');
      expect(res.kpis.totalDays).toBe(11.5);
      expect(res.kpis.scopeTotalDays).toBe(11.5);
      expect(res.kpis.shareOfScopePct).toBe(100);
      expect(res.kpis.distinctResourcesCount).toBe(3);
      expect(res.kpis.buildDays).toBe(5.75);
      expect(res.kpis.buildSharePct).toBe(50);
      expect(res.kpis.externalDays).toBe(4);
      expect(res.children).toHaveLength(2);
      expect(res.children[0].value).toBe('Migration Core');
      expect(res.children[0].totalDays).toBe(7.5);
      expect(res.children[0].canDrillFurther).toBe(true);

      const sumChildren = res.children.reduce(
        (acc, c) => roundDays(acc + c.totalDays),
        0
      );
      expect(sumChildren).toBe(res.kpis.totalDays);
    });

    it('descend tous les niveaux depuis Activité racine jusqu à Ressource (niveau feuille)', () => {
      const lvl1 = buildActivityDrilldown(
        sampleEntries,
        DEFAULT_FILTERS,
        ['Migration Core'],
        'activiteRacine'
      );
      expect(lvl1.currentLevel).toBe('activiteRacine');
      expect(lvl1.childLevel).toBe('parentDirect');
      expect(lvl1.kpis.totalDays).toBe(7.5);
      expect(lvl1.kpis.parentDays).toBe(11.5);
      expect(lvl1.kpis.shareOfParentPct).toBe(65.2);
      expect(lvl1.children.map((c) => c.value)).toEqual([
        'Lot 1 - Socle',
        'TMA Core',
      ]);

      const lvl4 = buildActivityDrilldown(
        sampleEntries,
        DEFAULT_FILTERS,
        ['Migration Core', 'Lot 1 - Socle', 'Architecture', 'Conception API'],
        'activiteRacine'
      );
      expect(lvl4.currentLevel).toBe('tache');
      expect(lvl4.childLevel).toBe('ressource');
      expect(lvl4.children).toHaveLength(1);
      expect(lvl4.children[0].value).toBe('Alice MARTIN');
      expect(lvl4.children[0].canDrillFurther).toBe(false);
      expect(lvl4.children[0].totalDays).toBe(3.5);
    });

    it('gère l entrée hiérarchique par Chantier puis Activité racine', () => {
      const root = buildActivityDrilldown(
        sampleEntries,
        DEFAULT_FILTERS,
        [],
        'chantier'
      );
      expect(root.childLevel).toBe('chantier');
      expect(root.children.map((c) => c.value)).toEqual([
        'Distribution',
        'Transverse',
      ]);

      const sub = buildActivityDrilldown(
        sampleEntries,
        DEFAULT_FILTERS,
        ['Distribution'],
        'chantier'
      );
      expect(sub.currentLevel).toBe('chantier');
      expect(sub.childLevel).toBe('activiteRacine');
      expect(sub.children[0].value).toBe('Migration Core');
      expect(sub.children[0].totalDays).toBe(7.5);
    });

    it('signale nodeNotFound si le chemin demandé est absent du périmètre actif', () => {
      const res = buildActivityDrilldown(
        sampleEntries,
        DEFAULT_FILTERS,
        ['ActiviteInexistante'],
        'activiteRacine'
      );
      expect(res.nodeNotFound).toBe(true);
      expect(res.kpis.totalDays).toBe(0);
      expect(res.children).toHaveLength(0);
    });

    it('normalise les libellés vides de façon cohérente', () => {
      const emptyEntries = [
        makeEntry({
          chantier: '',
          activiteRacine: '',
          libelleParentDirect: '',
          libelleContribution: '',
          tache: '',
          ressource: '',
          tempsSaisi: 1.5,
        }),
      ];

      const byAct = buildActivityDrilldown(
        emptyEntries,
        DEFAULT_FILTERS,
        [],
        'activiteRacine'
      );
      expect(byAct.children[0].value).toBe(EMPTY_ACTIVITY_LABEL);

      const byChantier = buildActivityDrilldown(
        emptyEntries,
        DEFAULT_FILTERS,
        [],
        'chantier'
      );
      expect(byChantier.children[0].value).toBe(EMPTY_CHANTIER_LABEL);

      const byParent = buildActivityDrilldown(
        emptyEntries,
        DEFAULT_FILTERS,
        [EMPTY_ACTIVITY_LABEL],
        'activiteRacine'
      );
      expect(byParent.children[0].value).toBe(EMPTY_GENERIC_LABEL);
    });

    it('filtre par statut consolidé et met à jour les séries mensuelles', () => {
      const withBooked = [
        ...sampleEntries,
        makeEntry({
          activiteRacine: 'Migration Core',
          mois: 1,
          tempsSaisi: 5,
          statutFeuilleTemps: 'Booked',
        }),
      ];

      const res = buildActivityDrilldown(
        withBooked,
        { ...DEFAULT_FILTERS, statutMode: 'CONSOLIDATED' },
        ['Migration Core'],
        'activiteRacine'
      );
      expect(res.kpis.totalDays).toBe(7.5);
      expect(res.monthlyByCategory.lot[0]).toBe(3.5);
      expect(res.monthlyInternalExternal.interne[0]).toBe(3.5);
      expect(res.monthlyInternalExternal.externe[1]).toBe(2.25);
    });
  });

  describe('buildDimensionComparison', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({
        activiteRacine: 'Act A',
        chantier: 'Ch 1',
        siteRessource: 'Annecy',
        typeRessource: 'Interne',
        typeParentDirect: 'Lot',
        mois: 3,
        tempsSaisi: 6,
      }),
      makeEntry({
        activiteRacine: 'Act A',
        chantier: 'Ch 1',
        siteRessource: 'Paris',
        typeRessource: 'Externe',
        typeParentDirect: 'Maintenance',
        mois: 1,
        tempsSaisi: 4,
      }),
      makeEntry({
        activiteRacine: 'Act B',
        chantier: 'Ch 2',
        siteRessource: 'Paris',
        typeRessource: 'Externe',
        typeParentDirect: 'Evolution',
        mois: 2,
        tempsSaisi: 5,
      }),
      makeEntry({
        activiteRacine: 'Act C',
        chantier: 'Ch 2',
        siteRessource: 'Lyon',
        typeRessource: 'Interne',
        typeParentDirect: 'Activité Récurrente',
        mois: 12,
        tempsSaisi: 2,
      }),
    ];

    it('empêche la sélection de deux axes identiques', () => {
      expect(resolveDistinctSecondaryDimension('site', 'site')).toBe(
        'typeActivite'
      );
      expect(resolveDistinctSecondaryDimension('chantier', 'chantier')).toBe(
        'typeActivite'
      );
      expect(resolveDistinctSecondaryDimension('activiteRacine', 'site')).toBe(
        'site'
      );
    });

    it('croise Activité racine × Interne/Externe avec pourcentages ligne exacts', () => {
      const res = buildDimensionComparison(entries, DEFAULT_FILTERS, {
        primaryDimension: 'activiteRacine',
        secondaryDimension: 'typeRessource',
        scopeLimit: 'top10',
        selectedPrimaryValues: [],
      });

      expect(res.columns.map((c) => c.key)).toEqual(['Interne', 'Externe']);
      expect(res.grandTotalDays).toBe(17);
      expect(res.maxCellDays).toBe(6);

      const rowA = res.rows.find((r) => r.value === 'Act A')!;
      expect(rowA.totalDays).toBe(10);
      expect(rowA.cellsDays['Interne']).toBe(6);
      expect(rowA.cellsDays['Externe']).toBe(4);
      expect(rowA.cellsPct['Interne']).toBe(60);
      expect(rowA.cellsPct['Externe']).toBe(40);
      expect(rowA.canDecompose).toBe(true);

      const colTotalSum = res.columns.reduce(
        (acc, c) => roundDays(acc + c.totalDays),
        0
      );
      expect(colTotalSum).toBe(res.grandTotalDays);
    });

    it('ordonne chronologiquement les colonnes en mode × Mois', () => {
      const res = buildDimensionComparison(entries, DEFAULT_FILTERS, {
        primaryDimension: 'activiteRacine',
        secondaryDimension: 'mois',
        scopeLimit: 'all',
        selectedPrimaryValues: [],
      });

      expect(res.columns.map((c) => c.key)).toEqual(['1', '2', '3', '12']);
    });

    it('applique la sous-sélection manuelle et recalcul les totaux uniquement sur la sélection', () => {
      const res = buildDimensionComparison(entries, DEFAULT_FILTERS, {
        primaryDimension: 'activiteRacine',
        secondaryDimension: 'site',
        scopeLimit: 'top10',
        selectedPrimaryValues: ['Act B', 'Act C'],
      });

      expect(res.rows.map((r) => r.value)).toEqual(['Act B', 'Act C']);
      expect(res.grandTotalDays).toBe(7);
      expect(res.availablePrimaryValues).toHaveLength(3);
    });

    it('regroupe les colonnes excédentaires dans Autres au-delà de maxColumns', () => {
      const manySites: TimesheetEntry[] = Array.from({ length: 12 }, (_, i) =>
        makeEntry({
          activiteRacine: 'Act Mega',
          siteRessource: `Site-${String(i + 1).padStart(2, '0')}`,
          tempsSaisi: 12 - i,
        })
      );

      const res = buildDimensionComparison(manySites, DEFAULT_FILTERS, {
        primaryDimension: 'activiteRacine',
        secondaryDimension: 'site',
        scopeLimit: 'all',
        selectedPrimaryValues: [],
        maxColumns: 10,
      });

      expect(res.columns).toHaveLength(10);
      const otherCol = res.columns[9];
      expect(otherCol.key).toBe(OTHER_COLUMN_KEY);
      expect(otherCol.isOther).toBe(true);
      // 3 derniers sites : 3 + 2 + 1 = 6 jours
      expect(otherCol.totalDays).toBe(6);
      expect(res.rows[0].cellsDays[OTHER_COLUMN_KEY]).toBe(6);

      const sumCells = res.columns.reduce(
        (acc, c) => roundDays(acc + (res.rows[0].cellsDays[c.key] ?? 0)),
        0
      );
      expect(sumCells).toBe(res.rows[0].totalDays);
    });
  });
});
