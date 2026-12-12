import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface ChartTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  isRowHeader?: boolean;
  isTotal?: boolean;
}

export interface ChartTableRowAction {
  label: string;
  routerLink: readonly unknown[];
  queryParams?: Record<string, string | number | boolean | null | undefined>;
  title?: string;
}

export interface ChartTableRow {
  id: string;
  cells: Record<string, string>;
  action?: ChartTableRowAction;
}

@Component({
  selector: 'app-chart-data-table',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './chart-data-table.component.html',
  styleUrl: './chart-data-table.component.css',
})
export class ChartDataTableComponent {
  readonly detailsId = input.required<string>();
  readonly caption = input.required<string>();
  readonly summaryLabel = input<string>('Données en tableau');
  readonly actionColumnLabel = input<string>('Action');
  readonly columns = input.required<readonly ChartTableColumn[]>();
  readonly rows = input.required<readonly ChartTableRow[]>();
  readonly footerRow = input<ChartTableRow | null>(null);
  readonly defaultOpen = input<boolean>(false);

  protected readonly captionId = computed(() => `${this.detailsId()}-caption`);
  protected readonly hasRowActions = computed(() =>
    this.rows().some((row) => Boolean(row.action))
  );
}
