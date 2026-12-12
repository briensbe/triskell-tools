import { describe, expect, it } from 'vitest';
import { AnomalyDayDetail, AnomalyWeekColumn, ResourceAnomalyWeeksRow, ResourceWeekCell } from '../models';
import {
  MAILTO_MAX_LENGTH,
  buildAnomalyMail,
  buildMailtoUrl,
  isMailtoTooLong,
} from './anomaly-mail.utils';

function column(year: number, week: number, mondayTri: string, fridayTri: string): AnomalyWeekColumn {
  return {
    key: `${year}-W${String(week).padStart(2, '0')}`,
    year,
    week,
    label: `S${String(week).padStart(2, '0')} ${year}`,
    mondayTri,
    fridayTri,
    sundayTri: fridayTri,
    timing: 'past',
  };
}

function makeDays(
  tris: readonly string[],
  totals: readonly number[],
  presence: readonly boolean[] = [true, true, true, true, true]
): AnomalyDayDetail[] {
  return tris.map((tri, i) => ({
    tri,
    totalDays: totals[i] ?? 0,
    statuses: (totals[i] ?? 0) > 0 ? ['Submitted'] : [],
    hasUnsubmitted: false,
    inPresence: presence[i] ?? true,
  }));
}

function cell(overrides: Partial<ResourceWeekCell>): ResourceWeekCell {
  return {
    weekKey: '',
    state: 'ok',
    totalDays: 5,
    expectedDays: 5,
    incomplete: false,
    unsubmitted: false,
    days: [],
    ...overrides,
  };
}

function row(cells: ResourceWeekCell[]): ResourceAnomalyWeeksRow {
  return {
    id: '1',
    ressource: 'Alice MARTIN',
    typeRessource: 'Interne',
    siteRessource: 'Annecy',
    firstTri: '20260105',
    lastTri: '20261127',
    presumedDeparture: null,
    cells,
    anomalyWeeksCount: cells.filter((c) => c.state === 'anomaly').length,
    incompleteWeeksCount: 0,
    unsubmittedWeeksCount: 0,
  };
}

const WEEKS = [
  column(2026, 46, '20261109', '20261113'),
  column(2026, 47, '20261116', '20261120'),
  column(2026, 48, '20261123', '20261127'),
];

const S47_TRIS = ['20261116', '20261117', '20261118', '20261119', '20261120'];
const S48_TRIS = ['20261123', '20261124', '20261125', '20261126', '20261127'];

describe('anomaly-mail.utils', () => {
  it('liste uniquement les semaines en anomalie et détaille les jours manquants', () => {
    const mail = buildAnomalyMail(
      row([
        cell({}),
        cell({
          state: 'anomaly',
          incomplete: true,
          totalDays: 2.5,
          days: makeDays(S47_TRIS, [1, 1, 0.5, 0, 0]),
        }),
        cell({ state: 'anomaly', unsubmitted: true }),
      ]),
      WEEKS
    )!;

    expect(mail.subject).toBe('Saisie des temps à régulariser – S47 à S48 2026 (16/11 au 27/11)');
    expect(mail.body).toContain('Bonjour Alice,');
    expect(mail.body).toContain(
      [
        '- S47 (16/11 au 20/11) :',
        '  • mer 18/11 : 0,5 j manquant',
        '  • jeu 19/11 : 1 j manquant',
        '  • ven 20/11 : 1 j manquant',
        '',
        '- S48 (23/11 au 27/11) : saisies non soumises',
      ].join('\n')
    );
    expect(mail.body).not.toContain('S46');
  });

  it('utilise une seule semaine dans le sujet et cumule jours manquants + non soumise', () => {
    const mail = buildAnomalyMail(
      row([
        cell({}),
        cell({}),
        cell({
          state: 'anomaly',
          incomplete: true,
          unsubmitted: true,
          totalDays: 3,
          days: makeDays(S48_TRIS, [1, 0, 1, 0, 1]),
        }),
      ]),
      WEEKS
    )!;

    expect(mail.subject).toBe('Saisie des temps à régulariser – S48 2026 (23/11 au 27/11)');
    expect(mail.body).toContain(
      [
        '- S48 (23/11 au 27/11) : saisies non soumises',
        '  • mar 24/11 : 1 j manquant',
        '  • jeu 26/11 : 1 j manquant',
      ].join('\n')
    );
  });

  it('ne propose aucun mail sans anomalie', () => {
    expect(buildAnomalyMail(row([cell({}), cell({}), cell({})]), WEEKS)).toBeNull();
  });

  it('ignore les jours hors fenêtre de présence pour la semaine d arrivée', () => {
    const mail = buildAnomalyMail(
      row([
        cell({ state: 'absent', totalDays: 0, expectedDays: 0 }),
        cell({
          state: 'anomaly',
          incomplete: true,
          totalDays: 2,
          expectedDays: 3,
          days: makeDays(S47_TRIS, [0, 0, 1, 1, 0], [false, false, true, true, true]),
        }),
        cell({}),
      ]),
      WEEKS
    )!;

    expect(mail.body).toContain(
      ['- S47 (16/11 au 20/11) :', '  • ven 20/11 : 1 j manquant'].join('\n')
    );
    expect(mail.body).not.toContain('lun 16/11');
    expect(mail.body).not.toContain('mar 17/11');
    expect(mail.body).not.toContain('S46');
  });

  it('construit un mailto encodé avec des sauts de ligne CRLF', () => {
    const url = buildMailtoUrl('alice.martin@ca-titres.fr', 'Saisie – S47', 'Bonjour,\nMerci & à bientôt');

    expect(url.startsWith('mailto:alice.martin@ca-titres.fr?subject=')).toBe(true);
    expect(url).toContain('&body=Bonjour%2C%0D%0AMerci%20%26%20%C3%A0%20bient%C3%B4t');
  });

  it('détecte le dépassement de 2 000 caractères', () => {
    expect(isMailtoTooLong(buildMailtoUrl('a@b.fr', 's', 'x'.repeat(MAILTO_MAX_LENGTH)))).toBe(true);
    expect(isMailtoTooLong(buildMailtoUrl('a@b.fr', 's', 'court'))).toBe(false);
  });
});
