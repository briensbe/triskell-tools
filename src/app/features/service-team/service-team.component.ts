import { Component, computed, inject, signal } from '@angular/core';
import { buildServiceTeam, ServiceTeamMember } from '../../core/aggregators';
import { TimesheetStore } from '../../core/state/timesheet.store';
import {
  MONTH_SHORT_LABELS,
  formatDaysFixed,
} from '../../core/utils/format.utils';
import { roundDays } from '../../core/models';

type ServiceTeamSortKey =
  | 'ressource'
  | 'typeRessource'
  | 'siteRessource'
  | 'totalDays'
  | 'incompleteDaysCount'
  | 'unconsolidatedDaysCount'
  | `month:${number}`;

@Component({
  selector: 'app-service-team',
  standalone: true,
  templateUrl: './service-team.component.html',
  styleUrl: './service-team.component.css',
})
export class ServiceTeamComponent {
  private readonly store = inject(TimesheetStore);

  protected readonly search = signal('');
  protected readonly sortKey = signal<ServiceTeamSortKey>('ressource');
  protected readonly sortAscending = signal(true);
  protected readonly monthShortLabels = MONTH_SHORT_LABELS;
  protected readonly months = Array.from({ length: 12 }, (_, index) => index + 1);
  protected readonly formatDaysFixed = formatDaysFixed;

  protected readonly result = computed(() => {
    const unit = this.store.activeUnit();
    return unit ? buildServiceTeam(this.store.scopedEntries(), unit) : null;
  });

  protected readonly rows = computed(() => {
    const result = this.result();
    if (!result) return [];

    const needle = this.search().trim().toLocaleLowerCase('fr');
    const key = this.sortKey();
    const direction = this.sortAscending() ? 1 : -1;
    return result.rows
      .filter((row) =>
        row.ressource.toLocaleLowerCase('fr').includes(needle)
      )
      .sort((a, b) => direction * this.compareRows(a, b, key));
  });

  protected readonly teamTotals = computed(() => {
    const rows = this.result()?.rows ?? [];
    return {
      daysByMonth: Array.from({ length: 12 }, (_, index) =>
        rows.reduce(
          (total, row) => roundDays(total + row.daysByMonth[index]),
          0
        )
      ),
      totalDays: rows.reduce(
        (total, row) => roundDays(total + row.totalDays),
        0
      ),
      incompleteDaysCount: rows.reduce(
        (total, row) => total + row.incompleteDaysCount,
        0
      ),
      unconsolidatedDaysCount: rows.reduce(
        (total, row) => total + row.unconsolidatedDaysCount,
        0
      ),
    };
  });

  protected onSearchChange(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected sortBy(key: ServiceTeamSortKey): void {
    if (this.sortKey() === key) {
      this.sortAscending.update((ascending) => !ascending);
      return;
    }
    this.sortKey.set(key);
    this.sortAscending.set(true);
  }

  protected sortIndicator(key: ServiceTeamSortKey): string {
    if (this.sortKey() !== key) return '';
    return this.sortAscending() ? ' ▲' : ' ▼';
  }

  protected sortMonth(month: number): void {
    this.sortBy(`month:${month}`);
  }

  protected monthSortIndicator(month: number): string {
    return this.sortIndicator(`month:${month}`);
  }

  private compareRows(
    a: ServiceTeamMember,
    b: ServiceTeamMember,
    key: ServiceTeamSortKey
  ): number {
    switch (key) {
      case 'ressource':
        return a.ressource.localeCompare(b.ressource, 'fr');
      case 'typeRessource':
        return a.typeRessource.localeCompare(b.typeRessource, 'fr');
      case 'siteRessource':
        return a.siteRessource.localeCompare(b.siteRessource, 'fr');
      case 'totalDays':
        return a.totalDays - b.totalDays;
      case 'incompleteDaysCount':
        return a.incompleteDaysCount - b.incompleteDaysCount;
      case 'unconsolidatedDaysCount':
        return a.unconsolidatedDaysCount - b.unconsolidatedDaysCount;
      default: {
        const month = Number(key.slice('month:'.length)) - 1;
        return a.daysByMonth[month] - b.daysByMonth[month];
      }
    }
  }
}
