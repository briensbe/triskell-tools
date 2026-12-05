import { afterEach, describe, expect, it, vi } from 'vitest';
import { TimesheetDataset } from '../models';
import { TimesheetCacheService } from './timesheet-cache.service';

const sampleDataset: TimesheetDataset = {
  metadata: {
    fileName: 'test.xlsm',
    sheetName: '$$trk_Temps Passés V2023',
    loadedAt: '2026-12-05T10:00:00.000Z',
    rowCount: 1,
    resourceCount: 1,
    years: [2026],
    months: [1],
    minDate: '02/01/2026',
    maxDate: '02/01/2026',
    units: ['SIDI-Développements Distribution'],
  },
  entries: [],
};

describe('TimesheetCacheService', () => {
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
    expect(await service.load()).toBeNull();
    expect(await service.save(sampleDataset)).toBe(false);
    await expect(service.clear()).resolves.toBeUndefined();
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
    expect(await service.load()).toBeNull();
    expect(await service.save(sampleDataset)).toBe(false);
    await expect(service.clear()).resolves.toBeUndefined();
  });

  it('enregistre, restaure et vide le jeu de données quand indexedDB répond', async () => {
    const memory = new Map<string, unknown>();

    const mockOpen = vi.fn(() => {
      const req = {
        result: null as unknown,
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };

      const fakeDb = {
        objectStoreNames: { contains: () => true },
        createObjectStore: vi.fn(),
        close: vi.fn(),
        transaction: () => {
          const tx = {
            oncomplete: null as (() => void) | null,
            onerror: null as (() => void) | null,
            objectStore: () => ({
              get: (key: string) => {
                const getReq = {
                  result: memory.get(key),
                  onsuccess: null as (() => void) | null,
                  onerror: null as (() => void) | null,
                };
                queueMicrotask(() => {
                  getReq.onsuccess?.();
                  tx.oncomplete?.();
                });
                return getReq;
              },
              put: (val: unknown, key: string) => {
                memory.set(key, val);
                queueMicrotask(() => tx.oncomplete?.());
              },
              delete: (key: string) => {
                memory.delete(key);
                queueMicrotask(() => tx.oncomplete?.());
              },
            }),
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

    const service = new TimesheetCacheService();
    expect(await service.save(sampleDataset)).toBe(true);
    expect(await service.load()).toEqual(sampleDataset);

    await service.clear();
    expect(await service.load()).toBeNull();
  });
});
