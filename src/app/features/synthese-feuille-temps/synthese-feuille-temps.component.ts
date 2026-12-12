import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { buildFeuilleTemps } from '../../core/aggregators';
import { FeuilleTempsLevel, FeuilleTempsTreeNode } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';
import { MONTH_FULL_LABELS, formatDays } from '../../core/utils/format.utils';

const LEVEL_LABELS: Record<FeuilleTempsLevel, string> = {
  unite: 'Unité',
  activiteRacine: 'Activité racine',
  parentDirect: 'Parent direct',
  contribution: 'Contribution',
  tache: 'Tâche',
  ressource: 'Ressource',
};

interface HierarchyLevelOption {
  depth: number;
  level: FeuilleTempsLevel;
  label: string;
}

const HIERARCHY_LEVELS: readonly HierarchyLevelOption[] = [
  { depth: 0, level: 'unite', label: 'Unité' },
  { depth: 1, level: 'activiteRacine', label: 'Activité racine' },
  { depth: 2, level: 'parentDirect', label: 'Parent' },
  { depth: 3, level: 'contribution', label: 'Contribution' },
  { depth: 4, level: 'tache', label: 'Tâche' },
  { depth: 5, level: 'ressource', label: 'Ressource' },
];

/** Hauteur fixe (px) d'une ligne du tableau pour la virtualisation verticale. */
const VIRTUAL_ROW_HEIGHT = 33;
/** Nombre de lignes rendues au-dessus et en dessous de la zone visible. */
const VIRTUAL_OVERSCAN = 15;
/** Seuil de lignes au-delà duquel la virtualisation verticale s'active. */
const VIRTUAL_THRESHOLD = 80;
/** Seuil d'entrées au-delà duquel le changement de niveau laisse peindre le spinner avant calcul. */
const ASYNC_EXPAND_ENTRIES_THRESHOLD = 500;

interface FlattenedRow {
  node: FeuilleTempsTreeNode;
  isExpanded: boolean;
  hasChildren: boolean;
  levelLabel: string;
}

@Component({
  selector: 'app-synthese-feuille-temps',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './synthese-feuille-temps.component.html',
  styleUrl: './synthese-feuille-temps.component.css',
})
export class SyntheseFeuilleTempsComponent implements OnDestroy {
  private readonly store = inject(TimesheetStore);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly scrollContainer = viewChild<ElementRef<HTMLDivElement>>('tableScroll');
  private pendingRafId: number | null = null;
  private scrollRafId: number | null = null;

  protected readonly statutFilter = signal<string>('ALL');
  protected readonly moisFilter = signal<number | null>(null);
  protected readonly searchFilter = signal<string>('');
  /** Profondeur cible affichée (0 = Unité replié par défaut, 5 = jusqu'à Ressource). */
  protected readonly targetDepth = signal<number>(0);
  /** Profondeur en cours d'application (affiche un spinner discret pendant le rendu). */
  protected readonly pendingDepth = signal<number | null>(null);
  /** Écarts manuels (nodeId -> déplié/replié) par rapport à targetDepth. */
  private readonly manualOverrides = signal<ReadonlyMap<string, boolean>>(new Map());

  private readonly scrollTop = signal<number>(0);
  private readonly viewportHeight = signal<number>(720);

  constructor() {
    const initialSearch = this.route?.snapshot.queryParamMap
      .get('search')
      ?.trim();
    if (initialSearch) {
      this.searchFilter.set(initialSearch);
    }

    effect(() => {
      const available = this.result().availableMonths;
      const selected = this.moisFilter();
      if (selected !== null && available.length > 0 && !available.includes(selected)) {
        this.moisFilter.set(null);
      }
    });
  }

  protected readonly hierarchyLevels = HIERARCHY_LEVELS;
  protected readonly monthFullLabels = MONTH_FULL_LABELS;
  protected readonly formatDays = formatDays;

  protected readonly result = computed(() =>
    buildFeuilleTemps(this.store.scopedEntries(), {
      statut: this.statutFilter(),
      mois: this.moisFilter(),
      search: this.searchFilter(),
    })
  );

  private readonly treeView = computed<{ rows: FlattenedRow[]; isCustom: boolean }>(() => {
    const targetDepth = this.targetDepth();
    const overrides = this.manualOverrides();
    const rows: FlattenedRow[] = [];
    let isCustom = false;

    const visit = (nodes: readonly FeuilleTempsTreeNode[]): void => {
      for (const node of nodes) {
        const hasChildren = node.children.length > 0;
        const defaultExpanded = hasChildren && node.depth < targetDepth;
        const hasOverride = hasChildren && overrides.has(node.id);
        const isExpanded = hasOverride ? Boolean(overrides.get(node.id)) : defaultExpanded;
        if (hasOverride && isExpanded !== defaultExpanded) {
          isCustom = true;
        }
        rows.push({
          node,
          isExpanded,
          hasChildren,
          levelLabel: LEVEL_LABELS[node.level],
        });
        if (isExpanded) {
          visit(node.children);
        }
      }
    };

    visit(this.result().roots);
    return { rows, isCustom };
  });

