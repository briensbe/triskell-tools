import { TestBed } from '@angular/core/testing';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRIMARY_SHEET_NAME, REQUIRED_COLUMNS } from '../parsers/triskell-xlsm.parser';
import { TimesheetCacheService } from '../storage/timesheet-cache.service';
import { TimesheetStore } from './timesheet.store';

function colName(index: number): string {
  let n = index + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function createWorkbookFile(options: {
  fileName: string;
  annee: number;
  mois: number;
  tache: string;
  coreModifiedIso: string;
  unite?: string;
}): File {
  const row: (string | number)[] = [
    1,
    'Interne',
    'Alice MARTIN',
    'Annecy',
    100,
    options.tache,
    `${options.annee}${String(options.mois).padStart(2, '0')}10`,
    options.mois,
    1,
    'Submitted',
    options.unite ?? 'Unité 1',
    'Dpt A',
    'C1',
    'Contrib 1',
    '',
    'P1',
    'Parent 1',
    'Lot',
    'R1',
    'Racine 1',
    options.annee,
    `10/${String(options.mois).padStart(2, '0')}/${options.annee}`,
    `10/${String(options.mois).padStart(2, '0')}/${options.annee}`,
    `${options.mois} / ${options.annee}`,
  ];

  const renderRow = (rowNum: number, values: readonly (string | number)[]) => {
    const cells = values
      .map((val, idx) => {
        const ref = `${colName(idx)}${rowNum}`;
        if (typeof val === 'number') return `<c r="${ref}"><v>${val}</v></c>`;
        return `<c r="${ref}" t="inlineStr"><is><t>${val}</t></is></c>`;
      })
      .join('');
    return `<row r="${rowNum}">${cells}</row>`;
  };

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${PRIMARY_SHEET_NAME}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;
  const headers = [
    ...REQUIRED_COLUMNS.slice(0, 3),
    'Site de la ressource',
    ...REQUIRED_COLUMNS.slice(3),
  ];
  const sheetXml = `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${renderRow(1, headers)}${renderRow(2, row)}</sheetData>
</worksheet>`;
  const coreXml = `<?xml version="1.0" encoding="UTF-8"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dcterms="http://purl.org/dc/terms/">
  <dcterms:modified>${options.coreModifiedIso}</dcterms:modified>
</cp:coreProperties>`;

  const bytes = zipSync({
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(relsXml),
    'xl/worksheets/sheet1.xml': strToU8(sheetXml),
    'docProps/core.xml': strToU8(coreXml),
  });

  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  );
  const file = new File([arrayBuffer], options.fileName, {
    lastModified: Date.parse(options.coreModifiedIso),
  });
  Object.defineProperty(file, 'arrayBuffer', {
    value: () => Promise.resolve(arrayBuffer),
  });
  return file;
}

describe('TimesheetStore (multi-sources & multi-années)', () => {
  let store: TimesheetStore;
  const cacheStub = {
    loadSources: vi.fn().mockResolvedValue([]),
    saveSource: vi.fn().mockResolvedValue(true),
    deleteSource: vi.fn().mockResolvedValue(undefined),
    clearSources: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        TimesheetStore,
        { provide: TimesheetCacheService, useValue: cacheStub },
      ],
    });
    store = TestBed.inject(TimesheetStore);
  });

  it('cumule plusieurs années, sélectionne la plus récente par défaut et isole entries()', async () => {
    const f2025 = createWorkbookFile({
      fileName: 'export-2025.xlsm',
      annee: 2025,
      mois: 11,
      tache: 'T2025',
      coreModifiedIso: '2025-12-31T10:00:00Z',
    });
    const f2026 = createWorkbookFile({
      fileName: 'export-2026.xlsm',
      annee: 2026,
      mois: 3,
      tache: 'T2026',
      coreModifiedIso: '2026-04-01T10:00:00Z',
    });

    const added = await store.addFiles([f2025, f2026]);

    expect(added).toBe(2);
    expect(store.sources()).toHaveLength(2);
    expect(store.availableYears()).toEqual([2025, 2026]);
    expect(store.activeYear()).toBe(2026);
    expect(store.allEntries()).toHaveLength(2);
    expect(store.entries()).toHaveLength(1);
    expect(store.entries()[0].tache).toBe('T2026');

    store.setActiveYear(2025);
    expect(store.activeYear()).toBe(2025);
    expect(store.entries()).toHaveLength(1);
    expect(store.entries()[0].tache).toBe('T2025');
  });

  it('bascule automatiquement activeYear si la seule source de l année active est supprimée', async () => {
    const f2025 = createWorkbookFile({
      fileName: 'export-2025.xlsm',
      annee: 2025,
      mois: 6,
      tache: 'T2025',
      coreModifiedIso: '2025-12-31T10:00:00Z',
    });
    const f2026 = createWorkbookFile({
      fileName: 'export-2026.xlsm',
      annee: 2026,
      mois: 2,
      tache: 'T2026',
      coreModifiedIso: '2026-03-01T10:00:00Z',
    });

    await store.addFiles([f2025, f2026]);
    expect(store.activeYear()).toBe(2026);

    const src2026 = store.sources().find((s) => s.fileName === 'export-2026.xlsm')!;
    await store.removeSource(src2026.id);

    expect(store.availableYears()).toEqual([2025]);
    expect(store.activeYear()).toBe(2025);
    expect(store.entries()[0].tache).toBe('T2025');
  });

  it('ne crée pas de doublon dans sources lors du ré-import d un fichier identique', async () => {
    const f1 = createWorkbookFile({
      fileName: 'export-2026.xlsm',
      annee: 2026,
      mois: 2,
      tache: 'T2026',
      coreModifiedIso: '2026-03-01T10:00:00Z',
    });
    const f2 = createWorkbookFile({
      fileName: 'export-2026.xlsm',
      annee: 2026,
      mois: 2,
      tache: 'T2026',
      coreModifiedIso: '2026-03-01T10:00:00Z',
    });

    await store.addFiles([f1]);
    await store.addFiles([f2]);

    expect(store.sources()).toHaveLength(1);
  });
});

