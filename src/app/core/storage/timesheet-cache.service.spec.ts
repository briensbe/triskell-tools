import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportedSource, TimesheetDataset } from '../models';
import { TimesheetCacheService } from './timesheet-cache.service';

const sampleDataset: TimesheetDataset = {
  metadata: {
    fileName: 'legacy-2025.xlsm',
    sheetName: '$$trk_Temps Passés V2023',
    loadedAt: '2026-01-05T10:00:00.000Z',
    rowCount: 0,
    resourceCount: 0,
    years: [2025],
    months: [1],
    minDate: '02/01/2025',
    maxDate: '02/01/2025',
    units: ['Unité 1'],
  },
  entries: [],
};

const sampleSourceA: ImportedSource = {
  id: 'src-a',
  fileName: 'export-2025.xlsm',
  sheetName: '$$trk_Temps Passés V2023',
  exportDate: '2025-12-31T10:00:00.000Z',
  dateOrigin: 'excel',
  importedAt: '2026-01-02T10:00:00.000Z',
  metadata: sampleDataset.metadata,
  entries: [],
};

const sampleSourceB: ImportedSource = {
  id: 'src-b',
  fileName: 'export-2026.xlsm',
  sheetName: '$$trk_Temps Passés V2023',
  exportDate: '2026-04-02T10:00:00.000Z',
  dateOrigin: 'file',
  importedAt: '2026-04-03T10:00:00.000Z',
  metadata: { ...sampleDataset.metadata, fileName: 'export-2026.xlsm', years: [2026] },
  entries: [],
};

function installMockIndexedDB(initial?: {
  sources?: Map<string, ImportedSource>;
  datasets?: Map<string, unknown>;
}) {
  const sourcesMap = initial?.sources ?? new Map<string, ImportedSource>();
  const datasetsMap = initial?.datasets ?? new Map<string, unknown>();

  const mockOpen = vi.fn(() => {
    const req = {
      result: null as unknown,
      onupgradeneeded: null as (() => void) | null,
      onsuccess: null as (() => void) | null,
      onerror: null as (() => void) | null,
    };

    const fakeDb = {
      objectStoreNames: {
        contains: (name: string) => name === 'sources' || name === 'datasets',
      },
      createObjectStore: vi.fn(),
      close: vi.fn(),
      transaction: (storeName: string) => {
        const tx = {
          oncomplete: null as (() => void) | null,
          onerror: null as (() => void) | null,
          objectStore: () => {
            if (storeName === 'sources') {
              return {
                getAll: () => {
                  const r = {
                    result: [...sourcesMap.values()],
                    onsuccess: null as (() => void) | null,
                    onerror: null as (() => void) | null,
                  };
                  queueMicrotask(() => {
                    r.onsuccess?.();
                    tx.oncomplete?.();
                  });
                  return r;
                },
                put: (val: ImportedSource) => {
                  sourcesMap.set(val.id, val);
                  queueMicrotask(() => tx.oncomplete?.());
                },
                delete: (key: string) => {
                  sourcesMap.delete(key);
                  queueMicrotask(() => tx.oncomplete?.());
                },
                clear: () => {
                  sourcesMap.clear();
                  queueMicrotask(() => tx.oncomplete?.());
                },
              };
            }

            return {
              get: (key: string) => {
                const r = {
                  result: datasetsMap.get(key),
                  onsuccess: null as (() => void) | null,
                  onerror: null as (() => void) | null,
                };
                queueMicrotask(() => {
                  r.onsuccess?.();
                  tx.oncomplete?.();
                });
                return r;
              },
              delete: (key: string) => {
                datasetsMap.delete(key);
                queueMicrotask(() => tx.oncomplete?.());
              },
            };
          },
        };
        return tx;
      },
    };

    req.result = fakeDb;
    queueMicrotask(() => req.onsuccess?.());
    return req;
  });

  Object.defineProperty(globalThis, 'indexedDB', {
    value: { open: mockOpen },
    configurable: true,
    writable: true,
  });

  return { sourcesMap, datasetsMap, mockOpen };
}

describe('TimesheetCacheService (v2 multi-sources)', () => {
  const originalIndexedDB = globalThis.indexedDB;

  afterEach(() => {
    Object.defineProperty(globalThis, 'indexedDB', {
      value: originalIndexedDB,
      configurable: true,
      writable: true,
    });
  });

  it('se dégrade gracieusement quand indexedDB est indisponible', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    const service = new TimesheetCacheService();
    expect(await service.loadSources()).toEqual([]);
    expect(await service.saveSource(sampleSourceA)).toBe(false);
    await expect(service.deleteSource('src-a')).resolves.toBeUndefined();
    await expect(service.clearSources()).resolves.toBeUndefined();
  });

  it('se dégrade gracieusement quand indexedDB.open lève une erreur', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      value: {
        open: vi.fn(() => {
          throw new Error('Blocked by GPO');
        }),
      },
      configurable: true,
      writable: true,
    });

    const service = new TimesheetCacheService();
    expect(await service.loadSources()).toEqual([]);
    expect(await service.saveSource(sampleSourceA)).toBe(false);
    await expect(service.clearSources()).resolves.toBeUndefined();
  });

  it('enregistre, restaure, supprime individuellement et vide plusieurs sources', async () => {
    installMockIndexedDB();

    const service = new TimesheetCacheService();
    expect(await service.saveSource(sampleSourceA)).toBe(true);
    expect(await service.saveSource(sampleSourceB)).toBe(true);

    const loaded = await service.loadSources();
    expect(loaded).toHaveLength(2);
    expect(loaded.map((s) => s.id).sort()).toEqual(['src-a', 'src-b']);

    await service.deleteSource('src-a');
    const afterDelete = await service.loadSources();
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].id).toBe('src-b');

    await service.clearSources();
    expect(await service.loadSources()).toEqual([]);
  });

  it('migre automatiquement un ancien cache v1 datasets[current] vers sources', async () => {
    const datasets = new Map<string, unknown>([['current', sampleDataset]]);
    const { sourcesMap, datasetsMap } = installMockIndexedDB({ datasets });

    const service = new TimesheetCacheService();
    const loaded = await service.loadSources();

    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('legacy-current');
    expect(loaded[0].fileName).toBe('legacy-2025.xlsm');
    expect(loaded[0].dateOrigin).toBe('legacy');
    expect(sourcesMap.has('legacy-current')).toBe(true);
    expect(datasetsMap.has('current')).toBe(false);
  });
});
