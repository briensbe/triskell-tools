import {
  ActivityMixBreakdown,
  MonthlyCategorySeries,
  MonthlyInternalExternalSeries,
  TopConsumerItem,
} from '../../core/models';
import { MONTH_FULL_LABELS, formatDaysFixed } from '../../core/utils/format.utils';
import {
  ChartTableColumn,
  ChartTableRow,
  ChartTableRowAction,
} from './chart-data-table.component';

export interface ChartTableModel {
  columns: readonly ChartTableColumn[];
  rows: readonly ChartTableRow[];
  footerRow: ChartTableRow | null;
}

function formatCellDays(value: number): string {
  return value > 0 ? `${formatDaysFixed(value)} j` : '—';
}

function formatPct(part: number, total: number): string {
  if (total <= 0) return '0 %';
  const pct = Math.round((part / total) * 1000) / 10;
  return `${pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
}

export function buildMonthlyCategoryTable(
  series: MonthlyCategorySeries,
  excludeNonProductive = false
): ChartTableModel {
  const columns: ChartTableColumn[] = [
    { key: 'mois', label: 'Mois', align: 'left', isRowHeader: true },
    { key: 'lot', label: 'Lot', align: 'right' },
    { key: 'evolution', label: 'Évolution', align: 'right' },
    { key: 'maintenance', label: 'Maintenance', align: 'right' },
    { key: 'recurrente', label: 'Récurrent', align: 'right' },
  ];
  if (!excludeNonProductive) {
    columns.push({ key: 'nonProductive', label: 'Non productif', align: 'right' });
  }
  columns.push({ key: 'total', label: 'Total', align: 'right', isTotal: true });

  let sumLot = 0;
  let sumEvo = 0;
  let sumMaint = 0;
  let sumRec = 0;
  let sumNp = 0;

  const rows: ChartTableRow[] = series.months.map((m, idx) => {
    const lot = series.lot[idx] ?? 0;
    const evolution = series.evolution[idx] ?? 0;
    const maintenance = series.maintenance[idx] ?? 0;
    const recurrente = series.recurrente[idx] ?? 0;
    const nonProductive = excludeNonProductive ? 0 : (series.nonProductive[idx] ?? 0);
    const total = lot + evolution + maintenance + recurrente + nonProductive;

    sumLot += lot;
    sumEvo += evolution;
    sumMaint += maintenance;
    sumRec += recurrente;
    sumNp += nonProductive;

    return {
      id: `m-${m}`,
      cells: {
        mois: MONTH_FULL_LABELS[m] ?? `Mois ${m}`,
        lot: formatCellDays(lot),
        evolution: formatCellDays(evolution),
        maintenance: formatCellDays(maintenance),
        recurrente: formatCellDays(recurrente),
        nonProductive: formatCellDays(nonProductive),
        total: formatCellDays(total),
      },
    };
  });

  const grandTotal = sumLot + sumEvo + sumMaint + sumRec + sumNp;
  const footerRow: ChartTableRow | null =
    rows.length > 0
      ? {
          id: 'total',
          cells: {
            mois: 'Total',
            lot: formatCellDays(sumLot),
            evolution: formatCellDays(sumEvo),
            maintenance: formatCellDays(sumMaint),
            recurrente: formatCellDays(sumRec),
            nonProductive: formatCellDays(sumNp),
            total: formatCellDays(grandTotal),
          },
        }
      : null;

  return { columns, rows, footerRow };
}

export function buildActivityMixTable(
  mix: ActivityMixBreakdown,
  excludeNonProductive = false
): ChartTableModel {
  const columns: readonly ChartTableColumn[] = [
    { key: 'category', label: "Type d'activité", align: 'left', isRowHeader: true },
    { key: 'days', label: 'Jours', align: 'right' },
    { key: 'share', label: 'Part', align: 'right', isTotal: true },
  ];

  const entries: Array<{ id: string; label: string; value: number }> = [
    { id: 'lot', label: 'Lot (Build)', value: mix.lot },
    { id: 'evolution', label: 'Évolution (Build)', value: mix.evolution },
    { id: 'maintenance', label: 'Maintenance (Run)', value: mix.maintenance },
    { id: 'recurrente', label: 'Récurrent', value: mix.recurrente },
  ];
  if (!excludeNonProductive) {
    entries.push({ id: 'nonProductive', label: 'Non productif', value: mix.nonProductive });
  }

  const total = entries.reduce((acc, e) => acc + e.value, 0);

  const rows: ChartTableRow[] = entries.map((e) => ({
    id: e.id,
    cells: {
      category: e.label,
      days: formatCellDays(e.value),
      share: formatPct(e.value, total),
    },
  }));

  const footerRow: ChartTableRow = {
    id: 'total',
    cells: {
      category: 'Total',
      days: formatCellDays(total),
      share: total > 0 ? '100 %' : '0 %',
    },
  };

  return { columns, rows, footerRow };
}

export function buildTopConsumersTable(
  items: readonly TopConsumerItem[],
  dimensionLabel: string,
  buildRowAction?: (item: TopConsumerItem) => ChartTableRowAction | undefined
): ChartTableModel {
  const columns: readonly ChartTableColumn[] = [
    { key: 'rank', label: '#', align: 'right' },
    { key: 'label', label: dimensionLabel, align: 'left', isRowHeader: true },
    { key: 'days', label: 'Jours', align: 'right' },
    { key: 'share', label: 'Part', align: 'right', isTotal: true },
  ];

  let sumDays = 0;
  let sumShare = 0;

  const rows: ChartTableRow[] = items.map((item, idx) => {
    sumDays += item.days;
    sumShare += item.sharePct;
    const action = buildRowAction?.(item);
    return {
      id: `${idx}-${item.code || item.label}`,
      cells: {
        rank: String(idx + 1),
        label: item.label,
        days: formatCellDays(item.days),
        share: `${item.sharePct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`,
      },
      ...(action ? { action } : {}),
    };
  });

  const roundedShare = Math.min(100, Math.round(sumShare * 10) / 10);
  const footerRow: ChartTableRow | null =
    rows.length > 0
      ? {
          id: 'total',
          cells: {
            rank: '',
            label: `Total Top ${rows.length}`,
            days: formatCellDays(sumDays),
            share: `${roundedShare.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`,
          },
        }
      : null;

  return { columns, rows, footerRow };
}

export function buildInternalExternalTable(
  series: MonthlyInternalExternalSeries
): ChartTableModel {
  const columns: readonly ChartTableColumn[] = [
    { key: 'mois', label: 'Mois', align: 'left', isRowHeader: true },
    { key: 'interne', label: 'Interne', align: 'right' },
    { key: 'externe', label: 'Externe (ESN)', align: 'right' },
    { key: 'total', label: 'Total', align: 'right', isTotal: true },
    { key: 'externalShare', label: 'Part Externe', align: 'right' },
  ];

  let sumInterne = 0;
  let sumExterne = 0;

  const rows: ChartTableRow[] = series.months.map((m, idx) => {
    const interne = series.interne[idx] ?? 0;
    const externe = series.externe[idx] ?? 0;
    const total = interne + externe;

    sumInterne += interne;
    sumExterne += externe;

    return {
      id: `m-${m}`,
      cells: {
        mois: MONTH_FULL_LABELS[m] ?? `Mois ${m}`,
        interne: formatCellDays(interne),
        externe: formatCellDays(externe),
        total: formatCellDays(total),
        externalShare: formatPct(externe, total),
      },
    };
  });

  const grandTotal = sumInterne + sumExterne;
  const footerRow: ChartTableRow | null =
    rows.length > 0
      ? {
          id: 'total',
          cells: {
            mois: 'Total',
            interne: formatCellDays(sumInterne),
            externe: formatCellDays(sumExterne),
            total: formatCellDays(grandTotal),
            externalShare: formatPct(sumExterne, grandTotal),
          },
        }
      : null;

  return { columns, rows, footerRow };
}
