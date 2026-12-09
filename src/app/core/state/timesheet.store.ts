import { Injectable, computed, inject, signal } from '@angular/core';
import {
  DatasetMetadata,
  ImportedSource,
  TimesheetDataset,
  buildDatasetMetadata,
} from '../models';
import { TriskellParseError, parseTriskellFile } from '../parsers/triskell-xlsm.parser';
import { TimesheetCacheService } from '../storage/timesheet-cache.service';
import { mergeSources } from './source-merge';

function generateSourceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `src-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const UNIT_STORAGE_KEY = 'triskell-tools:active-unit';

/** Le paramètre d'URL `unite` est prioritaire sur la valeur mémorisée. */
function readInitialUnit(): string {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('unite');
    if (fromUrl) {
      writeStoredUnit(fromUrl);
      return fromUrl;
    }
  } catch {
    // URL illisible : on retombe sur le stockage local
  }
  try {
    return localStorage.getItem(UNIT_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeStoredUnit(unit: string): void {
  try {
    localStorage.setItem(UNIT_STORAGE_KEY, unit);
  } catch {
    // Dégradation gracieuse si localStorage est bloqué
  }
}

@Injectable({ providedIn: 'root' })
export class TimesheetStore {
  private readonly cache = inject(TimesheetCacheService);

  private readonly _sources = signal<ImportedSource[]>([]);
  private readonly _activeYear = signal<number | null>(null);
  private readonly _unit = signal<string>(readInitialUnit());
  private readonly _loading = signal<boolean>(false);
  private readonly _restoring = signal<boolean>(true);
  private readonly _error = signal<string | null>(null);

  readonly sources = this._sources.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly restoring = this._restoring.asReadonly();
  readonly error = this._error.asReadonly();

  readonly merged = computed(() => mergeSources(this._sources()));
  readonly allEntries = computed(() => this.merged().entries);
  readonly sourceStats = computed(() => this.merged().sourceStats);

  readonly hasData = computed(() => this._sources().length > 0);

  readonly availableYears = computed(() => {
    const years = new Set<number>();
    for (const entry of this.allEntries()) {
      if (entry.annee) years.add(entry.annee);
    }
    return [...years].sort((a, b) => a - b);
  });

  readonly activeYear = computed(() => {
    const years = this.availableYears();
    if (years.length === 0) return null;
    const selected = this._activeYear();
    if (selected !== null && years.includes(selected)) {
      return selected;
    }
    return years[years.length - 1];
  });

  /** Lignes filtrées sur l'année active pour les 6 vues annuelles existantes. */
  readonly entries = computed(() => {
    const year = this.activeYear();
    const all = this.allEntries();
    if (year === null) return all;
    return all.filter((entry) => entry.annee === year);
  });

  /** Unités distinctes présentes dans l'année active (hors vide). */
  readonly availableUnits = computed(() => {
    const units = new Set<string>();
    for (const entry of this.entries()) {
      if (entry.unite) units.add(entry.unite);
    }
    return [...units].sort((a, b) => a.localeCompare(b, 'fr'));
  });

  /** Unité active ; '' = toutes les unités (aussi si l'unité demandée est absente des données). */
  readonly activeUnit = computed(() => {
    const wanted = this._unit();
    return wanted && this.availableUnits().includes(wanted) ? wanted : '';
  });

  /** Lignes de l'année active restreintes à l'unité active : source unique des vues. */
  readonly scopedEntries = computed(() => {
    const unit = this.activeUnit();
    const all = this.entries();
    return unit ? all.filter((entry) => entry.unite === unit) : all;
  });

  /** Lignes de toutes les années restreintes à l'unité active (semaines à cheval sur deux années). */
  readonly unitEntriesAllYears = computed(() => {
    const unit = this.activeUnit();
    const all = this.allEntries();
    return unit ? all.filter((entry) => entry.unite === unit) : all;
  });

  /** Métadonnées consolidées pour l'année active. */
  readonly metadata = computed<DatasetMetadata | null>(() => {
    const sources = this._sources();
    if (sources.length === 0) return null;

    const label =
      sources.length === 1
        ? sources[0].fileName
        : `${sources.length} exports cumulés`;
    const sheetName = sources[sources.length - 1].sheetName;
    return buildDatasetMetadata(label, sheetName, this.entries());
  });

  /** Compatibilité avec les appels existants lisant un TimesheetDataset pour l'année active. */
  readonly dataset = computed<TimesheetDataset | null>(() => {
    const meta = this.metadata();
    if (!meta) return null;
    return { metadata: meta, entries: this.entries() };
  });

  setActiveUnit(unit: string): void {
    this._unit.set(unit);
    writeStoredUnit(unit);
  }

  setActiveYear(year: number): void {
    if (this.availableYears().includes(year)) {
      this._activeYear.set(year);
    }
  }

  async restoreFromCache(): Promise<void> {
    this._restoring.set(true);
    try {
      const cached = await this.cache.loadSources();
      if (cached.length > 0) {
        this._sources.set(cached);
      }
    } finally {
      this._restoring.set(false);
    }
  }

  async addFiles(files: readonly File[] | FileList): Promise<number> {
    const fileList = Array.from(files);
    if (fileList.length === 0) return 0;

    this._loading.set(true);
    this._error.set(null);

    const errors: string[] = [];
    let successCount = 0;

    try {
      for (const file of fileList) {
        try {
          const parsed = await parseTriskellFile(file);
          const nowIso = new Date().toISOString();
          const exportDate = parsed.metadata.exportDate ?? nowIso;
          const dateOrigin = parsed.metadata.dateOrigin ?? 'import';

          const currentSources = this._sources();
          const duplicate = currentSources.find(
            (s) =>
              s.fileName === parsed.metadata.fileName &&
              s.exportDate === exportDate &&
              s.entries.length === parsed.entries.length
          );

          const source: ImportedSource = {
            id: duplicate ? duplicate.id : generateSourceId(),
            fileName: parsed.metadata.fileName,
            sheetName: parsed.metadata.sheetName,
            exportDate,
            dateOrigin,
            importedAt: nowIso,
            metadata: parsed.metadata,
            entries: parsed.entries,
          };

          const updatedSources = duplicate
            ? currentSources.map((s) => (s.id === duplicate.id ? source : s))
            : [...currentSources, source];

          this._sources.set(updatedSources);
          await this.cache.saveSource(source);
          successCount++;
        } catch (err) {
          const message =
            err instanceof TriskellParseError
              ? err.message
              : `Une erreur inattendue est survenue lors de la lecture de "${file.name}".`;
          errors.push(message);
        }
      }

      if (errors.length > 0) {
        this._error.set(errors.join(' '));
      }

      return successCount;
    } finally {
      this._loading.set(false);
    }
  }

  async loadFile(file: File): Promise<boolean> {
    const added = await this.addFiles([file]);
    return added > 0;
  }

  async removeSource(id: string): Promise<void> {
    const remaining = this._sources().filter((s) => s.id !== id);
    this._sources.set(remaining);
    if (remaining.length === 0) {
      this._activeYear.set(null);
    }
    await this.cache.deleteSource(id);
  }

  async clearDataset(): Promise<void> {
    this._sources.set([]);
    this._activeYear.set(null);
    this._error.set(null);
    await this.cache.clearSources();
  }

  clearError(): void {
    this._error.set(null);
  }
}
