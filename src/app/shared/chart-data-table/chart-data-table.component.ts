import { Component, computed, input } from '@angular/core';

export interface ChartTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  isRowHeader?: boolean;
  isTotal?: boolean;
}

export interface ChartTableRow {
  id: string;
  cells: Record<string, string>;
}

@Component({
  selector: 'app-chart-data-table',
  standalone: true,
  templateUrl: './chart-data-table.component.html',
  styleUrl: './chart-data-table.component.css',
})
export class ChartDataTableComponent {
  readonly detailsId = input.required<string>();
  readonly caption = input.required<string>();
  readonly summaryLabel = input<string>('Données en tableau');
  readonly columns = input.required<readonly ChartTableColumn[]>();
  readonly rows = input.required<readonly ChartTableRow[]>();
  readonly footerRow = input<ChartTableRow | null>(null);
  readonly defaultOpen = input<boolean>(false);

  protected readonly captionId = computed(() => `${this.detailsId()}-caption`);
}
