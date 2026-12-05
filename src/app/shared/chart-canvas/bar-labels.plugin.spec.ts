import { BarElement, Chart } from 'chart.js';
import { describe, expect, it, vi } from 'vitest';
import {
  createBarLabelsPlugin,
  formatBarDays,
  formatBarPct,
} from './bar-labels.plugin';

interface DrawCall {
  text: string;
  x: number;
  y: number;
  fillStyle: string;
  textAlign: CanvasTextAlign;
}

function createFakeBar(props: {
  x: number;
  y: number;
  base: number;
  width: number;
  height: number;
}): BarElement {
  return Object.assign(Object.create(BarElement.prototype) as BarElement, {
    getProps: () => props,
  });
}

function createMockContext(charWidth = 6): {
  ctx: CanvasRenderingContext2D;
  draws: DrawCall[];
} {
  const draws: DrawCall[] = [];
  const ctx = {
    font: '',
    fillStyle: '#000000',
    textAlign: 'start' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    save: vi.fn(),
    restore: vi.fn(),
    measureText: (text: string) => ({ width: text.length * charWidth }),
    fillText(text: string, x: number, y: number) {
      draws.push({
        text,
        x,
        y,
        fillStyle: String(this.fillStyle),
        textAlign: this.textAlign,
      });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, draws };
}

describe('bar-labels.plugin helpers', () => {
  it('formate les pourcentages en entier compact pour les barres empilées', () => {
    expect(formatBarPct(45, 100)).toBe('45%');
    expect(formatBarPct(1, 3)).toBe('33%');
    expect(formatBarPct(2, 3)).toBe('67%');
    expect(formatBarPct(0, 100)).toBe('0%');
    expect(formatBarPct(10, 0)).toBe('0%');
  });

  it('formate les valeurs en jours de manière lisible et compacte', () => {
    expect(formatBarDays(120)).toBe('120 j');
    expect(formatBarDays(42.5)).toBe('42,5 j');
    expect(formatBarDays(12.25)).toBe('12,3 j');
    expect(formatBarDays(0)).toBe('0 j');
    expect(formatBarDays(-5)).toBe('0 j');
  });
});

describe('createBarLabelsPlugin', () => {
  it('affiche les pourcentages centrés dans les segments empilés visibles avec contraste adapté', () => {
    const plugin = createBarLabelsPlugin({ mode: 'percent' });
    const { ctx, draws } = createMockContext(6);

    const chart = {
      data: {
        datasets: [
          { data: [60], backgroundColor: '#0284c7' },
          { data: [40], backgroundColor: '#e2e8f0' },
          { data: [100], backgroundColor: '#64748b' }, // masqué
        ],
      },
      options: { indexAxis: 'x' },
      ctx,
      chartArea: { left: 0, right: 400, top: 0, bottom: 250 },
      isDatasetVisible: (idx: number) => idx !== 2,
      getDatasetMeta: (idx: number) => ({
        data: [
          idx === 0
            ? createFakeBar({ x: 50, y: 100, base: 220, width: 32, height: 120 })
            : createFakeBar({ x: 50, y: 20, base: 100, width: 32, height: 80 }),
        ],
      }),
    } as unknown as Chart;

    plugin.afterDatasetsDraw?.(chart, {} as never, {}, false);

    expect(draws).toEqual([
      { text: '60%', x: 50, y: 160, fillStyle: '#ffffff', textAlign: 'center' },
      { text: '40%', x: 50, y: 60, fillStyle: '#162032', textAlign: 'center' },
    ]);
  });

  it('masque le pourcentage quand le segment est trop petit en hauteur ou sous le seuil', () => {
    const plugin = createBarLabelsPlugin({ mode: 'percent', minPct: 5, minBarHeight: 15 });
    const { ctx, draws } = createMockContext(6);

    const chart = {
      data: {
        datasets: [
          { data: [97], backgroundColor: '#0284c7' },
          { data: [3], backgroundColor: '#7c3aed' },
        ],
      },
      options: { indexAxis: 'x' },
      ctx,
      chartArea: { left: 0, right: 400, top: 0, bottom: 250 },
      isDatasetVisible: () => true,
      getDatasetMeta: (idx: number) => ({
        data: [
          idx === 0
            ? createFakeBar({ x: 50, y: 20, base: 200, width: 32, height: 180 })
            : createFakeBar({ x: 50, y: 12, base: 20, width: 32, height: 8 }),
        ],
      }),
    } as unknown as Chart;

    plugin.afterDatasetsDraw?.(chart, {} as never, {}, false);

    expect(draws).toHaveLength(1);
    expect(draws[0].text).toBe('97%');
  });

  it('affiche les chiffres dans les barres horizontales ou à droite si la barre est trop courte', () => {
    const plugin = createBarLabelsPlugin({ mode: 'value' });
    const { ctx, draws } = createMockContext(6);

    const chart = {
      data: {
        datasets: [{ data: [120, 4.5], backgroundColor: '#1d4ed8' }],
      },
      options: { indexAxis: 'y' },
      ctx,
      chartArea: { left: 0, right: 400, top: 0, bottom: 250 },
      isDatasetVisible: () => true,
      getDatasetMeta: () => ({
        data: [
          createFakeBar({ x: 250, y: 30, base: 0, width: 250, height: 20 }),
          createFakeBar({ x: 12, y: 60, base: 0, width: 12, height: 20 }),
        ],
      }),
    } as unknown as Chart;

    plugin.afterDatasetsDraw?.(chart, {} as never, {}, false);

    expect(draws).toEqual([
      { text: '120 j', x: 244, y: 30, fillStyle: '#ffffff', textAlign: 'right' },
      { text: '4,5 j', x: 18, y: 60, fillStyle: '#162032', textAlign: 'left' },
    ]);
  });
});
