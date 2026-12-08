import { Component, computed, inject, signal } from '@angular/core';
import { buildSyntheseSite } from '../../core/aggregators';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { MONTH_SHORT_LABELS, formatDays } from '../../core/utils/format.utils';
import { ExpandableEllipsisComponent } from '../../shared/expandable-ellipsis/expandable-ellipsis.component';

@Component({
  selector: 'app-synthese-site',
  standalone: true,
  imports: [ExpandableEllipsisComponent],
  templateUrl: './synthese-site.component.html',
  styleUrl: './synthese-site.component.css',
})
export class SyntheseSiteComponent {
  private readonly store = inject(TimesheetStore);

  protected readonly search = signal<string>('');
  protected readonly selectedTypes = signal<string[]>([]);

  protected readonly monthShortLabels = MONTH_SHORT_LABELS;
  protected readonly formatDays = formatDays;

  protected readonly result = computed(() =>
    buildSyntheseSite(this.store.scopedEntries(), {
      search: this.search(),
      parentTypes: this.selectedTypes(),
    })
  );

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected toggleParentType(type: string): void {
    const current = this.selectedTypes();
    if (current.includes(type)) {
      this.selectedTypes.set(current.filter((t) => t !== type));
    } else {
      this.selectedTypes.set([...current, type]);
    }
  }

  protected clearParentTypes(): void {
    this.selectedTypes.set([]);
  }

  protected isTypeSelected(type: string): boolean {
    return this.selectedTypes().includes(type);
  }

  protected badgeClassFor(type: string): string {
    switch (type) {
      case 'Lot':
        return 'badge badge-lot';
      case 'Evolution':
        return 'badge badge-evolution';
      case 'Maintenance':
        return 'badge badge-maintenance';
      case 'Activité Récurrente':
        return 'badge badge-recurrente';
      case 'Activité Non Productive':
        return 'badge badge-non-productive';
      default:
        return 'badge badge-default';
    }
  }
}
