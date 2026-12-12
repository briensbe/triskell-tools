import { BarElement, ChartType, Plugin } from 'chart.js';
import { pickContrastTextColor } from './doughnut-labels.plugin';

export type BarLabelMode = 'percent' | 'value' | 'stackedTotal';

export interface BarLabelsOptions {
  /** Mode d'affichage : pourcentage dans la pile ('percent'), valeur brute ('value') ou total de pile + segments ('stackedTotal'). */
  mode: BarLabelMode;
  /** Seuil minimal en % (mode 'percent') en dessous duquel le libellé n'est pas tracé. */
  minPct?: number;
  /** Hauteur minimale en px d'un segment vertical pour afficher son libellé. */
  minBarHeight?: number;
  /** Formateur personnalisé pour les modes 'value' et 'stackedTotal'. */
  formatValue?: (value: number) => string;
}

const compactNumberFormatter = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatBarPct(part: number, total: number): string {
  if (total <= 0 || part <= 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

export function formatBarDays(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0 j';
  return `${compactNumberFormatter.format(value)} j`;
}

function resolveBackgroundColor(
  bg: unknown,
  dataIndex: number
): string {
  if (typeof bg === 'string') return bg;
  if (Array.isArray(bg)) {
    const item = bg[dataIndex];
    if (typeof item === 'string') return item;
  }
  return '#64748b';
}

function pickFittingFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontFamily: string,
  candidates: readonly number[]
): number | null {
  for (const size of candidates) {
    ctx.font = `600 ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
  }
  return null;
}

export function createBarLabelsPlugin(
  options: BarLabelsOptions
): Plugin<ChartType> {
  const mode = options.mode;
  const minPct = options.minPct ?? 5;
  const minBarHeight = options.minBarHeight ?? 15;
  const formatValue = options.formatValue ?? formatBarDays;

  return {
    id: `barLabels_${mode}`,
    afterDatasetsDraw(chart) {
      const datasets = chart.data.datasets;
      if (!datasets || datasets.length === 0) return;

      const isHorizontal = chart.options.indexAxis === 'y';
      const { ctx, chartArea } = chart;
      const fontFamily = "'Inter', 'Segoe UI', system-ui, sans-serif";

      if (mode === 'stackedTotal' && isHorizontal) {
        const maxLen = datasets.reduce(
          (acc, ds) => Math.max(acc, ds.data.length),
          0
        );

        ctx.save();
        ctx.textBaseline = 'middle';

        for (let i = 0; i < maxLen; i++) {
          let total = 0;
          let rightmostEdge = chartArea.left;
          let centerY: number | null = null;
          let lastSegWidth = 0;
          let lastSegBg = '#64748b';
          const visibleSegments: Array<{
            val: number;
            left: number;
            width: number;
            y: number;
            bg: string;
          }> = [];

          for (let dsIdx = 0; dsIdx < datasets.length; dsIdx++) {
            if (!chart.isDatasetVisible(dsIdx)) continue;
            const val = Number(datasets[dsIdx].data[i] ?? 0);
            if (!Number.isFinite(val) || val <= 0) continue;

            const meta = chart.getDatasetMeta(dsIdx);
            const element = meta?.data?.[i];
            if (!(element instanceof BarElement)) continue;

            const props = element.getProps(['x', 'y', 'base'], true);
            if (props.x === null || props.y === null || props.base === null) {
              continue;
            }

            const left = Math.min(props.x, props.base);
            const right = Math.max(props.x, props.base);
            const width = right - left;
            const bg = resolveBackgroundColor(datasets[dsIdx].backgroundColor, i);

            total += val;
            centerY = props.y;
            if (right >= rightmostEdge) {
              rightmostEdge = right;
              lastSegWidth = width;
              lastSegBg = bg;
            }
            visibleSegments.push({ val, left, width, y: props.y, bg });
          }

          if (total <= 0 || centerY === null) continue;

          const padding = 6;
          const totalLabel = formatValue(total);
          const maxRight =
            typeof chart.width === 'number' && chart.width > 0
              ? chart.width - 4
              : chartArea.right + 4;

          if (visibleSegments.length === 1) {
            // Barre mono-segment : même règle que Top 10 consommateurs
            // (dans la barre aligné à droite si la place suffit, sinon à côté à droite)
            const seg = visibleSegments[0];
            ctx.font = `600 11px ${fontFamily}`;
            const totalWidth = ctx.measureText(totalLabel).width;

            if (seg.width >= totalWidth + padding * 2) {
              ctx.textAlign = 'right';
              ctx.fillStyle = pickContrastTextColor(seg.bg);
              ctx.fillText(totalLabel, rightmostEdge - padding, centerY);
            } else {
              const outsideX = rightmostEdge + padding;
              if (outsideX + totalWidth <= maxRight) {
                ctx.textAlign = 'left';
                ctx.fillStyle = '#162032';
                ctx.fillText(totalLabel, outsideX, centerY);
              }
            }
            continue;
          }

          // Barre multi-segments : valeur centrée dans chaque segment assez large
          ctx.font = `600 10px ${fontFamily}`;
          ctx.textAlign = 'center';
          for (const seg of visibleSegments) {
            const segLabel = formatValue(seg.val);
            const segTextWidth = ctx.measureText(segLabel).width;
            if (seg.width >= segTextWidth + 10) {
              ctx.fillStyle = pickContrastTextColor(seg.bg);
              ctx.fillText(segLabel, seg.left + seg.width / 2, seg.y);
            }
          }

          // Et total de la pile à droite de la barre (sans ambiguïté avec le dernier segment)
          ctx.font = `700 11px ${fontFamily}`;
          const totalWidth = ctx.measureText(totalLabel).width;
          const outsideX = rightmostEdge + padding;

          if (outsideX + totalWidth <= maxRight) {
            ctx.textAlign = 'left';
            ctx.fillStyle = '#162032';
            ctx.fillText(totalLabel, outsideX, centerY);
          } else if (lastSegWidth >= totalWidth + padding * 2) {
            ctx.textAlign = 'right';
            ctx.fillStyle = pickContrastTextColor(lastSegBg);
            ctx.fillText(totalLabel, rightmostEdge - padding, centerY);
          }
        }

        ctx.restore();
        return;
      }

      // En mode 'percent', pré-calculer le total visible par index (colonne/barre empilée)
      const stackTotals: number[] = [];
      if (mode === 'percent') {
        const maxLen = datasets.reduce(
          (acc, ds) => Math.max(acc, ds.data.length),
          0
        );
        for (let i = 0; i < maxLen; i++) {
          let sum = 0;
          for (let dsIdx = 0; dsIdx < datasets.length; dsIdx++) {
            if (!chart.isDatasetVisible(dsIdx)) continue;
            const raw = Number(datasets[dsIdx].data[i] ?? 0);
            if (raw > 0) sum += raw;
          }
          stackTotals.push(sum);
        }
      }

      ctx.save();
      ctx.textBaseline = 'middle';

      for (let dsIdx = 0; dsIdx < datasets.length; dsIdx++) {
        if (!chart.isDatasetVisible(dsIdx)) continue;

        const dataset = datasets[dsIdx];
        const meta = chart.getDatasetMeta(dsIdx);
        if (!meta || meta.data.length === 0) continue;

        for (let i = 0; i < meta.data.length; i++) {
          const element = meta.data[i];
          if (!(element instanceof BarElement)) continue;

          const val = Number(dataset.data[i] ?? 0);
          if (!Number.isFinite(val) || val <= 0) continue;

          let labelText: string;
          if (mode === 'percent') {
            const total = stackTotals[i] ?? 0;
            if (total <= 0) continue;
            const pct = (val / total) * 100;
            if (pct < minPct) continue;
            labelText = formatBarPct(val, total);
          } else {
            labelText = formatValue(val);
          }

          const props = element.getProps(
            ['x', 'y', 'base', 'width', 'height'],
            true
          );
          if (
            props.x === null ||
            props.y === null ||
            props.base === null
          ) {
            continue;
          }

          const bg = resolveBackgroundColor(dataset.backgroundColor, i);

          if (isHorizontal) {
            const barWidth = Math.abs(props.x - props.base);
            const leftEdge = Math.min(props.x, props.base);
            const rightEdge = Math.max(props.x, props.base);
            const centerY = props.y;
            const fontSize = 11;

            ctx.font = `600 ${fontSize}px ${fontFamily}`;
            const textWidth = ctx.measureText(labelText).width;
            const insidePadding = 6;

            if (mode === 'percent') {
              if (barWidth >= textWidth + 8) {
                ctx.textAlign = 'center';
                ctx.fillStyle = pickContrastTextColor(bg);
                ctx.fillText(labelText, leftEdge + barWidth / 2, centerY);
              }
            } else if (barWidth >= textWidth + insidePadding * 2) {
              ctx.textAlign = 'right';
              ctx.fillStyle = pickContrastTextColor(bg);
              ctx.fillText(labelText, rightEdge - insidePadding, centerY);
            } else {
              const outsideX = rightEdge + insidePadding;
              if (outsideX + textWidth <= chartArea.right + 4) {
                ctx.textAlign = 'left';
                ctx.fillStyle = '#162032';
                ctx.fillText(labelText, outsideX, centerY);
              }
            }
          } else {
            const barHeight = Math.abs(props.base - props.y);
            const barWidth = props.width;
            if (barHeight < minBarHeight || barWidth <= 6) continue;

            const fittingSize = pickFittingFontSize(
              ctx,
              labelText,
              barWidth - 4,
              fontFamily,
              [11, 10, 9]
            );
            if (fittingSize === null) continue;

            const centerX = props.x;
            const centerY = (props.y + props.base) / 2;

            ctx.textAlign = 'center';
            ctx.font = `600 ${fittingSize}px ${fontFamily}`;
            ctx.fillStyle = pickContrastTextColor(bg);
            ctx.fillText(labelText, centerX, centerY);
          }
        }
      }

      ctx.restore();
    },
  };
}
