import {
  AnomalyWeekColumn,
  ResourceAnomalyWeeksRow,
  ResourceWeekCell,
} from '../models';
import { splitResourceName } from './resource-email.utils';

export const MAILTO_MAX_LENGTH = 2000;

const DAY_SHORT_LABELS = ['lun', 'mar', 'mer', 'jeu', 'ven'] as const;
const MISSING_DAY_TOLERANCE = 0.001;

export interface AnomalyMail {
  subject: string;
  body: string;
}

interface MissingDayItem {
  label: string;
  missingQty: number;
}

function roundDays(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatDays(value: number): string {
  return String(roundDays(value)).replace('.', ',');
}

function missingDaysUnit(value: number): string {
  return roundDays(value) >= 2 ? 'j manquants' : 'j manquant';
}

/** `20261116` -> `16/11` */
function formatTriShort(tri: string): string {
  return `${tri.slice(6, 8)}/${tri.slice(4, 6)}`;
}

function shortWeekLabel(week: AnomalyWeekColumn): string {
  return `S${String(week.week).padStart(2, '0')}`;
}

function collectMissingDays(cell: ResourceWeekCell): MissingDayItem[] {
  const missing: MissingDayItem[] = [];
  cell.days.forEach((day, index) => {
    if (!day.inPresence) return;
    const missingQty = roundDays(1 - day.totalDays);
    if (missingQty <= MISSING_DAY_TOLERANCE) return;
    const label = DAY_SHORT_LABELS[index] ?? '';
    const date = formatTriShort(day.tri);
    missing.push({
      label: label ? `${label} ${date}` : date,
      missingQty,
    });
  });
  return missing;
}

function buildSubject(weeks: readonly AnomalyWeekColumn[]): string {
  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  let range: string;
  if (first.key === last.key) range = first.label;
  else if (first.year === last.year) range = `${shortWeekLabel(first)} à ${last.label}`;
  else range = `${first.label} à ${last.label}`;
  const period = `(${formatTriShort(first.mondayTri)} au ${formatTriShort(last.fridayTri)})`;
  return `Saisie des temps à régulariser – ${range} ${period}`;
}

/** Mail de relance d'une ressource : uniquement ses semaines en anomalie. */
export function buildAnomalyMail(
  row: ResourceAnomalyWeeksRow,
  weeks: readonly AnomalyWeekColumn[]
): AnomalyMail | null {
  const anomalyWeeks: { week: AnomalyWeekColumn; lines: string[] }[] = [];

  row.cells.forEach((cell, index) => {
    if (cell.state !== 'anomaly') return;
    const week = weeks[index];
    const issues: string[] = [];
    const bullets: string[] = [];

    if (cell.incomplete) {
      const missingDays = collectMissingDays(cell);
      if (missingDays.length > 0) {
        for (const item of missingDays) {
          bullets.push(
            `  • ${item.label} : ${formatDays(item.missingQty)} ${missingDaysUnit(item.missingQty)}`
          );
        }
      } else {
        const totalMissing = roundDays(Math.max(0, cell.expectedDays - cell.totalDays));
        issues.push(`${formatDays(totalMissing)} ${missingDaysUnit(totalMissing)}`);
      }
    }
    if (cell.unsubmitted) issues.push('saisies non soumises');

    const weekTitle = `${shortWeekLabel(week)} (${formatTriShort(week.mondayTri)} au ${formatTriShort(week.fridayTri)})`;
    const header = issues.length > 0 ? `- ${weekTitle} : ${issues.join(' ; ')}` : `- ${weekTitle} :`;
    anomalyWeeks.push({
      week,
      lines: [header, ...bullets],
    });
  });

  if (anomalyWeeks.length === 0) return null;

  const { firstName } = splitResourceName(row.ressource);
  const weeksBlock = anomalyWeeks.map((item) => item.lines.join('\n')).join('\n\n');
  const body = [
    `Bonjour ${firstName},`,
    '',
    'Je constate des anomalies sur ta saisie des temps :',
    '',
    weeksBlock,
    '',
    'Merci de les régulariser dans Triskell dès que possible.',
    '',
    'A+,',
  ].join('\n');

  return { subject: buildSubject(anomalyWeeks.map((item) => item.week)), body };
}

/** Lien `mailto:` : destinataire, sujet et corps encodés, sauts de ligne en CRLF. */
export function buildMailtoUrl(to: string, subject: string, body: string): string {
  const recipient = encodeURIComponent(to.trim()).replace(/%40/g, '@');
  const encodedBody = encodeURIComponent(body.replace(/\r?\n/g, '\r\n'));
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodedBody}`;
}

export function isMailtoTooLong(url: string): boolean {
  return url.length > MAILTO_MAX_LENGTH;
}
