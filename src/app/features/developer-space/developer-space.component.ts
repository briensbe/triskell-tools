import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { buildDeveloperWorkspace } from '../../core/aggregators';
import { CalendarDayCell } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import {
  MONTH_FULL_LABELS,
  MONTH_SHORT_LABELS,
  formatDays,
  formatDaysFixed,
} from '../../core/utils/format.utils';
import { ChartCanvasComponent } from '../../shared/chart-canvas/chart-canvas.component';
import { ChartDataTableComponent } from '../../shared/chart-data-table/chart-data-table.component';
import { buildMonthlyCategoryTable } from '../../shared/chart-data-table/chart-table.builders';
import { SearchableSelectComponent } from '../../shared/searchable-select/searchable-select.component';

const STORAGE_KEY = 'triskell-tools:selected-resource';

function readStoredResource(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeStoredResource(value: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Dégradation gracieuse si localStorage est bloqué/purgé par GPO
  }
}

@Component({
  selector: 'app-developer-space',
  standalone: true,
  imports: [ChartCanvasComponent, ChartDataTableComponent, SearchableSelectComponent],
  templateUrl: './developer-space.component.html',
  styleUrl: './developer-space.component.css',
})
export class DeveloperSpaceComponent {
  private readonly store = inject(TimesheetStore);
  private readonly route = inject(ActivatedRoute, { optional: true });

  protected readonly selectedResource = signal<string>(readStoredResource());
  protected readonly moisFilter = signal<number | null>(null);
  protected readonly excludeNonProductive = signal<boolean>(true);
  protected readonly calendarYear = signal<number>(new Date().getFullYear());
  protected readonly calendarMonth = signal<number>(1);
  protected readonly selectedDayTri = signal<string | null>(null);

  protected readonly weekDays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  protected readonly monthFullLabels = MONTH_FULL_LABELS;
  protected readonly formatDays = formatDays;
  protected readonly formatDaysFixed = formatDaysFixed;

  private readonly allResources = computed(() => {
    const set = new Set<string>();
    for (const e of this.store.scopedEntries()) {
      if (e.ressource) set.add(e.ressource);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'fr'));
  });

  protected readonly activeResource = computed(() => {
    const list = this.allResources();
    if (list.length === 0) return '';
    const current = this.selectedResource();
    return list.includes(current) ? current : list[0];
  });

  constructor() {
    const initialResource = this.route?.snapshot.queryParamMap
      .get('ressource')
      ?.trim();
    if (initialResource) {
      this.selectedResource.set(initialResource);
    }

    effect(() => {
      const activeYear = this.store.activeYear();
      const meta = this.store.metadata();
      if (activeYear !== null) {
        this.calendarYear.set(activeYear);
      } else if (meta && meta.years.length > 0) {
        this.calendarYear.set(meta.years[meta.years.length - 1]);
      }

      const entries = this.store.scopedEntries();
      const resource = this.activeResource();
      const months = [...new Set(entries.map((entry) => entry.mois))].sort((a, b) => a - b);
      if (months.length > 0) {
        // Le calendrier s'ouvre sur le dernier mois saisi par la ressource (et non par l'ensemble de l'export)
        const resourceMonths = entries
          .filter((entry) => entry.ressource === resource)
          .map((entry) => entry.mois);
        this.calendarMonth.set(
          resourceMonths.length > 0 ? Math.max(...resourceMonths) : months[months.length - 1]
        );
        const selectedMois = this.moisFilter();
        if (selectedMois !== null && !months.includes(selectedMois)) {
          this.moisFilter.set(null);
        }
      }
    });
  }

  protected readonly workspace = computed(() =>
    buildDeveloperWorkspace(this.store.scopedEntries(), {
      ressource: this.activeResource(),
      mois: this.moisFilter(),
      calendarYear: this.calendarYear(),
      calendarMonth: this.calendarMonth(),
      excludeNonProductive: this.excludeNonProductive(),
    })
  );

  protected readonly selectedDayCell = computed<CalendarDayCell | null>(() => {
    const tri = this.selectedDayTri();
    const cells = this.workspace().calendarDays;
    if (tri) {
      const found = cells.find((c) => c.tri === tri && c.inCurrentMonth);
      if (found) return found;
    }
    // Par défaut, premier jour saisi du mois affiché
    return cells.find((c) => c.inCurrentMonth && c.tasks.length > 0) ?? null;
  });

  protected readonly monthlyMixChart = computed<ChartConfiguration>(() => {
    const s = this.workspace().monthlyByCategory;
    const datasets = [
      { label: 'Lot', data: s.lot, backgroundColor: '#0284c7' },
      { label: 'Évolution', data: s.evolution, backgroundColor: '#7c3aed' },
      { label: 'Maintenance', data: s.maintenance, backgroundColor: '#d97706' },
      { label: 'Récurrent', data: s.recurrente, backgroundColor: '#64748b' },
    ];
    if (!this.excludeNonProductive()) {
      datasets.push({
        label: 'Non productif',
        data: s.nonProductive,
        backgroundColor: '#e2e8f0',
      });
    }

    return {
      type: 'bar',
      data: {
        labels: s.months.map((m) => MONTH_SHORT_LABELS[m]),
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { mode: 'index', intersect: false },
        },
        scales: {
          x: { stacked: true },
          y: { stacked: true, title: { display: true, text: 'Jours' } },
        },
      },
    };
  });

  protected readonly monthlyMixTable = computed(() =>
    buildMonthlyCategoryTable(
      this.workspace().monthlyByCategory,
      this.excludeNonProductive()
    )
  );

  protected onResourceChange(value: string): void {
    this.selectedResource.set(value);
    this.selectedDayTri.set(null);
    writeStoredResource(value);
  }

  protected onMoisChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val === 'ALL') {
      this.moisFilter.set(null);
    } else {
      const m = Number(val);
      this.moisFilter.set(m);
      this.calendarMonth.set(m);
      this.selectedDayTri.set(null);
    }
  }

  protected onExcludeNonProductiveChange(event: Event): void {
    this.excludeNonProductive.set((event.target as HTMLInputElement).checked);
  }

  protected prevCalendarMonth(): void {
    if (this.calendarMonth() === 1) {
      this.calendarMonth.set(12);
      this.calendarYear.set(this.calendarYear() - 1);
    } else {
      this.calendarMonth.set(this.calendarMonth() - 1);
    }
    this.selectedDayTri.set(null);
  }

  protected nextCalendarMonth(): void {
    if (this.calendarMonth() === 12) {
      this.calendarMonth.set(1);
      this.calendarYear.set(this.calendarYear() + 1);
    } else {
      this.calendarMonth.set(this.calendarMonth() + 1);
    }
    this.selectedDayTri.set(null);
  }

  protected selectDay(cell: CalendarDayCell): void {
    if (!cell.inCurrentMonth) return;
    this.selectedDayTri.set(cell.tri);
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
