import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import {
  buildActivityDrilldown,
  buildDimensionComparison,
  resolveDistinctSecondaryDimension,
} from '../../core/aggregators';
import {
  ComparisonPrimaryDimension,
  ComparisonRow,
  ComparisonScale,
  ComparisonScopeLimit,
  ComparisonSecondaryDimension,
  DrilldownChildItem,
  DrilldownColorBy,
  DrilldownEntryDimension,
  DrilldownLevel,
  ExplorerFilters,
  ExplorerMode,
} from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import {
  MONTH_FULL_LABELS,
  MONTH_SHORT_LABELS,
  formatDays,
  formatDaysFixed,
  formatEtp,
} from '../../core/utils/format.utils';
import { createBarLabelsPlugin } from '../../shared/chart-canvas/bar-labels.plugin';
import { ChartCanvasComponent } from '../../shared/chart-canvas/chart-canvas.component';

type DrillSortKey =
  | 'value'
  | 'totalDays'
  | 'shareOfNodePct'
  | 'buildSharePct'
  | 'externalSharePct'
  | 'distinctResourcesCount';

type SortDirection = 'asc' | 'desc';

interface DimensionOption<T extends string> {
  value: T;
  label: string;
}

const PRIMARY_DIMENSIONS: readonly DimensionOption<ComparisonPrimaryDimension>[] = [
  { value: 'activiteRacine', label: 'Activité racine' },
  { value: 'chantier', label: 'Chantier' },
  { value: 'parentDirect', label: 'Parent direct' },
  { value: 'site', label: 'Site' },
  { value: 'unite', label: 'Unité' },
  { value: 'ressource', label: 'Ressource' },
];

const SECONDARY_DIMENSIONS: readonly DimensionOption<ComparisonSecondaryDimension>[] = [
  { value: 'typeActivite', label: "Type d'activité" },
  { value: 'typeRessource', label: 'Interne / Externe' },
  { value: 'site', label: 'Site' },
  { value: 'unite', label: 'Unité' },
  { value: 'mois', label: 'Mois' },
  { value: 'chantier', label: 'Chantier' },
];

const LEVEL_LABELS: Record<DrilldownLevel, string> = {
  chantier: 'Chantier',
  activiteRacine: 'Activité racine',
  parentDirect: 'Parent direct',
  contribution: 'Contribution',
  tache: 'Tâche',
  ressource: 'Ressource',
};

const LEVEL_PLURAL_LABELS: Record<DrilldownLevel, string> = {
  chantier: 'Chantiers',
  activiteRacine: 'Activités racines',
  parentDirect: 'Parents directs',
  contribution: 'Contributions',
  tache: 'Tâches',
  ressource: 'Ressources',
};

const CATEGORY_COLORS: Record<string, string> = {
  lot: '#0284c7',
  evolution: '#7c3aed',
  maintenance: '#d97706',
  recurrente: '#64748b',
  nonProductive: '#cbd5e1',
};

const RESOURCE_TYPE_COLORS: Record<string, string> = {
  Interne: '#0f766e',
  Externe: '#2563eb',
};

const QUALITATIVE_PALETTE: readonly string[] = [
  '#1d4ed8',
  '#0f766e',
  '#7c3aed',
  '#d97706',
  '#db2777',
  '#0284c7',
  '#16a34a',
  '#ea580c',
  '#4f46e5',
  '#0d9488',
  '#9333ea',
  '#ca8a04',
];

const OTHER_COLOR = '#94a3b8';

const FR_COLLATOR = new Intl.Collator('fr', {
  numeric: true,
  sensitivity: 'base',
});

function truncateLabel(text: string, maxLen = 36): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

function isPrimaryDimension(v: string | null): v is ComparisonPrimaryDimension {
  return PRIMARY_DIMENSIONS.some((d) => d.value === v);
}

function isSecondaryDimension(
  v: string | null
): v is ComparisonSecondaryDimension {
  return SECONDARY_DIMENSIONS.some((d) => d.value === v);
}

function parsePathParam(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.every((item) => typeof item === 'string' && item.length > 0)
    ) {
      return parsed;
    }
  } catch {
    // Ignore malformed JSON path param
  }
  return null;
}

@Component({
  selector: 'app-activity-explorer',
  standalone: true,
  imports: [ChartCanvasComponent, RouterLink],
  templateUrl: './activity-explorer.component.html',
  styleUrl: './activity-explorer.component.css',
})
export class ActivityExplorerComponent {
  private readonly store = inject(TimesheetStore);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  private isHydratingFromRoute = false;
  private lastSyncedQuerySignature = '';

