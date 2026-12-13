import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MULTI_YEAR_CATEGORIES,
  MultiYearProjectsViewFilters,
  TimesheetEntry,
} from '../models';
import {
  buildMultiYearFocusOverview,
  buildMultiYearProjectDetail,
  buildMultiYearProjectsOverview,
  sortMultiYearFocusItems,
  sortMultiYearProjectRows,
} from './multi-year-projects.aggregator';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: 'R1',
    typeRessource: 'Interne',
    ressource: 'Alice Martin',
    siteRessource: 'Lyon',
    idTache: 'T1',
    tache: 'Développement',
    tri: '20250115',
    mois: 1,
    tempsSaisi: 1,
    statutFeuilleTemps: 'Submitted',
    unite: 'DED',
    dpt: 'SIDI',
    codeContribution: 'C1',
    libelleContribution: 'Contrib 1',
    chantier: 'Chantier A',
    codeParentDirect: 'LOT_1',
    libelleParentDirect: 'Lot 1',
    typeParentDirect: 'Lot',
    codeActiviteRacine: '2024_001',
    activiteRacine: 'Projet Alpha',
    annee: 2025,
    dateDebutConso: '15/01/2025',
    dateFinConso: '15/01/2025',
    periode: 'S03',
    ...overrides,
  };
}

function defaultFilters(
  overrides: Partial<MultiYearProjectsViewFilters> = {}
): MultiYearProjectsViewFilters {
  return {
    categories: DEFAULT_MULTI_YEAR_CATEGORIES,
    site: 'ALL',
    typeRessource: 'ALL',
    statutMode: 'ALL',
    search: '',
    scope: 'multiYear',
    lifecycle: 'ALL',
    ...overrides,
  };
}

