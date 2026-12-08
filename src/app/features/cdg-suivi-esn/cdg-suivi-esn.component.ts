import { Component, computed, inject, signal } from '@angular/core';
import {
  DEFAULT_ETP_DIVISOR,
  buildCdgSuiviEsn,
} from '../../core/aggregators';
import { TimesheetStore } from '../../core/state/timesheet.store';
import {
  MONTH_SHORT_LABELS,
  formatDaysFixed,
  formatEtp,
} from '../../core/utils/format.utils';

@Component({
  selector: 'app-cdg-suivi-esn',
  standalone: true,
  templateUrl: './cdg-suivi-esn.component.html',
  styleUrl: './cdg-suivi-esn.component.css',
})
export class CdgSuiviEsnComponent {
  private readonly store = inject(TimesheetStore);

  protected readonly typeRessource = signal<string>('Externe');
  protected readonly ressource = signal<string>('ALL');
  protected readonly activiteRacine = signal<string>('ALL');
  protected readonly excludeNonProductive = signal<boolean>(true);
  protected readonly etpDivisor = signal<number>(DEFAULT_ETP_DIVISOR);

  protected readonly monthShortLabels = MONTH_SHORT_LABELS;
  protected readonly formatDaysFixed = formatDaysFixed;
  protected readonly formatEtp = formatEtp;

  protected readonly result = computed(() =>
    buildCdgSuiviEsn(this.store.scopedEntries(), {
      typeRessource: this.typeRessource(),
      ressource: this.ressource(),
      activiteRacine: this.activiteRacine(),
      excludeNonProductive: this.excludeNonProductive(),
      etpDivisor: this.etpDivisor(),
    })
  );

  protected onTypeChange(event: Event): void {
    this.typeRessource.set((event.target as HTMLSelectElement).value);
  }

  protected onRessourceChange(event: Event): void {
    this.ressource.set((event.target as HTMLSelectElement).value);
  }

  protected onActiviteChange(event: Event): void {
    this.activiteRacine.set((event.target as HTMLSelectElement).value);
  }

  protected onExcludeNonProductiveChange(event: Event): void {
    this.excludeNonProductive.set((event.target as HTMLInputElement).checked);
  }

  protected onDivisorChange(event: Event): void {
    const num = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(num) && num > 0) {
      this.etpDivisor.set(num);
    }
  }
}
