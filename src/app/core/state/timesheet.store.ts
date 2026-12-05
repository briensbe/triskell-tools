import { Injectable, computed, inject, signal } from '@angular/core';
import { TimesheetDataset } from '../models';
import { TriskellParseError, parseTriskellFile } from '../parsers/triskell-xlsm.parser';
import { TimesheetCacheService } from '../storage/timesheet-cache.service';

@Injectable({ providedIn: 'root' })
export class TimesheetStore {
  private readonly cache = inject(TimesheetCacheService);

  private readonly _dataset = signal<TimesheetDataset | null>(null);
  private readonly _loading = signal<boolean>(false);
  private readonly _restoring = signal<boolean>(true);
  private readonly _error = signal<string | null>(null);

  readonly dataset = this._dataset.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly restoring = this._restoring.asReadonly();
  readonly error = this._error.asReadonly();

  readonly hasData = computed(() => this._dataset() !== null);
  readonly metadata = computed(() => this._dataset()?.metadata ?? null);
  readonly entries = computed(() => this._dataset()?.entries ?? []);

  async restoreFromCache(): Promise<void> {
    this._restoring.set(true);
    try {
      const cached = await this.cache.load();
      if (cached) {
        this._dataset.set(cached);
      }
    } finally {
      this._restoring.set(false);
    }
  }

  async loadFile(file: File): Promise<boolean> {
    this._loading.set(true);
    this._error.set(null);

    try {
      const parsed = await parseTriskellFile(file);
      this._dataset.set(parsed);
      await this.cache.save(parsed);
      return true;
    } catch (err) {
      const message =
        err instanceof TriskellParseError
          ? err.message
          : 'Une erreur inattendue est survenue lors de la lecture du fichier Excel.';
      this._error.set(message);
      return false;
    } finally {
      this._loading.set(false);
    }
  }

  async clearDataset(): Promise<void> {
    this._dataset.set(null);
    this._error.set(null);
    await this.cache.clear();
  }

  clearError(): void {
    this._error.set(null);
  }
}