describe('multi-year-projects.aggregator', () => {
  it('regroupe par codeActiviteRacine malgré un renommage de libellé et conserve les libellés historiques', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({
        codeActiviteRacine: '2021_102',
        activiteRacine: 'Refonte des sites',
        annee: 2023,
        tempsSaisi: 1449,
      }),
      makeEntry({
        codeActiviteRacine: '2021_102',
        activiteRacine: 'Refonte sites Web',
        annee: 2024,
        tempsSaisi: 379,
      }),
    ];

    const overview = buildMultiYearProjectsOverview(entries, defaultFilters());

    expect(overview.rows).toHaveLength(1);
    const row = overview.rows[0];
    expect(row.code).toBe('2021_102');
    expect(row.label).toBe('Refonte sites Web');
    expect(row.historicalLabels).toEqual([
      { label: 'Refonte des sites', years: [2023] },
    ]);
    expect(row.daysByYear).toEqual({ 2023: 1449, 2024: 379 });
    expect(row.totalDays).toBe(1828);
    expect(row.evolutionYears).toEqual([2023, 2024]);
    expect(row.evolutionPct).toBeCloseTo(-73.8, 1);
  });

  it('retrouve un projet via la recherche sur un ancien libellé (insensible aux accents) ou un chantier', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({
        codeActiviteRacine: '2021_095',
        activiteRacine: 'PERI 2023 - relevé et PAS',
        chantier: 'Chantier Fiscalité',
        annee: 2023,
        tempsSaisi: 93,
      }),
      makeEntry({
        codeActiviteRacine: '2021_095',
        activiteRacine: 'PERI (Intégral)',
        chantier: 'Chantier Fiscalité',
        annee: 2024,
        tempsSaisi: 25,
      }),
      makeEntry({
        codeActiviteRacine: '2024_001',
        activiteRacine: 'Trajectoire mobile',
        chantier: 'Chantier Mobile',
        annee: 2023,
        tempsSaisi: 10,
      }),
      makeEntry({
        codeActiviteRacine: '2024_001',
        activiteRacine: 'Trajectoire mobile',
        chantier: 'Chantier Mobile',
        annee: 2024,
        tempsSaisi: 50,
      }),
    ];

    const byOldLabel = buildMultiYearProjectsOverview(
      entries,
      defaultFilters({ search: 'releve' })
    );
    expect(byOldLabel.rows.map((r) => r.code)).toEqual(['2021_095']);

    const byChantier = buildMultiYearProjectsOverview(
      entries,
      defaultFilters({ search: 'mobile' })
    );
    expect(byChantier.rows.map((r) => r.code)).toEqual(['2024_001']);

    const entriesWithLots: TimesheetEntry[] = [
      makeEntry({
        codeActiviteRacine: 'EVOL_SCE',
        activiteRacine: "Enveloppe d'évolutions Sécurité",
        typeParentDirect: 'Evolution',
        libelleParentDirect: 'Obsolescence SOLR',
        annee: 2024,
        tempsSaisi: 50,
      }),
      makeEntry({
        codeActiviteRacine: 'EVOL_SCE',
        activiteRacine: "Enveloppe d'évolutions Sécurité",
        typeParentDirect: 'Evolution',
        libelleParentDirect: 'Obsolescence SOLR',
        annee: 2025,
        tempsSaisi: 60,
      }),
    ];
    const byLot = buildMultiYearProjectsOverview(
      entriesWithLots,
      defaultFilters({ search: 'solr' })
    );
    expect(byLot.rows.map((r) => r.code)).toEqual(['EVOL_SCE']);
    expect(byLot.rows[0].matchedParentLabels).toEqual(['Obsolescence SOLR']);
  });

  it('filtre par défaut sur Projets (Lot) + Enveloppes (Evolution) pluri-annuels et permet d activer Maintenance', () => {
    const entries: TimesheetEntry[] = [
      // Lot pluri-annuel
      makeEntry({ codeActiviteRacine: 'P1', activiteRacine: 'Projet 1', typeParentDirect: 'Lot', annee: 2024, tempsSaisi: 100 }),
      makeEntry({ codeActiviteRacine: 'P1', activiteRacine: 'Projet 1', typeParentDirect: 'Lot', annee: 2025, tempsSaisi: 200 }),
      // Evolution pluri-annuelle
      makeEntry({ codeActiviteRacine: 'EVOL_1', activiteRacine: 'Enveloppe 1', typeParentDirect: 'Evolution', annee: 2024, tempsSaisi: 50 }),
      makeEntry({ codeActiviteRacine: 'EVOL_1', activiteRacine: 'Enveloppe 1', typeParentDirect: 'Evolution', annee: 2025, tempsSaisi: 150 }),
      // Lot mono-année (exclu par défaut en portée multiYear)
      makeEntry({ codeActiviteRacine: 'P_ONE', activiteRacine: 'Projet ponctuel', typeParentDirect: 'Lot', annee: 2025, tempsSaisi: 80 }),
      // Maintenance pluri-annuelle (exclue par défaut)
      makeEntry({ codeActiviteRacine: 'MAIN_TEC', activiteRacine: 'Maintenance technique', typeParentDirect: 'Maintenance', annee: 2024, tempsSaisi: 500 }),
      makeEntry({ codeActiviteRacine: 'MAIN_TEC', activiteRacine: 'Maintenance technique', typeParentDirect: 'Maintenance', annee: 2025, tempsSaisi: 400 }),
    ];

    const def = buildMultiYearProjectsOverview(entries, defaultFilters());
    expect(def.rows.map((r) => r.code)).toEqual(['P1', 'EVOL_1']);
    expect(def.kpis.totalsByYear).toEqual({ 2024: 150, 2025: 350 });
    expect(def.kpis.totalDays).toBe(500);

    const withMaint = buildMultiYearProjectsOverview(
      entries,
      defaultFilters({ categories: ['lot', 'evolution', 'maintenance'] })
    );
    expect(withMaint.rows.map((r) => r.code)).toEqual(['MAIN_TEC', 'P1', 'EVOL_1']);
    expect(withMaint.kpis.totalDays).toBe(1400);

    const allScope = buildMultiYearProjectsOverview(
      entries,
      defaultFilters({ scope: 'all' })
    );
    expect(allScope.rows.map((r) => r.code)).toEqual(['P1', 'EVOL_1', 'P_ONE']);
  });

  it('bascule automatiquement en portée "all" lorsqu une seule année est chargée', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({ codeActiviteRacine: '2026_007', activiteRacine: 'C Bourse', annee: 2026, mois: 1, tempsSaisi: 100 }),
      makeEntry({ codeActiviteRacine: '2026_007', activiteRacine: 'C Bourse', annee: 2026, mois: 6, tempsSaisi: 200 }),
    ];

    const overview = buildMultiYearProjectsOverview(
      entries,
      defaultFilters({ scope: 'multiYear' })
    );

    expect(overview.isSingleYearDataset).toBe(true);
    expect(overview.effectiveScope).toBe('all');
    expect(overview.rows).toHaveLength(1);
    expect(overview.yearCoverages[0]).toMatchObject({
      year: 2026,
      minMonth: 1,
      maxMonth: 6,
      monthCount: 2,
      isPartial: true,
    });
  });

  it('distingue et filtre le cycle de vie (Actifs dernière année vs Terminés)', () => {
    const entries: TimesheetEntry[] = [
      // Terminé (0 en 2026)
      makeEntry({ codeActiviteRacine: 'OLD', activiteRacine: 'Projet ancien', annee: 2024, tempsSaisi: 40 }),
      makeEntry({ codeActiviteRacine: 'OLD', activiteRacine: 'Projet ancien', annee: 2025, tempsSaisi: 60 }),
      // Actif (présent en 2025 et 2026)
      makeEntry({ codeActiviteRacine: 'ACT', activiteRacine: 'Projet actif', annee: 2025, tempsSaisi: 50 }),
      makeEntry({ codeActiviteRacine: 'ACT', activiteRacine: 'Projet actif', annee: 2026, tempsSaisi: 70 }),
    ];

    const completed = buildMultiYearProjectsOverview(
      entries,
      defaultFilters({ lifecycle: 'COMPLETED' })
    );
    expect(completed.rows.map((r) => r.code)).toEqual(['OLD']);
    expect(completed.rows[0].lifecycleStatus).toBe('completed');

    const active = buildMultiYearProjectsOverview(
      entries,
      defaultFilters({ lifecycle: 'ACTIVE' })
    );
    expect(active.rows.map((r) => r.code)).toEqual(['ACT']);
    expect(active.rows[0].lifecycleStatus).toBe('active');
  });

  it('trie correctement les lignes par année spécifique, total ou évolution', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({ codeActiviteRacine: 'A', activiteRacine: 'Alpha', annee: 2024, tempsSaisi: 300 }),
      makeEntry({ codeActiviteRacine: 'A', activiteRacine: 'Alpha', annee: 2025, tempsSaisi: 100 }),
      makeEntry({ codeActiviteRacine: 'B', activiteRacine: 'Beta', annee: 2024, tempsSaisi: 100 }),
      makeEntry({ codeActiviteRacine: 'B', activiteRacine: 'Beta', annee: 2025, tempsSaisi: 250 }),
    ];

    const overview = buildMultiYearProjectsOverview(entries, defaultFilters());

    expect(
      sortMultiYearProjectRows(overview.rows, 'year:2024', 'desc').map((r) => r.code)
    ).toEqual(['A', 'B']);
    expect(
      sortMultiYearProjectRows(overview.rows, 'year:2025', 'desc').map((r) => r.code)
    ).toEqual(['B', 'A']);
    expect(
      sortMultiYearProjectRows(overview.rows, 'evolution', 'desc').map((r) => r.code)
    ).toEqual(['B', 'A']);
  });

  it('calcule le détail d un projet (parents directs / lots et contributeurs par année)', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({
        codeActiviteRacine: 'P1',
        codeParentDirect: 'L1',
        libelleParentDirect: 'Lot Cadrage',
        idRessource: 'R1',
        ressource: 'Alice Martin',
        typeRessource: 'Interne',
        annee: 2024,
        tempsSaisi: 30,
      }),
      makeEntry({
        codeActiviteRacine: 'P1',
        codeParentDirect: 'L2',
        libelleParentDirect: 'Lot Build',
        idRessource: 'R2',
        ressource: 'Bob Durand',
        typeRessource: 'Externe',
        annee: 2025,
        tempsSaisi: 70,
      }),
      makeEntry({
        codeActiviteRacine: 'P2',
        codeParentDirect: 'L9',
        libelleParentDirect: 'Autre projet',
        annee: 2025,
        tempsSaisi: 999,
      }),
    ];

    const detail = buildMultiYearProjectDetail(
      entries,
      defaultFilters(),
      'P1',
      [2024, 2025]
    );

    expect(detail.totalDays).toBe(100);
    expect(detail.parents.map((p) => p.label)).toEqual([
      'Lot Build',
      'Lot Cadrage',
    ]);
    expect(detail.parents[0].sharePct).toBe(70);
    expect(detail.parents[0].daysByYear).toEqual({ 2024: 0, 2025: 70 });

    expect(detail.contributors.map((c) => c.ressource)).toEqual([
      'Bob Durand',
      'Alice Martin',
    ]);
    expect(detail.contributors[0].typeRessource).toBe('Externe');
    expect(detail.contributors[0].sharePct).toBe(70);
  });

  it('construit la vue Focus sur les axes parents et contributeurs avec filtres locaux et tri', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({
        codeActiviteRacine: 'EVOL_SCE',
        typeParentDirect: 'Evolution',
        codeParentDirect: 'L_SOLR',
        libelleParentDirect: 'Obsolescence SOLR',
        chantier: 'Infra',
        idRessource: 'R1',
        ressource: 'Alice Martin',
        typeRessource: 'Interne',
        annee: 2024,
        tempsSaisi: 100,
      }),
      makeEntry({
        codeActiviteRacine: 'EVOL_SCE',
        typeParentDirect: 'Evolution',
        codeParentDirect: 'L_SOLR',
        libelleParentDirect: 'Obsolescence SOLR',
        chantier: 'Infra',
        idRessource: 'R1',
        ressource: 'Alice Martin',
        typeRessource: 'Interne',
        annee: 2025,
        tempsSaisi: 50,
      }),
      makeEntry({
        codeActiviteRacine: 'EVOL_SCE',
        typeParentDirect: 'Evolution',
        codeParentDirect: 'L_ANG',
        libelleParentDirect: 'Obsolescence Angular',
        chantier: 'Front',
        idRessource: 'R2',
        ressource: 'Bob Durand',
        typeRessource: 'Externe',
        annee: 2025,
        tempsSaisi: 80,
      }),
      makeEntry({
        codeActiviteRacine: 'EVOL_SCE',
        typeParentDirect: 'Evolution',
        codeParentDirect: 'L_PENTEST',
        libelleParentDirect: 'Audit pentest',
        chantier: 'Sécurité',
        idRessource: 'R2',
        ressource: 'Bob Durand',
        typeRessource: 'Externe',
        annee: 2024,
        tempsSaisi: 40,
      }),
    ];

    const focusParents = buildMultiYearFocusOverview(
      entries,
      defaultFilters(),
      'EVOL_SCE',
      [2024, 2025],
      { axis: 'parents', search: 'obsolescence', lifecycle: 'ALL', chantier: 'ALL' }
    );

    expect(focusParents.totalParentsCount).toBe(3);
    expect(focusParents.totalContributorsCount).toBe(2);
    expect(focusParents.availableChantiers).toEqual(['Front', 'Infra', 'Sécurité']);
    expect(focusParents.items.map((i) => i.label)).toEqual([
      'Obsolescence SOLR',
      'Obsolescence Angular',
    ]);
    expect(focusParents.totalsByYear).toEqual({ 2024: 100, 2025: 130 });
    expect(focusParents.totalDays).toBe(230);

    const completedOnly = buildMultiYearFocusOverview(
      entries,
      defaultFilters(),
      'EVOL_SCE',
      [2024, 2025],
      { axis: 'parents', search: '', lifecycle: 'COMPLETED', chantier: 'ALL' }
    );
    expect(completedOnly.items.map((i) => i.label)).toEqual(['Audit pentest']);

    const byChantier = buildMultiYearFocusOverview(
      entries,
      defaultFilters(),
      'EVOL_SCE',
      [2024, 2025],
      { axis: 'parents', search: '', lifecycle: 'ALL', chantier: 'Front' }
    );
    expect(byChantier.items.map((i) => i.label)).toEqual(['Obsolescence Angular']);

    const focusContributors = buildMultiYearFocusOverview(
      entries,
      defaultFilters(),
      'EVOL_SCE',
      [2024, 2025],
      { axis: 'contributors', search: '', lifecycle: 'ALL', chantier: 'ALL' }
    );
    expect(focusContributors.items.map((i) => i.label)).toEqual([
      'Alice Martin',
      'Bob Durand',
    ]);
    expect(
      sortMultiYearFocusItems(focusContributors.items, 'year:2025', 'desc').map(
        (i) => i.label
      )
    ).toEqual(['Bob Durand', 'Alice Martin']);
  });
});
