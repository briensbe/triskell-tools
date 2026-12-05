import { Injectable } from '@angular/core';
import { ImportedSource, TimesheetDataset } from '../models';

const DB_NAME = 'triskell-tools-db';
const DB_VERSION = 2;
const LEGACY_STORE_NAME = 'datasets';
const LEGACY_CURRENT_KEY = 'current';
const SOURCES_STORE_NAME = 'sources';

@Injectable({ providedIn: 'root' })
export class TimesheetCacheService {
  private openDatabase(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(SOURCES_STORE_NAME)) {
            db.createObjectStore(SOURCES_STORE_NAME, { keyPath: 'id' });
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private readAllFromSources(db: IDBDatabase): Promise<ImportedSource[]> {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(SOURCES_STORE_NAME, 'readonly');
        const store = tx.objectStore(SOURCES_STORE_NAME);
        const req = store.getAll();

        req.onsuccess = () => {
          const raw = req.result as ImportedSource[] | undefined;
          const valid = Array.isArray(raw)
            ? raw.filter((s) => s && typeof s.id === 'string' && Array.isArray(s.entries))
            : [];
          resolve(valid);
        };
        req.onerror = () => resolve([]);
        tx.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  private readLegacyDataset(db: IDBDatabase): Promise<TimesheetDataset | null> {
    if (!db.objectStoreNames.contains(LEGACY_STORE_NAME)) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(LEGACY_STORE_NAME, 'readonly');
        const store = tx.objectStore(LEGACY_STORE_NAME);
        const req = store.get(LEGACY_CURRENT_KEY);

        req.onsuccess = () => {
          const result = req.result as TimesheetDataset | undefined;
          resolve(result && Array.isArray(result.entries) ? result : null);
        };
        req.onerror = () => resolve(null);
        tx.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private deleteLegacyDataset(db: IDBDatabase): Promise<void> {
    if (!db.objectStoreNames.contains(LEGACY_STORE_NAME)) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(LEGACY_STORE_NAME, 'readwrite');
        const store = tx.objectStore(LEGACY_STORE_NAME);
        store.delete(LEGACY_CURRENT_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private putSourceInDb(db: IDBDatabase, source: ImportedSource): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(SOURCES_STORE_NAME, 'readwrite');
        const store = tx.objectStore(SOURCES_STORE_NAME);
        store.put(source);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async loadSources(): Promise<ImportedSource[]> {
    const db = await this.openDatabase();
    if (!db) return [];

    try {
      const existing = await this.readAllFromSources(db);
      if (existing.length > 0) {
        return existing;
      }

      const legacy = await this.readLegacyDataset(db);
      if (!legacy) {
        return [];
      }

      const nowIso = new Date().toISOString();
      const migrated: ImportedSource = {
        id: 'legacy-current',
        fileName: legacy.metadata.fileName,
        sheetName: legacy.metadata.sheetName,
        exportDate: legacy.metadata.exportDate ?? legacy.metadata.loadedAt ?? nowIso,
        dateOrigin: legacy.metadata.dateOrigin ?? 'legacy',
        importedAt: legacy.metadata.loadedAt ?? nowIso,
        metadata: legacy.metadata,
        entries: legacy.entries,
      };

      await this.putSourceInDb(db, migrated);
      await this.deleteLegacyDataset(db);
      return [migrated];
    } finally {
      db.close();
    }
  }

  async saveSource(source: ImportedSource): Promise<boolean> {
    const db = await this.openDatabase();
    if (!db) return false;

    try {
      return await this.putSourceInDb(db, source);
    } finally {
      db.close();
    }
  }

  async deleteSource(id: string): Promise<void> {
    const db = await this.openDatabase();
    if (!db) return;

    try {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(SOURCES_STORE_NAME, 'readwrite');
          const store = tx.objectStore(SOURCES_STORE_NAME);
          store.delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    } finally {
      db.close();
    }
  }

  async clearSources(): Promise<void> {
    const db = await this.openDatabase();
    if (!db) return;

    try {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(SOURCES_STORE_NAME, 'readwrite');
          const store = tx.objectStore(SOURCES_STORE_NAME);
          store.clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
      await this.deleteLegacyDataset(db);
    } finally {
      db.close();
    }
  }
}
