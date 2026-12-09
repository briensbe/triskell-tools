import {
  AnomalyWeekColumn,
  EXPECTED_WEEK_DAYS,
  ResourceAnomalyWeeksRow,
} from '../models';
import { splitResourceName } from './resource-email.utils';

export const MAILTO_MAX_LENGTH = 2000;

export interface AnomalyMail {
  subject: string;
  body: string;
}

function formatDays(value: number): string {
  return String(Math.round(value * 100) / 100).replace('.', ',');
}

/** `20261116` -> `16/11` */
function formatTriShort(tri: string): string {
  return `${tri.slice(6, 8)}/${tri.slice(4, 6)}`;
}

function shortWeekLabel(week: AnomalyWeekColumn): string {
  return `S${String(week.week).padStart(2, '0')}`;
}

function buildSubject(weeks: readonly AnomalyWeekColumn[]): string {
  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  let range: string;
  if (first.key === last.key) range = first.label;
  else if (first.year === last.year) range = `${shortWeekLabel(first)} à ${last.label}`;
  else range = `${first.label} à ${last.label}`;
  return `Saisie des temps à régulariser – ${range}`;
}

/** Mail de relance d'une ressource : uniquement ses semaines en anomalie. */
export function buildAnomalyMail(
  row: ResourceAnomalyWeeksRow,
  weeks: readonly AnomalyWeekColumn[]
): AnomalyMail | null {
  const anomalyWeeks: { week: AnomalyWeekColumn; line: string }[] = [];

  row.cells.forEach((cell, index) => {
    if (cell.state !== 'anomaly') return;
    const week = weeks[index];
    const issues: string[] = [];
    if (cell.incomplete) {
      issues.push(`${formatDays(cell.totalDays)} j saisis sur ${EXPECTED_WEEK_DAYS}`);
    }
    if (cell.unsubmitted) issues.push('saisies non soumises');
    anomalyWeeks.push({
      week,
      line: `- ${shortWeekLabel(week)} (${formatTriShort(week.mondayTri)} au ${formatTriShort(week.fridayTri)}) : ${issues.join(' ; ')}`,
    });
  });

  if (anomalyWeeks.length === 0) return null;

  const { firstName } = splitResourceName(row.ressource);
  const body = [
    `Bonjour ${firstName},`,
    '',
    'Je constate des anomalies sur votre saisie des temps :',
    '',
    ...anomalyWeeks.map((item) => item.line),
    '',
    'Merci de les régulariser dans Triskell dès que possible.',
    '',
    'Cordialement,',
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
