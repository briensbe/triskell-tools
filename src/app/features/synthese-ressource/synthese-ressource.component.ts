import { Component, computed, inject, signal } from '@angular/core';
import { buildSyntheseRessource } from '../../core/aggregators';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { MONTH_SHORT_LABELS, formatDays } from '../../core/utils/format.utils';

@Component({
  selector: 'app-synthese-ressource',
  standalone: true,
  templateUrl: './synthese-ressource.component.html',
  styleUrl: './synthese-ressource.component.css',
})
export class SyntheseRessourceComponent {
  private readonly store = inject(TimesheetStore);

  protected readonly search = signal<string>('');
  protected readonly typeRessource = signal<string>('ALL');
  protected readonly site = signal<string>('ALL');

  protected readonly monthShortLabels = MONTH_SHORT_LABELS;
  protected readonly formatDays = formatDays;

  protected readonly result = computed(() =>
    buildSyntheseRessource(this.store.scopedEntries(), {
      search: this.search(),
      typeRessource: this.typeRessource(),
      site: this.site(),
    })
  );

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected onTypeChange(event: Event): void {
    this.typeRessource.set((event.target as HTMLSelectElement).value);
  }

  protected onSiteChange(event: Event): void {
    this.site.set((event.target as HTMLSelectElement).value);
  }

  protected isUnconsolidatedStatus(status: string): boolean {
    return status !== 'Submitted' && status !== 'Re-Submitted';
  }
}