describe('TimesheetStore (périmètre unité)', () => {
  const cacheStub = {
    loadSources: vi.fn().mockResolvedValue([]),
    saveSource: vi.fn().mockResolvedValue(true),
    deleteSource: vi.fn().mockResolvedValue(undefined),
    clearSources: vi.fn().mockResolvedValue(undefined),
  };

  function createStore(): TimesheetStore {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        TimesheetStore,
        { provide: TimesheetCacheService, useValue: cacheStub },
      ],
    });
    return TestBed.inject(TimesheetStore);
  }

  async function loadTwoUnits(store: TimesheetStore): Promise<void> {
    await store.addFiles([
      createWorkbookFile({
        fileName: 'a.xlsm',
        annee: 2026,
        mois: 1,
        tache: 'TA',
        coreModifiedIso: '2026-02-01T10:00:00Z',
        unite: 'Unité B',
      }),
      createWorkbookFile({
        fileName: 'b.xlsm',
        annee: 2026,
        mois: 2,
        tache: 'TB',
        coreModifiedIso: '2026-03-01T10:00:00Z',
        unite: 'Unité A',
      }),
    ]);
  }

  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('liste les unités triées et filtre les entrées sur l unité active', async () => {
    const store = createStore();
    await loadTwoUnits(store);

    expect(store.availableUnits()).toEqual(['Unité A', 'Unité B']);
    expect(store.activeUnit()).toBe('');
    expect(store.scopedEntries()).toHaveLength(2);
    expect(store.scopedEntries()).toEqual(store.entries());

    store.setActiveUnit('Unité B');
    expect(store.scopedEntries().map((e) => e.tache)).toEqual(['TA']);
    expect(localStorage.getItem('triskell-tools:active-unit')).toBe('Unité B');
  });

  it('retombe sur toutes les unités si l unité est inconnue', async () => {
    const store = createStore();
    await loadTwoUnits(store);

    store.setActiveUnit('Inconnue');
    expect(store.activeUnit()).toBe('');
    expect(store.scopedEntries()).toHaveLength(2);
  });

  it('retombe sur toutes les unités si l unité mémorisée est absente de l année active', async () => {
    const store = createStore();
    await loadTwoUnits(store);
    await store.addFiles([
      createWorkbookFile({
        fileName: '2025.xlsm',
        annee: 2025,
        mois: 1,
        tache: 'T2025',
        coreModifiedIso: '2025-02-01T10:00:00Z',
        unite: 'Unité C',
      }),
    ]);

    store.setActiveUnit('Unité A');
    store.setActiveYear(2025);

    expect(store.activeUnit()).toBe('');
    expect(store.scopedEntries().map((entry) => entry.tache)).toEqual(['T2025']);
  });

  it('restaure l unité mémorisée, le paramètre d URL étant prioritaire', async () => {
    localStorage.setItem('triskell-tools:active-unit', 'Unité A');
    let store = createStore();
    await loadTwoUnits(store);
    expect(store.activeUnit()).toBe('Unité A');

    window.history.replaceState(null, '', '/?unite=Unit%C3%A9%20B');
    store = createStore();
    await loadTwoUnits(store);
    expect(store.activeUnit()).toBe('Unité B');
  });

  it('unitEntriesAllYears couvre toutes les années pour l unité active', async () => {
    const store = createStore();
    await loadTwoUnits(store);
    await store.addFiles([
      createWorkbookFile({
        fileName: '2025.xlsm',
        annee: 2025,
        mois: 12,
        tache: 'T2025',
        coreModifiedIso: '2026-01-01T10:00:00Z',
        unite: 'Unité A',
      }),
    ]);

    expect(store.unitEntriesAllYears()).toHaveLength(3);

    store.setActiveUnit('Unité A');
    expect(store.activeYear()).toBe(2026);
    expect(store.scopedEntries().map((e) => e.tache)).toEqual(['TB']);
    expect(store.unitEntriesAllYears().map((e) => e.tache).sort()).toEqual([
      'T2025',
      'TB',
    ]);
  });

  it('fonctionne sans localStorage', async () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    try {
      const store = createStore();
      await loadTwoUnits(store);
      store.setActiveUnit('Unité A');
      expect(store.scopedEntries().map((e) => e.tache)).toEqual(['TB']);
    } finally {
      getItem.mockRestore();
      setItem.mockRestore();
    }
  });
});