  // Filtres communs alignés sur Dashboard Pilotage
  protected readonly moisFilter = signal<number | null>(null);
  protected readonly siteFilter = signal<string>('ALL');
  protected readonly typeFilter = signal<string>('ALL');
  protected readonly statutMode = signal<'ALL' | 'CONSOLIDATED'>('ALL');
  protected readonly excludeNonProductive = signal<boolean>(true);

  // Mode actif
  protected readonly mode = signal<ExplorerMode>('drilldown');

  // État Mode 1 — Décomposition (Drill-down)
  protected readonly entryDimension =
    signal<DrilldownEntryDimension>('activiteRacine');
  protected readonly drillPath = signal<string[]>([]);
  protected readonly colorBy = signal<DrilldownColorBy>('category');
  protected readonly drillChartLimit = signal<number>(15);
  protected readonly drillSortKey = signal<DrillSortKey>('totalDays');
  protected readonly drillSortDir = signal<SortDirection>('desc');
  protected readonly drillSortAnnouncement = signal<string>('');

  // État Mode 2 — Comparaison croisée
  protected readonly primaryDimension =
    signal<ComparisonPrimaryDimension>('activiteRacine');
  protected readonly secondaryDimension =
    signal<ComparisonSecondaryDimension>('typeActivite');
  protected readonly scopeLimit = signal<ComparisonScopeLimit>('top10');
  protected readonly selectedPrimaryValues = signal<string[]>([]);
  protected readonly primarySearch = signal<string>('');
  protected readonly selectionPanelOpen = signal<boolean>(false);
  protected readonly scale = signal<ComparisonScale>('days');
  protected readonly heatmapSortKey = signal<string>('__total__');
  protected readonly heatmapSortDir = signal<SortDirection>('desc');
  protected readonly heatmapSortAnnouncement = signal<string>('');

  protected readonly primaryDimensions = PRIMARY_DIMENSIONS;
  protected readonly secondaryDimensions = SECONDARY_DIMENSIONS;
  protected readonly monthFullLabels = MONTH_FULL_LABELS;
  protected readonly formatDays = formatDays;
  protected readonly formatDaysFixed = formatDaysFixed;
  protected readonly formatEtp = formatEtp;

  protected readonly filters = computed<ExplorerFilters>(() => ({
    mois: this.moisFilter(),
    site: this.siteFilter(),
    typeRessource: this.typeFilter(),
    statutMode: this.statutMode(),
    excludeNonProductive: this.excludeNonProductive(),
  }));

  protected readonly drilldown = computed(() =>
    buildActivityDrilldown(
      this.store.scopedEntries(),
      this.filters(),
      this.drillPath(),
      this.entryDimension()
    )
  );

  protected readonly comparison = computed(() =>
    buildDimensionComparison(this.store.scopedEntries(), this.filters(), {
      primaryDimension: this.primaryDimension(),
      secondaryDimension: this.secondaryDimension(),
      scopeLimit: this.scopeLimit(),
      selectedPrimaryValues: this.selectedPrimaryValues(),
    })
  );

  protected readonly availableMonths = computed(
    () => this.drilldown().availableMonths
  );
  protected readonly availableSites = computed(
    () => this.drilldown().availableSites
  );
  protected readonly availableResourceTypes = computed(
    () => this.drilldown().availableResourceTypes
  );

  protected readonly rootBreadcrumbLabel = computed(() =>
    this.entryDimension() === 'chantier'
      ? 'Tous les chantiers'
      : 'Toutes les activités'
  );

  protected readonly currentNodeTitle = computed(() => {
    const path = this.drilldown().path;
    return path.length > 0
      ? path[path.length - 1].value
      : this.rootBreadcrumbLabel();
  });

  protected readonly childLevelLabel = computed(() => {
    const lvl = this.drilldown().childLevel;
    return lvl ? LEVEL_LABELS[lvl] : 'Détail';
  });

  protected readonly childLevelPluralLabel = computed(() => {
    const lvl = this.drilldown().childLevel;
    return lvl ? LEVEL_PLURAL_LABELS[lvl] : 'Éléments';
  });

  protected readonly primaryDimensionLabel = computed(
    () =>
      PRIMARY_DIMENSIONS.find((d) => d.value === this.primaryDimension())
        ?.label ?? ''
  );

