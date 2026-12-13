import { Component, computed, inject, signal } from '@angular/core';
import { ChartConfiguration } from 'chart.js';
import {
  aggregateMultiYearProjectsBase,
  buildMultiYearProjectDetail,
  filterMultiYearProjectsOverview,
  sortMultiYearProjectRows,
} from '../../core/aggregators';
import {
  AUTO_TOP_COMPARED_COUNT,
  ActivityCategory,
  DEFAULT_MULTI_YEAR_CATEGORIES,
  MAX_COMPARED_PROJECTS,
  MultiYearChartMode,
  MultiYearLifecycleFilter,
  MultiYearProjectRow,
  MultiYearProjectsEntryFilters,
  MultiYearScope,
  MultiYearSortDirection,
  MultiYearSortKey,
  MultiYearValueMode,
  YearCoverageInfo,
  roundDays,
} from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { formatDays, formatDaysFixed } from '../../core/utils/format.utils';
import { ChartCanvasComponent } from '../../shared/chart-canvas/chart-canvas.component';
import {
  ChartDataTableComponent,
  ChartTableColumn,
  ChartTableRow,
} from '../../shared/chart-data-table/chart-data-table.component';

interface CategoryOption {
  key: ActivityCategory;
  label: string;
  badgeClass: string;
}

const CATEGORY_OPTIONS: readonly CategoryOption[] = [
  { key: 'lot', label: 'Projets (Lot)', badgeClass: 'badge-lot' },
  { key: 'evolution', label: 'Enveloppes (Évol.)', badgeClass: 'badge-evolution' },
  { key: 'maintenance', label: 'Maintenance', badgeClass: 'badge-maintenance' },
  { key: 'recurrente', label: 'Récurrent', badgeClass: 'badge-recurrente' },
  {
    key: 'nonProductive',
    label: 'Non productif',
    badgeClass: 'badge-non-productive',
  },
];

const SERIES_PALETTE = [
  '#1d4ed8',
  '#7c3aed',
  '#0f766e',
  '#d97706',
  '#dc2626',
  '#0284c7',
  '#65a30d',
  '#db2777',
] as const;

const CATEGORY_BADGE_MAP: Record<ActivityCategory, { label: string; cls: string }> = {
  lot: { label: 'Projet', cls: 'badge-lot' },
  evolution: { label: 'Enveloppe', cls: 'badge-evolution' },
  maintenance: { label: 'Maintenance', cls: 'badge-maintenance' },
  recurrente: { label: 'Récurrent', cls: 'badge-recurrente' },
  nonProductive: { label: 'Non prod.', cls: 'badge-non-productive' },
};

@Component({
  selector: 'app-multi-year-projects',
  standalone: true,
  imports: [ChartCanvasComponent, ChartDataTableComponent],
  templateUrl: './multi-year-projects.component.html',
  styleUrl: './multi-year-projects.component.css',
})
export class MultiYearProjectsComponent {
  protected readonly store = inject(TimesheetStore);

  protected readonly categoryOptions = CATEGORY_OPTIONS;
  protected readonly maxComparedProjects = MAX_COMPARED_PROJECTS;
  protected readonly autoTopCount = AUTO_TOP_COMPARED_COUNT;
  protected readonly formatDays = formatDays;
  protected readonly formatDaysFixed = formatDaysFixed;

  // Filtres
  protected readonly searchQuery = signal<string>('');
  protected readonly selectedCategories = signal<ActivityCategory[]>([
    ...DEFAULT_MULTI_YEAR_CATEGORIES,
  ]);
  protected readonly scope = signal<MultiYearScope>('multiYear');
  protected readonly lifecycle = signal<MultiYearLifecycleFilter>('ALL');
  protected readonly siteFilter = signal<string>('ALL');
  protected readonly typeFilter = signal<string>('ALL');
  protected readonly statutMode = signal<'ALL' | 'CONSOLIDATED'>('ALL');

  // Modes d'affichage, tri, sélection et dépliage
  protected readonly valueMode = signal<MultiYearValueMode>('days');
  protected readonly chartMode = signal<MultiYearChartMode>('groupedBar');
  protected readonly sortKey = signal<MultiYearSortKey>('total');
  protected readonly sortDirection = signal<MultiYearSortDirection>('desc');
  protected readonly selectedProjectKeys = signal<string[]>([]);
  protected readonly selectionLimitNotice = signal<boolean>(false);
  protected readonly expandedProjectKey = signal<string | null>(null);

  protected readonly entryFilters = computed<MultiYearProjectsEntryFilters>(() => ({
    categories: this.selectedCategories(),
    site: this.siteFilter(),
    typeRessource: this.typeFilter(),
    statutMode: this.statutMode(),
  }));

  protected readonly baseOverview = computed(() =>
    aggregateMultiYearProjectsBase(
      this.store.unitEntriesAllYears(),
      this.entryFilters()
    )
  );

  protected readonly overview = computed(() =>
    filterMultiYearProjectsOverview(this.baseOverview(), {
      search: this.searchQuery(),
      scope: this.scope(),
      lifecycle: this.lifecycle(),
    })
  );

