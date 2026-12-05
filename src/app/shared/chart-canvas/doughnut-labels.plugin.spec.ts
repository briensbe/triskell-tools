import { describe, expect, it } from 'vitest';
import {
  formatSharePct,
  pickContrastTextColor,
} from './doughnut-labels.plugin';

describe('doughnut-labels.plugin helpers', () => {
  it('formate les pourcentages en français avec au plus une décimale', () => {
    expect(formatSharePct(45, 100)).toBe('45 %');
    expect(formatSharePct(1, 3)).toBe('33,3 %');
    expect(formatSharePct(0, 100)).toBe('0 %');
    expect(formatSharePct(10, 0)).toBe('0 %');
  });

  it('choisit une couleur de texte contrastée selon la luminance du fond', () => {
    expect(pickContrastTextColor('#0284c7')).toBe('#ffffff');
    expect(pickContrastTextColor('#7c3aed')).toBe('#ffffff');
    expect(pickContrastTextColor('#d97706')).toBe('#ffffff');
    expect(pickContrastTextColor('#64748b')).toBe('#ffffff');
    expect(pickContrastTextColor('#cbd5e1')).toBe('#162032');
  });
});