  protected readonly secondaryDimensionLabel = computed(
    () =>
      SECONDARY_DIMENSIONS.find((d) => d.value === this.secondaryDimension())
        ?.label ?? ''
  );

  // Enfants visibles dans le graphique barres horizontales (plafonné pour la lisibilité)
  protected readonly visibleDrillChildren = computed(() => {
    const children = this.drilldown().children;
    const limit = this.drillChartLimit();
    return limit > 0 ? children.slice(0, limit) : children;
  });

  protected readonly hiddenDrillChildrenCount = computed(() =>
    Math.max(
      0,
      this.drilldown().children.length - this.visibleDrillChildren().length
    )
  );

  protected readonly drillChartHeight = computed(() => {
    const count = this.visibleDrillChildren().length;
    return Math.max(260, Math.min(620, count * 30 + 80));
  });

  // Tableau détaillé trié en mode Décomposition
  protected readonly sortedDrillChildren = computed<DrilldownChildItem[]>(() => {
    const list = [...this.drilldown().children];
    const key = this.drillSortKey();
    const factor = this.drillSortDir() === 'asc' ? 1 : -1;

    return list.sort((a, b) => {
      if (key === 'value') {
        return factor * FR_COLLATOR.compare(a.value, b.value);
      }
      const diff = a[key] - b[key];
      if (diff !== 0) return factor * diff;
      return FR_COLLATOR.compare(a.value, b.value);
    });
  });