  protected readonly visibleRows = computed(() => this.treeView().rows);
  protected readonly isCustomExpanded = computed(() => this.treeView().isCustom);

  private readonly virtualWindow = computed(() => {
    const allRows = this.visibleRows();
    const total = allRows.length;
    if (total <= VIRTUAL_THRESHOLD) {
      return {
        rows: allRows,
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
      };
    }

    const maxScroll = Math.max(0, total * VIRTUAL_ROW_HEIGHT - this.viewportHeight());
    const clampedScrollTop = Math.min(this.scrollTop(), maxScroll);
    const start = Math.max(0, Math.floor(clampedScrollTop / VIRTUAL_ROW_HEIGHT) - VIRTUAL_OVERSCAN);
    const visibleCount = Math.ceil(this.viewportHeight() / VIRTUAL_ROW_HEIGHT);
    const end = Math.min(total, start + visibleCount + VIRTUAL_OVERSCAN * 2);

    return {
      rows: allRows.slice(start, end),
      topSpacerHeight: start * VIRTUAL_ROW_HEIGHT,
      bottomSpacerHeight: (total - end) * VIRTUAL_ROW_HEIGHT,
    };
  });

  protected readonly renderedRows = computed(() => this.virtualWindow().rows);
  protected readonly topSpacerHeight = computed(() => this.virtualWindow().topSpacerHeight);
  protected readonly bottomSpacerHeight = computed(() => this.virtualWindow().bottomSpacerHeight);

  ngOnDestroy(): void {
    if (this.pendingRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.pendingRafId);
    }
    if (this.scrollRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.scrollRafId);
    }
  }

  protected setTargetDepth(depth: number): void {
    if (this.pendingRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.pendingRafId);
      this.pendingRafId = null;
    }

    const applyDepth = (): void => {
      this.targetDepth.set(depth);
      this.manualOverrides.set(new Map());
      this.pendingDepth.set(null);
      this.resetScrollPosition();
    };

    if (
      this.store.scopedEntries().length > ASYNC_EXPAND_ENTRIES_THRESHOLD &&
      typeof requestAnimationFrame === 'function'
    ) {
      this.pendingDepth.set(depth);
      this.pendingRafId = requestAnimationFrame(() => {
        this.pendingRafId = null;
        applyDepth();
      });
    } else {
      applyDepth();
    }
  }

  protected onTableScroll(event: Event): void {
    const el = event.target as HTMLDivElement;
    if (this.scrollRafId !== null) return;
    if (typeof requestAnimationFrame === 'function') {
      this.scrollRafId = requestAnimationFrame(() => {
        this.scrollRafId = null;
        this.syncScrollMetrics(el);
      });
    } else {
      this.syncScrollMetrics(el);
    }
  }

  private syncScrollMetrics(el: HTMLDivElement): void {
    if (el.clientHeight > 0 && el.clientHeight !== this.viewportHeight()) {
      this.viewportHeight.set(el.clientHeight);
    }
    const nextTop = el.scrollTop;
    if (Math.abs(nextTop - this.scrollTop()) >= VIRTUAL_ROW_HEIGHT) {
      this.scrollTop.set(nextTop);
    } else if (nextTop === 0 && this.scrollTop() !== 0) {
      this.scrollTop.set(0);
    }
  }

  private resetScrollPosition(): void {
    this.scrollTop.set(0);
    const el = this.scrollContainer()?.nativeElement;
    if (el) {
      el.scrollTop = 0;
    }
  }

  protected toggleNode(node: FeuilleTempsTreeNode): void {
    if (node.children.length === 0) return;

    const defaultExpanded = node.depth < this.targetDepth();
    const overrides = this.manualOverrides();
    const currentExpanded = overrides.has(node.id)
      ? Boolean(overrides.get(node.id))
      : defaultExpanded;
    const nextExpanded = !currentExpanded;

    const next = new Map(overrides);
    if (nextExpanded === defaultExpanded) {
      next.delete(node.id);
    } else {
      next.set(node.id, nextExpanded);
    }
    this.manualOverrides.set(next);
  }

  protected onStatutChange(event: Event): void {
    this.statutFilter.set((event.target as HTMLSelectElement).value);
  }

  protected onMoisChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.moisFilter.set(val === 'ALL' ? null : Number(val));
  }

  protected onSearchInput(event: Event): void {
    this.searchFilter.set((event.target as HTMLInputElement).value);
  }
}
