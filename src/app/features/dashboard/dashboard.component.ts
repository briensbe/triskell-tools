import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ChartConfiguration, LegendItem } from 'chart.js';
import { buildDashboardAnalytics } from '../../core/aggregators';
import { TopConsumersDimension } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import {
  MONTH_FULL_LABELS,
  MONTH_SHORT_LABELS,
  formatDays,
  formatDaysFixed,
  formatEtp,
} from '../../core/utils/format.utils';
import { ChartCanvasComponent } from '../../shared/chart-canvas/chart-canvas.component';
import { createBarLabelsPlugin } from '../../shared/chart-canvas/bar-labels.plugin';
import {
  createDoughnutLabelsPlugin,
  formatSharePct,
} from '../../shared/chart-canvas/doughnut-labels.plugin';
import { ChartDataTableComponent } from '../../shared/chart-data-table/chart-data-table.component';
import {
  buildActivityMixTable,
  buildInternalExternalTable,
  buildMonthlyCategoryTable,
  buildTopConsumersTable,
} from '../../shared/chart-data-table/chart-table.builders';

function truncateLabel(text: string, maxLen = 36): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [ChartCanvasComponent, ChartDataTableComponent, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent {
  private readonly store = inject(TimesheetStore);
  private readonly router = inject(Router);

  protected readonly moisFilter = signal<number | null>(null);
  protected readonly siteFilter = signal<string>('ALL');
  protected readonly typeFilter = signal<string>('ALL');
  protected readonly statutMode = signal<'ALL' | 'CONSOLIDATED'>('ALL');
  protected readonly topDimension = signal<TopConsumersDimension>('activiteRacine');
  protected readonly excludeNonProductive = signal<boolean>(true);
  protected readonly radarFilter = signal<'ALL' | 'UNCONSOLIDATED' | 'INCOMPLETE' | 'OVERBOOKED'>('ALL');

  protected readonly monthFullLabels = MONTH_FULL_LABELS;
  protected readonly formatDays = formatDays;
  protected readonly formatDaysFixed = formatDaysFixed;
  protected readonly formatEtp = formatEtp;

  protected readonly analytics = computed(() =>
    buildDashboardAnalytics(this.store.scopedEntries(), {
      mois: this.moisFilter(),
      site: this.siteFilter(),
      typeRessource: this.typeFilter(),
      statutMode: this.statutMode(),
      topDimension: this.topDimension(),
      excludeNonProductive: this.excludeNonProductive(),
    })
  );

  constructor() {
    effect(() => {
      const available = this.analytics().availableMonths;
      const selected = this.moisFilter();
      if (selected !== null && available.length > 0 && !available.includes(selected)) {
        this.moisFilter.set(null);
      }
    });
  }

  protected readonly monthlyActivityChart = computed<ChartConfiguration>(() => {
    const s = this.analytics().monthlyByCategory;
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
      plugins: [createBarLabelsPlugin({ mode: 'percent' })],
    };
  });

  protected readonly activityMixTotal = computed(() => {
    const m = this.analytics().activityMix;
    return (
      m.lot +
      m.evolution +
      m.maintenance +
      m.recurrente +
      (this.excludeNonProductive() ? 0 : m.nonProductive)
    );
  });

  protected readonly activityMixChart = computed<ChartConfiguration>(() => {
    const m = this.analytics().activityMix;
    const labels = [
      'Lot (Build)',
      'Évolution (Build)',
      'Maintenance (Run)',
      'Récurrent',
    ];
    const data = [m.lot, m.evolution, m.maintenance, m.recurrente];
    const backgroundColor = ['#0284c7', '#7c3aed', '#d97706', '#64748b'];

    if (!this.excludeNonProductive()) {
      labels.push('Non productif');
      data.push(m.nonProductive);
      backgroundColor.push('#cbd5e1');
    }

    return {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor,
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '56%',
        plugins: {
          legend: {
            position: 'right',
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 10,
              boxHeight: 10,
              padding: 14,
              color: '#162032',
              font: { size: 12 },
              generateLabels: (chart): LegendItem[] => {
                const ds = chart.data.datasets[0];
                const rawValues = ds?.data ?? [];
                const colors = Array.isArray(ds?.backgroundColor)
                  ? ds.backgroundColor
                  : [];
                const chartLabels = chart.data.labels ?? [];

                let visibleTotal = 0;
                for (let i = 0; i < rawValues.length; i++) {
                  const val = Number(rawValues[i] ?? 0);
                  if (chart.getDataVisibility(i) && val > 0) {
                    visibleTotal += val;
                  }
                }

                return chartLabels.map((lbl, i): LegendItem => {
                  const val = Number(rawValues[i] ?? 0);
                  const visible = chart.getDataVisibility(i);
                  const pctText =
                    visible && visibleTotal > 0
                      ? formatSharePct(val, visibleTotal)
                      : '—';
                  const color =
                    typeof colors[i] === 'string' ? colors[i] : '#64748b';
                  return {
                    text: `${String(lbl)} — ${pctText} (${formatDaysFixed(val)} j)`,
                    fillStyle: color,
                    strokeStyle: '#ffffff',
                    lineWidth: 1,
                    hidden: !visible,
                    index: i,
                  };
                });
              },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const val = Number(ctx.parsed ?? 0);
                const rawValues = ctx.dataset.data ?? [];
                let visibleTotal = 0;
                for (let i = 0; i < rawValues.length; i++) {
                  const itemVal = Number(rawValues[i] ?? 0);
                  if (ctx.chart.getDataVisibility(i) && itemVal > 0) {
                    visibleTotal += itemVal;
                  }
                }
                return ` ${ctx.label} : ${formatDaysFixed(val)} j (${formatSharePct(val, visibleTotal)})`;
              },
            },
          },
        },
      },
      plugins: [createDoughnutLabelsPlugin()],
    };
  });

  protected readonly topConsumersChart = computed<ChartConfiguration>(() => {
    const items = this.analytics().topConsumers;
    return {
      type: 'bar',
      data: {
        labels: items.map((i) => truncateLabel(i.label, 34)),
        datasets: [
          {
            label: 'Jours saisis',
            data: items.map((i) => i.days),
            backgroundColor: '#1d4ed8',
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        onHover: (event, elements) => {
          const target = event.native?.target as HTMLCanvasElement | null;
          if (target) {
            target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
          }
        },
        onClick: (_event, elements) => {
          const idx = elements[0]?.index;
          if (idx === undefined) return;
          const item = items[idx];
          if (!item) return;
          void this.router.navigate(['/explorateur-activites'], {
            queryParams: this.buildExplorerQueryParams(item.label),
          });
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (ctx) => {
                const idx = ctx[0]?.dataIndex ?? 0;
                return items[idx]?.label ?? '';
              },
              label: (ctx) => {
                const idx = ctx.dataIndex;
                const item = items[idx];
                return item
                  ? `${formatDaysFixed(item.days)} j (${item.sharePct} %)`
                  : '';
              },
              afterLabel: () => 'Cliquer pour décomposer ↗',
            },
          },
        },
        scales: {
          x: { title: { display: true, text: 'Jours' } },
        },
      },
      plugins: [createBarLabelsPlugin({ mode: 'value' })],
    };
  });

  protected readonly internalExternalChart = computed<ChartConfiguration>(() => {
    const s = this.analytics().monthlyInternalExternal;
    return {
      type: 'bar',
      data: {
        labels: s.months.map((m) => MONTH_SHORT_LABELS[m]),
        datasets: [
          { label: 'Interne', data: s.interne, backgroundColor: '#0f766e' },
          { label: 'Externe (ESN)', data: s.externe, backgroundColor: '#2563eb' },
        ],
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
      plugins: [createBarLabelsPlugin({ mode: 'percent' })],
    };
  });

  protected readonly monthlyActivityTable = computed(() =>
    buildMonthlyCategoryTable(
      this.analytics().monthlyByCategory,
      this.excludeNonProductive()
    )
  );

  protected readonly activityMixTable = computed(() =>
    buildActivityMixTable(
      this.analytics().activityMix,
      this.excludeNonProductive()
    )
  );

  protected readonly topConsumersTable = computed(() =>
    buildTopConsumersTable(
      this.analytics().topConsumers,
      this.topDimension() === 'activiteRacine' ? 'Activité racine' : 'Chantier',
      (item) => ({
        label: 'Explorer',
        routerLink: ['/explorateur-activites'],
        queryParams: this.buildExplorerQueryParams(item.label),
        title: `Décomposer « ${item.label} » dans l'Explorateur d'activités`,
      })
    )
  );

  protected readonly internalExternalTable = computed(() =>
    buildInternalExternalTable(this.analytics().monthlyInternalExternal)
  );

  protected readonly radarSummary = computed(() => {
    const { kpis, anomalies } = this.analytics();
    const resourcesCount = kpis.totalAnomalyAlerts;
    const unconsolidatedDays = kpis.unconsolidatedDays;
    const incompleteDays = kpis.incompleteDaysCount;
    const overbookedDays = kpis.overbookedDaysCount;
    const totalDayAnomalies = incompleteDays + overbookedDays;

    const unconsolidatedResources = anomalies.filter((r) => r.unconsolidatedDays > 0).length;
    const incompleteResources = anomalies.filter((r) => r.incompleteDaysCount > 0).length;
    const overbookedResources = anomalies.filter((r) => r.overbookedDaysCount > 0).length;

    const conformityPct =
      kpis.totalAllDays > 0
        ? Math.max(
            0,
            Math.min(100, Math.round(((kpis.totalAllDays - unconsolidatedDays) / kpis.totalAllDays) * 100))
          )
        : 100;

    const severity: 'ok' | 'warn' | 'alert' =
      resourcesCount === 0
        ? 'ok'
        : unconsolidatedDays > 10 || totalDayAnomalies > 10 || resourcesCount > 5
          ? 'alert'
          : 'warn';

    const weightSum = unconsolidatedDays + incompleteDays + overbookedDays;
    const unconsolidatedSharePct = weightSum > 0 ? Math.round((unconsolidatedDays / weightSum) * 100) : 0;
    const incompleteSharePct = weightSum > 0 ? Math.round((incompleteDays / weightSum) * 100) : 0;
    const overbookedSharePct =
      weightSum > 0 ? Math.max(0, 100 - unconsolidatedSharePct - incompleteSharePct) : 0;

    return {
      resourcesCount,
      unconsolidatedDays,
      incompleteDays,
      overbookedDays,
      totalDayAnomalies,
      unconsolidatedResources,
      incompleteResources,
      overbookedResources,
      conformityPct,
      severity,
      unconsolidatedSharePct,
      incompleteSharePct,
      overbookedSharePct,
    };
  });

  protected readonly filteredAnomalies = computed(() => {
    const rows = this.analytics().anomalies;
    switch (this.radarFilter()) {
      case 'UNCONSOLIDATED':
        return rows.filter((r) => r.unconsolidatedDays > 0);
      case 'INCOMPLETE':
        return rows.filter((r) => r.incompleteDaysCount > 0);
      case 'OVERBOOKED':
        return rows.filter((r) => r.overbookedDaysCount > 0);
      default:
        return rows;
    }
  });

  protected toggleRadarFilter(kind: 'UNCONSOLIDATED' | 'INCOMPLETE' | 'OVERBOOKED'): void {
    this.radarFilter.update((current) => (current === kind ? 'ALL' : kind));
  }

  protected onMoisChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.moisFilter.set(val === 'ALL' ? null : Number(val));
  }

  protected onSiteChange(event: Event): void {
    this.siteFilter.set((event.target as HTMLSelectElement).value);
  }

  protected onTypeChange(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value);
  }

  protected onStatutModeChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.statutMode.set(val === 'CONSOLIDATED' ? 'CONSOLIDATED' : 'ALL');
  }

  protected setTopDimension(dim: TopConsumersDimension): void {
    this.topDimension.set(dim);
  }

  protected onExcludeNonProductiveChange(event: Event): void {
    this.excludeNonProductive.set((event.target as HTMLInputElement).checked);
  }

  protected buildExplorerQueryParams(
    value?: string
  ): Record<string, string | number | null> {
    const params: Record<string, string | number | null> = {
      mode: 'drilldown',
      dim: this.topDimension(),
      excludeNp: this.excludeNonProductive() ? '1' : '0',
    };
    if (value !== undefined) {
      params['val'] = value;
    }
    const mois = this.moisFilter();
    if (mois !== null) {
      params['mois'] = mois;
    }
    const site = this.siteFilter();
    if (site !== 'ALL') {
      params['site'] = site;
    }
    const type = this.typeFilter();
    if (type !== 'ALL') {
      params['type'] = type;
    }
    const statut = this.statutMode();
    if (statut !== 'ALL') {
      params['statut'] = statut;
    }
    return params;
  }
}
