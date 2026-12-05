import { Component, computed, inject, signal } from '@angular/core';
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

interface FlattenedRow {
  node: FeuilleTempsTreeNode;
  isExpanded: boolean;
  hasChildren: boolean;
  levelLabel: string;
}

@Component({
  selector: 'app-synthese-feuille-temps',
  standalone: true,
  templateUrl: './synthese-feuille-temps.component.html',
  styleUrl: './synthese-feuille-temps.component.css',
})
export class SyntheseFeuilleTempsComponent {
  private readonly store = inject(TimesheetStore);

  protected readonly statutFilter = signal<string>('ALL');
  protected readonly moisFilter = signal<number | null>(null);
  protected readonly searchFilter = signal<string>('');
  /** Ensemble des nœuds dépliés. Vide par défaut => tout est replié au niveau Unité. */
  protected readonly expandedIds = signal<Set<string>>(new Set());

  protected readonly monthFullLabels = MONTH_FULL_LABELS;
  protected readonly formatDays = formatDays;

  protected readonly result = computed(() =>
    buildFeuilleTemps(this.store.entries(), {
      statut: this.statutFilter(),
      mois: this.moisFilter(),
      search: this.searchFilter(),
    })
  );

  protected readonly visibleRows = computed<FlattenedRow[]>(() => {
    const expanded = this.expandedIds();
    const out: FlattenedRow[] = [];

    const visit = (nodes: readonly FeuilleTempsTreeNode[]): void => {
      for (const node of nodes) {
        const hasChildren = node.children.length > 0;
        const isExpanded = hasChildren && expanded.has(node.id);
        out.push({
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
    return out;
  });

  protected toggleNode(nodeId: string): void {
    const next = new Set(this.expandedIds());
    if (next.has(nodeId)) {
      next.delete(nodeId);
    } else {
      next.add(nodeId);
    }
    this.expandedIds.set(next);
  }

  protected expandAll(): void {
    const allIds = new Set<string>();
    const collect = (nodes: readonly FeuilleTempsTreeNode[]): void => {
      for (const node of nodes) {
        if (node.children.length > 0) {
          allIds.add(node.id);
          collect(node.children);
        }
      }
    };
    collect(this.result().roots);
    this.expandedIds.set(allIds);
  }

  protected collapseAll(): void {
    this.expandedIds.set(new Set());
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
