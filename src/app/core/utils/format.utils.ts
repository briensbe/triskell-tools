export const MONTH_SHORT_LABELS: Record<number, string> = {
  1: 'Jan',
  2: 'Fév',
  3: 'Mar',
  4: 'Avr',
  5: 'Mai',
  6: 'Juin',
  7: 'Juil',
  8: 'Août',
  9: 'Sep',
  10: 'Oct',
  11: 'Nov',
  12: 'Déc',
};

export const MONTH_FULL_LABELS: Record<number, string> = {
  1: 'Janvier',
  2: 'Février',
  3: 'Mars',
  4: 'Avril',
  5: 'Mai',
  6: 'Juin',
  7: 'Juillet',
  8: 'Août',
  9: 'Septembre',
  10: 'Octobre',
  11: 'Novembre',
  12: 'Décembre',
};

const daysFormatter = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

const fixed2Formatter = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatDays(value: number | undefined): string {
  if (value === undefined || value === 0) return '';
  return daysFormatter.format(value);
}

export function formatDaysFixed(value: number | undefined): string {
  if (value === undefined || value === 0) return '0,00';
  return fixed2Formatter.format(value);
}

export function formatEtp(value: number | undefined): string {
  if (value === undefined || value === 0) return '0,00';
  return fixed2Formatter.format(value);
}