  // Graphique barres horizontales empilées en mode Décomposition
  protected readonly drillChildrenChart = computed<ChartConfiguration>(() => {
    const items = this.visibleDrillChildren();
    const colorMode = this.colorBy();
    const includeNp = !this.excludeNonProductive();

    const datasets =
      colorMode === 'category'
        ? [
            {
              label: 'Lot',
              data: items.map((i) => i.byCategory.lot),
              backgroundColor: CATEGORY_COLORS['lot'],
            },
            {
              label: 'Évolution',
              data: items.map((i) => i.byCategory.evolution),
              backgroundColor: CATEGORY_COLORS['evolution'],
            },
            {
              label: 'Maintenance',
              data: items.map((i) => i.byCategory.maintenance),
              backgroundColor: CATEGORY_COLORS['maintenance'],
            },
            {
              label: 'Récurrent',
              data: items.map((i) => i.byCategory.recurrente),
              backgroundColor: CATEGORY_COLORS['recurrente'],
            },
            ...(includeNp
              ? [
                  {
                    label: 'Non productif',
                    data: items.map((i) => i.byCategory.nonProductive),
                    backgroundColor: CATEGORY_COLORS['nonProductive'],
                  },
                ]
              : []),
          ]
        : [
            {
              label: 'Interne',
              data: items.map((i) => i.interneDays),
              backgroundColor: RESOURCE_TYPE_COLORS['Interne'],
            },
            {
              label: 'Externe (ESN)',
              data: items.map((i) => i.externeDays),
              backgroundColor: RESOURCE_TYPE_COLORS['Externe'],
            },
          ];

    return {
      type: 'bar',
      data: {
        labels: items.map((i) => truncateLabel(i.value, 34)),
        datasets,
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { right: 58 },
        },
        onHover: (event, elements) => {
          const target = event.native?.target as HTMLCanvasElement | null;
          if (!target) return;
          const idx = elements[0]?.index;
          const item = idx !== undefined ? items[idx] : undefined;
          target.style.cursor = item?.canDrillFurther ? 'pointer' : 'default';
        },
        onClick: (_event, elements) => {
          const idx = elements[0]?.index;
          if (idx === undefined) return;
          const item = items[idx];
          if (item?.canDrillFurther) {
            this.drillInto(item.value);
          }
        },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            mode: 'index',
            intersect: false,
            callbacks: {
              title: (ctx) => {
                const idx = ctx[0]?.dataIndex ?? 0;
                return items[idx]?.value ?? '';
              },
              afterBody: (ctx) => {
                const idx = ctx[0]?.dataIndex ?? 0;
                const item = items[idx];
                if (!item) return '';
                const lines = [
                  `Total : ${formatDaysFixed(item.totalDays)} j (${item.shareOfNodePct} %)`,
                ];
                if (item.canDrillFurther) {
                  lines.push('Cliquer pour descendre ↘');
                }
                return lines;
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            title: { display: true, text: 'Jours' },
          },
          y: { stacked: true },
        },
      },
      plugins: [createBarLabelsPlugin({ mode: 'stackedTotal' })],
    };
  });

  // Graphique d'évolution mensuelle du nœud courant
  protected readonly drillMonthlyChart = computed<ChartConfiguration>(() => {
    const colorMode = this.colorBy();
    if (colorMode === 'resourceType') {
      const s = this.drilldown().monthlyInternalExternal;
      return {
        type: 'bar',
        data: {
          labels: s.months.map((m) => MONTH_SHORT_LABELS[m]),
          datasets: [
            {
              label: 'Interne',
              data: s.interne,
              backgroundColor: RESOURCE_TYPE_COLORS['Interne'],
            },
            {
              label: 'Externe (ESN)',
              data: s.externe,
              backgroundColor: RESOURCE_TYPE_COLORS['Externe'],
            },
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
    }

    const s = this.drilldown().monthlyByCategory;
    const datasets = [
      { label: 'Lot', data: s.lot, backgroundColor: CATEGORY_COLORS['lot'] },
      {
        label: 'Évolution',
        data: s.evolution,
        backgroundColor: CATEGORY_COLORS['evolution'],
      },
      {
        label: 'Maintenance',
        data: s.maintenance,
        backgroundColor: CATEGORY_COLORS['maintenance'],
      },
      {
        label: 'Récurrent',
        data: s.recurrente,
        backgroundColor: CATEGORY_COLORS['recurrente'],
      },
    ];
    if (!this.excludeNonProductive()) {
      datasets.push({
        label: 'Non productif',
        data: s.nonProductive,
        backgroundColor: CATEGORY_COLORS['nonProductive'],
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

  // Lignes triées pour la Heatmap et le graphique comparatif
  protected readonly sortedComparisonRows = computed<ComparisonRow[]>(() => {
    const res = this.comparison();
    const list = [...res.rows];
    const key = this.heatmapSortKey();
    const factor = this.heatmapSortDir() === 'asc' ? 1 : -1;
    const isPct = this.scale() === 'pct';

    return list.sort((a, b) => {
      if (key === '__label__') {
        return factor * FR_COLLATOR.compare(a.value, b.value);
      }
      if (key === '__total__') {
        const diff = a.totalDays - b.totalDays;
        return diff !== 0 ? factor * diff : FR_COLLATOR.compare(a.value, b.value);
      }
      const va = isPct ? (a.cellsPct[key] ?? 0) : (a.cellsDays[key] ?? 0);
      const vb = isPct ? (b.cellsPct[key] ?? 0) : (b.cellsDays[key] ?? 0);
      const diff = va - vb;
      return diff !== 0 ? factor * diff : FR_COLLATOR.compare(a.value, b.value);
    });
  });

  protected readonly comparisonChartHeight = computed(() => {
    const count = this.sortedComparisonRows().length;
    return Math.max(260, Math.min(640, count * 32 + 80));
  });

  protected readonly filteredAvailablePrimary = computed(() => {
    const needle = this.primarySearch().trim().toLowerCase();
    const all = this.comparison().availablePrimaryValues;
    if (!needle) return all;
    return all.filter((item) => item.value.toLowerCase().includes(needle));
  });

  protected readonly selectedPrimarySet = computed(
    () => new Set(this.selectedPrimaryValues())
  );

  // Graphique barres empilées en mode Comparaison croisée
  protected readonly comparisonChart = computed<ChartConfiguration>(() => {
    const res = this.comparison();
    const rows = this.sortedComparisonRows();
    const isPct = this.scale() === 'pct';
    const secDim = res.secondaryDimension;

    const datasets = res.columns.map((col, idx) => ({
      label: col.label,
      data: rows.map((row) =>
        isPct ? (row.cellsPct[col.key] ?? 0) : (row.cellsDays[col.key] ?? 0)
      ),
      backgroundColor: this.colorForColumn(secDim, col.key, idx, col.isOther),
    }));

    return {
      type: 'bar',
      data: {
        labels: rows.map((r) => truncateLabel(r.value, 34)),
        datasets,
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        ...(isPct ? {} : { layout: { padding: { right: 58 } } }),
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            mode: 'index',
            intersect: false,
            callbacks: {
              title: (ctx) => {
                const idx = ctx[0]?.dataIndex ?? 0;
                return rows[idx]?.value ?? '';
              },
              label: (ctx) => {
                const rowIdx = ctx.dataIndex;
                const col = res.columns[ctx.datasetIndex];
                const row = rows[rowIdx];
                if (!row || !col) return '';
                const d = row.cellsDays[col.key] ?? 0;
                const p = row.cellsPct[col.key] ?? 0;
                if (d === 0 && p === 0) return '';
                return isPct
                  ? ` ${col.label} : ${p} % (${formatDaysFixed(d)} j)`
                  : ` ${col.label} : ${formatDaysFixed(d)} j (${p} %)`;
              },
              afterBody: (ctx) => {
                const idx = ctx[0]?.dataIndex ?? 0;
                const row = rows[idx];
                return row
                  ? `Total : ${formatDaysFixed(row.totalDays)} j (${row.shareOfTotalPct} %)`
                  : '';
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            ...(isPct ? { min: 0, max: 100 } : {}),
            title: { display: true, text: isPct ? 'Part (%)' : 'Jours' },
          },
          y: { stacked: true },
        },
      },
      plugins: [
        createBarLabelsPlugin({
          mode: isPct ? 'percent' : 'stackedTotal',
        }),
      ],
    };
  });

  protected readonly hasAnyDecomposableRow = computed(() =>
    this.comparison().rows.some((r) => r.canDecompose)
  );

  constructor() {
    if (this.route) {
      this.hydrateFromQueryParams(this.route.snapshot.queryParamMap);
      this.route.queryParamMap
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((params) => {
          this.hydrateFromQueryParams(params);
        });
    }

    // Réinitialise le filtre mois si le mois sélectionné n'existe plus après changement d'année/unité
    effect(() => {
      const available = this.availableMonths();
      const selected = this.moisFilter();
      if (
        selected !== null &&
        available.length > 0 &&
        !available.includes(selected)
      ) {
        this.moisFilter.set(null);
      }
    });

    // Synchronise l'état de l'explorateur dans l'URL (replaceUrl) sans boucle
    effect(() => {
      const queryParams = this.buildCurrentQueryParams();
      if (this.isHydratingFromRoute || !this.router || !this.route) {
        return;
      }
      const sig = JSON.stringify(queryParams);
      if (sig === this.lastSyncedQuerySignature) {
        return;
      }
      this.lastSyncedQuerySignature = sig;
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams,
        replaceUrl: true,
      });
    });
  }

  private hydrateFromQueryParams(params: ParamMap): void {
    this.isHydratingFromRoute = true;
    try {
      const moisRaw = params.get('mois');
      if (moisRaw !== null) {
        const parsedMois = Number(moisRaw);
        this.moisFilter.set(
          Number.isInteger(parsedMois) && parsedMois >= 1 && parsedMois <= 12
            ? parsedMois
            : null
        );
      }

      const siteRaw = params.get('site');
      if (siteRaw !== null) {
        this.siteFilter.set(siteRaw || 'ALL');
      }

      const typeRaw = params.get('type');
      if (typeRaw !== null) {
        this.typeFilter.set(typeRaw || 'ALL');
      }

      const statutRaw = params.get('statut');
      if (statutRaw !== null) {
        this.statutMode.set(statutRaw === 'CONSOLIDATED' ? 'CONSOLIDATED' : 'ALL');
      }

      const excludeNpRaw = params.get('excludeNp');
      if (excludeNpRaw !== null) {
        this.excludeNonProductive.set(excludeNpRaw !== '0');
      }

      const modeRaw = params.get('mode');
      if (modeRaw === 'compare' || modeRaw === 'drilldown') {
        this.mode.set(modeRaw);
      }

      const dimRaw = params.get('dim');
      if (dimRaw === 'chantier' || dimRaw === 'activiteRacine') {
        this.entryDimension.set(dimRaw);
      }

      const pathParsed = parsePathParam(params.get('path'));
      const valRaw = params.get('val');
      if (pathParsed) {
        this.drillPath.set(pathParsed);
      } else if (valRaw) {
        this.drillPath.set([valRaw]);
      } else if (params.has('dim') && !params.has('val') && !params.has('path')) {
        this.drillPath.set([]);
      }

      const rowDimRaw = params.get('rowDim');
      const colDimRaw = params.get('colDim');
      if (isPrimaryDimension(rowDimRaw)) {
        this.primaryDimension.set(rowDimRaw);
      }
      if (isSecondaryDimension(colDimRaw)) {
        this.secondaryDimension.set(
          resolveDistinctSecondaryDimension(this.primaryDimension(), colDimRaw)
        );
      } else {
        this.secondaryDimension.set(
          resolveDistinctSecondaryDimension(
            this.primaryDimension(),
            this.secondaryDimension()
          )
        );
      }

      const scaleRaw = params.get('scale');
      if (scaleRaw === 'days' || scaleRaw === 'pct') {
        this.scale.set(scaleRaw);
      }

      this.lastSyncedQuerySignature = JSON.stringify(
        this.buildCurrentQueryParams()
      );
    } finally {
      this.isHydratingFromRoute = false;
    }
  }

  private buildCurrentQueryParams(): Record<string, string | number | null> {
    const params: Record<string, string | number | null> = {
      mode: this.mode(),
      excludeNp: this.excludeNonProductive() ? '1' : '0',
    };

    const mois = this.moisFilter();
    if (mois !== null) params['mois'] = mois;
    if (this.siteFilter() !== 'ALL') params['site'] = this.siteFilter();
    if (this.typeFilter() !== 'ALL') params['type'] = this.typeFilter();
    if (this.statutMode() !== 'ALL') params['statut'] = this.statutMode();

    if (this.mode() === 'drilldown') {
      params['dim'] = this.entryDimension();
      const path = this.drillPath();
      if (path.length === 1) {
        params['val'] = path[0];
      } else if (path.length > 1) {
        params['path'] = JSON.stringify(path);
      }
    } else {
      params['rowDim'] = this.primaryDimension();
      params['colDim'] = this.secondaryDimension();
      params['scale'] = this.scale();
    }

    return params;
  }

  private colorForColumn(
    secDim: ComparisonSecondaryDimension,
    key: string,
    idx: number,
    isOther?: boolean
  ): string {
    if (isOther) return OTHER_COLOR;
    if (secDim === 'typeActivite') {
      return CATEGORY_COLORS[key] ?? OTHER_COLOR;
    }
    if (secDim === 'typeRessource') {
      return RESOURCE_TYPE_COLORS[key] ?? OTHER_COLOR;
    }
    return QUALITATIVE_PALETTE[idx % QUALITATIVE_PALETTE.length];
  }

  // Gestion filtres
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

  protected onExcludeNonProductiveChange(event: Event): void {
    this.excludeNonProductive.set((event.target as HTMLInputElement).checked);
  }

  // Gestion onglets de mode (conforme au guide tabs : flèches + aria-selected)
  protected setMode(target: ExplorerMode): void {
    this.mode.set(target);
  }

  protected onTabKeydown(event: KeyboardEvent): void {
    if (
      event.key === 'ArrowRight' ||
      event.key === 'ArrowLeft' ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      event.preventDefault();
      const next: ExplorerMode =
        event.key === 'Home'
          ? 'drilldown'
          : event.key === 'End'
            ? 'compare'
            : this.mode() === 'drilldown'
              ? 'compare'
              : 'drilldown';
      this.mode.set(next);
      const nextId = next === 'drilldown' ? 'tab-drilldown' : 'tab-compare';
      document.getElementById(nextId)?.focus();
    }
  }

  // Actions Mode 1 — Décomposition
  protected setEntryDimension(dim: DrilldownEntryDimension): void {
    if (this.entryDimension() === dim) return;
    this.entryDimension.set(dim);
    this.drillPath.set([]);
  }

  protected drillInto(value: string): void {
    if (!this.drilldown().childLevel) return;
    this.drillPath.update((prev) => [...prev, value]);
  }

  protected navigateBreadcrumb(index: number): void {
    if (index < 0) {
      this.drillPath.set([]);
    } else {
      this.drillPath.update((prev) => prev.slice(0, index + 1));
    }
  }

  protected setColorBy(mode: DrilldownColorBy): void {
    this.colorBy.set(mode);
  }

  protected onDrillChartLimitChange(event: Event): void {
    this.drillChartLimit.set(Number((event.target as HTMLSelectElement).value));
  }

  protected getDrillAriaSort(
    key: DrillSortKey
  ): 'ascending' | 'descending' | null {
    if (this.drillSortKey() !== key) return null;
    return this.drillSortDir() === 'asc' ? 'ascending' : 'descending';
  }

  protected toggleDrillSort(key: DrillSortKey, label: string): void {
    if (this.drillSortKey() === key) {
      this.drillSortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.drillSortKey.set(key);
      this.drillSortDir.set(key === 'value' ? 'asc' : 'desc');
    }
    const dirLabel =
      this.drillSortDir() === 'asc' ? 'croissant' : 'décroissant';
    this.drillSortAnnouncement.set(
      `Trié par ${label}, ordre ${dirLabel}, ${this.sortedDrillChildren().length} lignes`
    );
  }

  // Actions Mode 2 — Comparaison croisée
  protected onPrimaryDimensionChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (!isPrimaryDimension(val)) return;
    this.primaryDimension.set(val);
    this.selectedPrimaryValues.set([]);
    this.primarySearch.set('');
    this.heatmapSortKey.set('__total__');
    this.heatmapSortDir.set('desc');
    this.secondaryDimension.set(
      resolveDistinctSecondaryDimension(val, this.secondaryDimension())
    );
  }

  protected onSecondaryDimensionChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (!isSecondaryDimension(val)) return;
    this.secondaryDimension.set(
      resolveDistinctSecondaryDimension(this.primaryDimension(), val)
    );
    this.heatmapSortKey.set('__total__');
    this.heatmapSortDir.set('desc');
  }

  protected setScopeLimit(limit: ComparisonScopeLimit): void {
    this.scopeLimit.set(limit);
    this.selectedPrimaryValues.set([]);
  }

  protected setScale(target: ComparisonScale): void {
    this.scale.set(target);
  }

  protected toggleSelectionPanel(): void {
    this.selectionPanelOpen.update((v) => !v);
  }

  protected onPrimarySearchInput(event: Event): void {
    this.primarySearch.set((event.target as HTMLInputElement).value);
  }

  protected togglePrimaryValueSelection(value: string): void {
    this.selectedPrimaryValues.update((current) =>
      current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value]
    );
  }

  protected clearPrimarySelection(): void {
    this.selectedPrimaryValues.set([]);
  }

  protected getHeatmapAriaSort(
    key: string
  ): 'ascending' | 'descending' | null {
    if (this.heatmapSortKey() !== key) return null;
    return this.heatmapSortDir() === 'asc' ? 'ascending' : 'descending';
  }

  protected toggleHeatmapSort(key: string, label: string): void {
    if (this.heatmapSortKey() === key) {
      this.heatmapSortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.heatmapSortKey.set(key);
      this.heatmapSortDir.set(key === '__label__' ? 'asc' : 'desc');
    }
    const dirLabel =
      this.heatmapSortDir() === 'asc' ? 'croissant' : 'décroissant';
    this.heatmapSortAnnouncement.set(
      `Matrice triée par ${label}, ordre ${dirLabel}, ${this.sortedComparisonRows().length} lignes`
    );
  }

  protected getHeatIntensity(row: ComparisonRow, colKey: string): number {
    if (this.scale() === 'pct') {
      const pctVal = row.cellsPct[colKey] ?? 0;
      return pctVal > 0 ? Math.min(1, pctVal / 100) : 0;
    }
    const maxDays = this.comparison().maxCellDays;
    if (maxDays <= 0) return 0;
    const days = row.cellsDays[colKey] ?? 0;
    return days > 0 ? Math.min(1, days / maxDays) : 0;
  }

  protected formatHeatmapCell(row: ComparisonRow, colKey: string): string {
    const days = row.cellsDays[colKey] ?? 0;
    if (days <= 0) return '—';
    if (this.scale() === 'pct') {
      const pctVal = row.cellsPct[colKey] ?? 0;
      return `${pctVal.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
    }
    return formatDaysFixed(days);
  }

  protected getHeatmapCellTitle(
    row: ComparisonRow,
    colKey: string,
    colLabel: string
  ): string {
    const days = row.cellsDays[colKey] ?? 0;
    const pctVal = row.cellsPct[colKey] ?? 0;
    if (days <= 0) return `${row.value} × ${colLabel} : 0 j`;
    return `${row.value} × ${colLabel} : ${formatDaysFixed(days)} j (${pctVal} % de la ligne)`;
  }

  protected decomposeFromComparison(row: ComparisonRow): void {
    const dim = this.primaryDimension();
    if (dim !== 'activiteRacine' && dim !== 'chantier') return;
    this.entryDimension.set(dim);
    this.drillPath.set([row.value]);
    this.mode.set('drilldown');
  }
}