  protected readonly sortedRows = computed(() =>
    sortMultiYearProjectRows(
      this.overview().rows,
      this.sortKey(),
      this.sortDirection()
    )
  );

  protected readonly yearRangeLabel = computed(() => {
    const years = this.overview().years;
    if (years.length === 0) return 'Aucune donnée';
    if (years.length === 1) return `${years[0]}`;
    return `${years[0]} → ${years[years.length - 1]}`;
  });

  protected readonly activeSelectedKeys = computed(() => {
    const visible = new Set(this.overview().rows.map((r) => r.key));
    return this.selectedProjectKeys().filter((k) => visible.has(k));
  });

  protected readonly isAutoTop5 = computed(
    () => this.activeSelectedKeys().length === 0
  );

  protected readonly comparedRows = computed<MultiYearProjectRow[]>(() => {
    const rows = this.overview().rows;
    const manualKeys = this.activeSelectedKeys();
    if (manualKeys.length > 0) {
      const byKey = new Map(rows.map((r) => [r.key, r]));
      return manualKeys
        .map((k) => byKey.get(k))
        .filter((r): r is MultiYearProjectRow => r !== undefined);
    }
    return rows.slice(0, AUTO_TOP_COMPARED_COUNT);
  });

  protected readonly comparisonChartConfig = computed<ChartConfiguration>(() => {
    const ov = this.overview();
    const compared = this.comparedRows();
    const mode = this.chartMode();
    const labels = ov.yearCoverages.map((cov) => this.formatYearAxisLabel(cov));

    const isLine = mode === 'line';
    const isStacked = mode === 'stackedBar';

    const datasets = compared.map((row, index) => {
      const color = SERIES_PALETTE[index % SERIES_PALETTE.length];
      const seriesLabel = row.code
        ? `${row.code} — ${this.truncateLabel(row.label, 34)}`
        : this.truncateLabel(row.label, 40);
      const data = ov.years.map((y) => row.daysByYear[y] ?? 0);

      if (isLine) {
        return {
          label: seriesLabel,
          data,
          borderColor: color,
          backgroundColor: color,
          borderWidth: 2.5,
          pointRadius: 4,
          pointHoverRadius: 6,
          tension: 0.25,
          fill: false,
        };
      }

      return {
        label: seriesLabel,
        data,
        backgroundColor: color,
        borderColor: color,
        borderWidth: 1,
        borderRadius: isStacked ? 0 : 4,
      };
    });

    return {
      type: isLine ? 'line' : 'bar',
      data: {
        labels,
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              padding: 12,
              font: { size: 12 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const val = Number(ctx.parsed.y ?? 0);
                return `${ctx.dataset.label}: ${formatDays(val) || '0'} j`;
              },
            },
          },
        },
        scales: {
          x: {
            stacked: isStacked,
            grid: { display: false },
          },
          y: {
            stacked: isStacked,
            beginAtZero: true,
            title: {
              display: true,
              text: 'Jours consommés (JH)',
            },
          },
        },
      },
    };
  });

  protected readonly comparisonTableColumns = computed<ChartTableColumn[]>(() => {
    const years = this.overview().years;
    return [
      { key: 'project', label: 'Projet / Enveloppe', align: 'left', isRowHeader: true },
      ...years.map((y) => ({
        key: `y_${y}`,
        label: String(y),
        align: 'right' as const,
      })),
      { key: 'total', label: 'Total (JH)', align: 'right', isTotal: true },
    ];
  });

  protected readonly comparisonTableRows = computed<ChartTableRow[]>(() => {
    const years = this.overview().years;
    return this.comparedRows().map((row) => {
      const cells: Record<string, string> = {
        project: row.code ? `${row.code} — ${row.label}` : row.label,
        total: formatDays(row.totalDays) || '0',
      };
      for (const y of years) {
        cells[`y_${y}`] = formatDays(row.daysByYear[y]) || '0';
      }
      return { id: row.key, cells };
    });
  });

  protected readonly comparisonTableFooter = computed<ChartTableRow | null>(() => {
    const years = this.overview().years;
    const compared = this.comparedRows();
    if (compared.length === 0) return null;

    const cells: Record<string, string> = {
      project: 'Total sélection graphique',
    };
    let grandTotal = 0;
    for (const y of years) {
      let sum = 0;
      for (const row of compared) {
        sum = roundDays(sum + (row.daysByYear[y] ?? 0));
      }
      cells[`y_${y}`] = formatDays(sum) || '0';
      grandTotal = roundDays(grandTotal + sum);
    }
    cells['total'] = formatDays(grandTotal) || '0';
    return { id: 'footer', cells };
  });

  protected readonly expandedDetail = computed(() => {
    const key = this.expandedProjectKey();
    if (!key) return null;
    const ov = this.overview();
    const exists = ov.rows.some((r) => r.key === key);
    if (!exists) return null;
    return buildMultiYearProjectDetail(
      this.store.unitEntriesAllYears(),
      this.entryFilters(),
      key,
      ov.years
    );
  });

  protected isCategorySelected(cat: ActivityCategory): boolean {
    return this.selectedCategories().includes(cat);
  }

  protected toggleCategory(cat: ActivityCategory): void {
    const current = this.selectedCategories();
    if (current.includes(cat)) {
      if (current.length === 1) return; // garder au moins une catégorie active
      this.selectedCategories.set(current.filter((c) => c !== cat));
    } else {
      this.selectedCategories.set([...current, cat]);
    }
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
  }

  protected setScope(next: MultiYearScope): void {
    this.scope.set(next);
  }

  protected onLifecycleChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.lifecycle.set(select.value as MultiYearLifecycleFilter);
  }

  protected onSiteChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.siteFilter.set(select.value);
  }

  protected onTypeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.typeFilter.set(select.value);
  }

  protected onStatutModeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.statutMode.set(select.value === 'CONSOLIDATED' ? 'CONSOLIDATED' : 'ALL');
  }

  protected setValueMode(mode: MultiYearValueMode): void {
    this.valueMode.set(mode);
  }

  protected setChartMode(mode: MultiYearChartMode): void {
    this.chartMode.set(mode);
  }

  protected toggleSort(key: MultiYearSortKey): void {
    if (this.sortKey() === key) {
      this.sortDirection.set(this.sortDirection() === 'desc' ? 'asc' : 'desc');
    } else {
      this.sortKey.set(key);
      this.sortDirection.set(key === 'label' ? 'asc' : 'desc');
    }
  }

  protected sortIndicator(key: MultiYearSortKey): string {
    if (this.sortKey() !== key) return '';
    return this.sortDirection() === 'desc' ? '↓' : '↑';
  }

  protected isProjectSelected(key: string): boolean {
    return this.activeSelectedKeys().includes(key);
  }

  protected toggleProjectSelection(key: string): void {
    const current = this.activeSelectedKeys();
    if (current.includes(key)) {
      this.selectedProjectKeys.set(current.filter((k) => k !== key));
      this.selectionLimitNotice.set(false);
      return;
    }
    if (current.length >= MAX_COMPARED_PROJECTS) {
      this.selectionLimitNotice.set(true);
      return;
    }
    this.selectedProjectKeys.set([...current, key]);
    this.selectionLimitNotice.set(false);
  }

  protected removeProjectFromSelection(key: string): void {
    this.selectedProjectKeys.set(
      this.activeSelectedKeys().filter((k) => k !== key)
    );
    this.selectionLimitNotice.set(false);
  }

  protected selectTop5(): void {
    const topKeys = this.overview()
      .rows.slice(0, AUTO_TOP_COMPARED_COUNT)
      .map((r) => r.key);
    this.selectedProjectKeys.set(topKeys);
    this.selectionLimitNotice.set(false);
  }

  protected clearSelection(): void {
    this.selectedProjectKeys.set([]);
    this.selectionLimitNotice.set(false);
  }

  protected toggleExpand(key: string): void {
    this.expandedProjectKey.set(this.expandedProjectKey() === key ? null : key);
  }

  protected getSeriesColor(index: number): string {
    return SERIES_PALETTE[index % SERIES_PALETTE.length];
  }

  protected getCategoryBadge(category: ActivityCategory): {
    label: string;
    cls: string;
  } {
    return CATEGORY_BADGE_MAP[category];
  }

  protected getLifecycleLabel(status: MultiYearProjectRow['lifecycleStatus']): string {
    switch (status) {
      case 'active':
        return 'En cours';
      case 'new':
        return 'Nouveau';
      case 'completed':
        return 'Terminé';
    }
  }

  protected formatPct(value: number): string {
    if (value <= 0) return '';
    return `${value.toFixed(1).replace('.', ',')} %`;
  }

  protected formatEvolution(row: MultiYearProjectRow): string {
    if (row.evolutionPct === null) return '—';
    const sign = row.evolutionPct > 0 ? '+' : '';
    return `${sign}${row.evolutionPct.toFixed(1).replace('.', ',')} %`;
  }

  protected evolutionTitle(row: MultiYearProjectRow): string {
    if (!row.evolutionYears) return 'Évolution non calculable (1 seule année active)';
    return `Variation ${row.evolutionYears[0]} → ${row.evolutionYears[1]}`;
  }

  protected cellIntensity(row: MultiYearProjectRow, year: number): number {
    const val = row.daysByYear[year] ?? 0;
    if (val <= 0 || row.peakDays <= 0) return 0;
    return Math.min(1, Math.max(0.12, val / row.peakDays));
  }

  protected formatYearAxisLabel(cov: YearCoverageInfo): string {
    return cov.isPartial
      ? `${cov.year} (M${cov.minMonth}–M${cov.maxMonth})`
      : String(cov.year);
  }

  protected yearSortKey(year: number): MultiYearSortKey {
    return `year:${year}`;
  }

  protected truncateLabel(label: string, maxLen: number): string {
    if (label.length <= maxLen) return label;
    return `${label.slice(0, maxLen - 1)}…`;
  }
}
