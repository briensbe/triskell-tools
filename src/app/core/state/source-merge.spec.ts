import { describe, expect, it } from 'vitest';
import {
  ImportedSource,
  TimesheetEntry,
  buildDatasetMetadata,
} from '../models';
import { mergeSources } from './source-merge';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: '1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: '100',
    tache: 'Tâche A',
    tri: '20260112',
    mois: 1,
    tempsSaisi: 1,
    statutFeuilleTemps: 'Submitted',
    unite: 'Unité 1',
    dpt: 'Dpt A',
    codeContribution: 'C1',
    libelleContribution: 'Contrib 1',
    chantier: '',
    codeParentDirect: 'P1',
    libelleParentDirect: 'Parent 1',
    typeParentDirect: 'Lot',
    codeActiviteRacine: 'R1',
    activiteRacine: 'Racine 1',
    annee: 2026,
    dateDebutConso: '12/01/2026',
    dateFinConso: '12/01/2026',
    periode: '1 / 2026',
    ...overrides,
  };
}

function makeSource(
  id: string,
  exportDate: string,
  entries: TimesheetEntry[],
  importedAt = exportDate
): ImportedSource {
  return {
    id,
    fileName: `${id}.xlsm`,
    sheetName: '$$trk_Temps Passés V2023',
    exportDate,
    dateOrigin: 'excel',
    importedAt,
    metadata: buildDatasetMetadata(`${id}.xlsm`, '$$trk_Temps Passés V2023', entries, {
      exportDate,
      dateOrigin: 'excel',
      loadedAt: importedAt,
    }),
    entries,
  };
}

describe('mergeSources', () => {
  it('cumule deux années distinctes sans perte ni duplication', () => {
    const s2025 = makeSource('export-2025', '2025-12-31T10:00:00Z', [
      makeEntry({ annee: 2025, mois: 1, tri: '20250110', tache: 'T2025' }),
    ]);
    const s2026 = makeSource('export-2026', '2026-04-01T10:00:00Z', [
      makeEntry({ annee: 2026, mois: 1, tri: '20260110', tache: 'T2026' }),
    ]);

    const res = mergeSources([s2025, s2026]);

    expect(res.entries).toHaveLength(2);
    expect(res.entries.map((e) => e.tache).sort()).toEqual(['T2025', 'T2026']);
    expect(res.sourceStats['export-2025']).toEqual({
      sourceId: 'export-2025',
      totalRows: 1,
      activeRows: 1,
      overriddenRows: 0,
      fullyOverridden: false,
    });
    expect(res.sourceStats['export-2026']).toEqual({
      sourceId: 'export-2026',
      totalRows: 1,
      activeRows: 1,
      overriddenRows: 0,
      fullyOverridden: false,
    });
  });

  it('remplace intégralement la tranche (dpt, unite, annee, mois) sans laisser de ligne fantôme', () => {
    const mars = makeSource('mars', '2026-03-05T10:00:00Z', [
      makeEntry({ idTache: '101', tache: 'Tâche supprimée', statutFeuilleTemps: 'Booked' }),
    ]);
    const avril = makeSource('avril', '2026-04-05T10:00:00Z', [
      makeEntry({ idTache: '202', tache: 'Nouvelle tâche', statutFeuilleTemps: 'Submitted' }),
    ]);

    const res = mergeSources([mars, avril]);

    expect(res.entries).toHaveLength(1);
    expect(res.entries[0].tache).toBe('Nouvelle tâche');
    expect(res.entries[0].statutFeuilleTemps).toBe('Submitted');
    expect(res.sourceStats['mars']).toEqual({
      sourceId: 'mars',
      totalRows: 1,
      activeRows: 0,
      overriddenRows: 1,
      fullyOverridden: true,
    });
    expect(res.sourceStats['avril'].activeRows).toBe(1);
  });

  it('conserve la priorité de l export le plus récent même si un export plus ancien est importé ensuite', () => {
    const avril = makeSource(
      'avril',
      '2026-04-05T10:00:00Z',
      [
        makeEntry({ mois: 1, tache: 'Jan-Avril' }),
        makeEntry({ mois: 4, tache: 'Avr-Avril' }),
      ],
      '2026-04-05T12:00:00Z'
    );
    const mars = makeSource(
      'mars',
      '2026-03-05T10:00:00Z',
      [
        makeEntry({ mois: 1, tache: 'Jan-Mars' }),
        makeEntry({ mois: 2, tache: 'Fev-Mars' }),
      ],
      '2026-04-10T12:00:00Z' // importé APRÈS avril mais exportDate plus ancienne
    );

    const res = mergeSources([avril, mars]);

    const byMonth = new Map(res.entries.map((e) => [e.mois, e.tache]));
    expect(byMonth.get(1)).toBe('Jan-Avril'); // avril reste prioritaire sur mois 1
    expect(byMonth.get(2)).toBe('Fev-Mars'); // mois 2 non couvert par avril est complété
    expect(byMonth.get(4)).toBe('Avr-Avril');
    expect(res.sourceStats['mars']).toEqual({
      sourceId: 'mars',
      totalRows: 2,
      activeRows: 1,
      overriddenRows: 1,
      fullyOverridden: false,
    });
  });

  it('cumule deux unités différentes sur la même année et le même mois', () => {
    const u1 = makeSource('u1', '2026-03-01T10:00:00Z', [
      makeEntry({ unite: 'Unité 1', tache: 'T-U1' }),
    ]);
    const u2 = makeSource('u2', '2026-04-01T10:00:00Z', [
      makeEntry({ unite: 'Unité 2', tache: 'T-U2' }),
    ]);

    const res = mergeSources([u1, u2]);

    expect(res.entries).toHaveLength(2);
    expect(res.entries.map((e) => e.tache).sort()).toEqual(['T-U1', 'T-U2']);
  });

  it('départage deux sources de même exportDate par importedAt (dernier importé gagnant)', () => {
    const sameExport = '2026-04-01T10:00:00Z';
    const first = makeSource(
      'first',
      sameExport,
      [makeEntry({ tache: 'First' })],
      '2026-04-01T11:00:00Z'
    );
    const second = makeSource(
      'second',
      sameExport,
      [makeEntry({ tache: 'Second' })],
      '2026-04-01T12:00:00Z'
    );

    const res = mergeSources([second, first]);

    expect(res.entries).toHaveLength(1);
    expect(res.entries[0].tache).toBe('Second');
  });
});
