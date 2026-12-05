import { ArcElement, ChartType, Plugin } from 'chart.js';
import { formatDaysFixed } from '../../core/utils/format.utils';

export interface DoughnutLabelsOptions {
  /** Seuil minimal (en %) en dessous duquel le pourcentage n'est pas tracé sur la tranche. */
  minSlicePct?: number;
  /** Libellé affiché sous le total au centre quand toutes les tranches sont visibles. */
  centerLabel?: string;
  /** Libellé affiché sous le total au centre quand au moins une tranche est masquée. */
  centerFilteredLabel?: string;
}

const pctFormatter = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatSharePct(part: number, total: number): string {
  if (total <= 0 || part <= 0) return '0 %';
  const rounded = Math.round((part / total) * 1000) / 10;
  return `${pctFormatter.format(rounded)} %`;
}

export function pickContrastTextColor(hexColor: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hexColor.trim());
  if (!match) return '#ffffff';
  const hex = match[1];
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.6 ? '#162032' : '#ffffff';
}

export function createDoughnutLabelsPlugin(
  options: DoughnutLabelsOptions = {}
): Plugin<ChartType> {
  const minSlicePct = options.minSlicePct ?? 5;
  const centerLabel = options.centerLabel ?? 'Total';
  const centerFilteredLabel = options.centerFilteredLabel ?? 'Total affiché';

  return {
    id: 'doughnutLabels',
    afterDatasetsDraw(chart) {
      const dataset = chart.data.datasets[0];
      if (!dataset) return;

      const meta = chart.getDatasetMeta(0);
      if (!meta || meta.data.length === 0) return;

      const rawData = dataset.data;
      const bgColors = Array.isArray(dataset.backgroundColor)
        ? dataset.backgroundColor
        : [];

      let visibleTotal = 0;
      let hasHiddenSlice = false;

      for (let i = 0; i < rawData.length; i++) {
        const val = Number(rawData[i] ?? 0);
        if (chart.getDataVisibility(i)) {
          if (val > 0) visibleTotal += val;
        } else if (val > 0) {
          hasHiddenSlice = true;
        }
      }

      const { ctx } = chart;
      const fontFamily = "'Inter', 'Segoe UI', system-ui, sans-serif";

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let centerX: number | null = null;
      let centerY: number | null = null;
      let innerRadius = 0;

      // 1. Pourcentages directement sur chaque tranche suffisamment grande
      for (let i = 0; i < meta.data.length; i++) {
        const element = meta.data[i];
        if (!(element instanceof ArcElement)) continue;

        const props = element.getProps(
          ['x', 'y', 'innerRadius', 'outerRadius', 'startAngle', 'endAngle'],
          true
        );

        if (props.x === null || props.y === null) continue;

        if (centerX === null) {
          centerX = props.x;
          centerY = props.y;
          innerRadius = props.innerRadius;
        }

        if (!chart.getDataVisibility(i)) continue;

        const val = Number(rawData[i] ?? 0);
        if (val <= 0 || visibleTotal <= 0) continue;

        const pct = (val / visibleTotal) * 100;
        if (pct < minSlicePct) continue;

        const midAngle = (props.startAngle + props.endAngle) / 2;
        const midRadius = (props.innerRadius + props.outerRadius) / 2;
        const labelX = props.x + Math.cos(midAngle) * midRadius;
        const labelY = props.y + Math.sin(midAngle) * midRadius;

        const bg = typeof bgColors[i] === 'string' ? bgColors[i] : '#64748b';
        ctx.fillStyle = pickContrastTextColor(bg);
        ctx.font = `600 11.5px ${fontFamily}`;
        ctx.fillText(formatSharePct(val, visibleTotal), labelX, labelY);
      }

      // 2. Total au centre du donut
      if (centerX !== null && centerY !== null && innerRadius > 28) {
        const totalText = `${formatDaysFixed(visibleTotal)} j`;
        const maxWidth = innerRadius * 1.7;

        let fontSize = 17;
        ctx.font = `700 ${fontSize}px ${fontFamily}`;
        const measured = ctx.measureText(totalText).width;
        if (measured > maxWidth && measured > 0) {
          fontSize = Math.max(11, Math.floor((fontSize * maxWidth) / measured));
          ctx.font = `700 ${fontSize}px ${fontFamily}`;
        }

        ctx.fillStyle = '#162032';
        ctx.fillText(totalText, centerX, centerY - 7);

        ctx.fillStyle = '#52627a';
        ctx.font = `500 11px ${fontFamily}`;
        ctx.fillText(
          hasHiddenSlice ? centerFilteredLabel : centerLabel,
          centerX,
          centerY + 11
        );
      }

      ctx.restore();
    },
  };
}
