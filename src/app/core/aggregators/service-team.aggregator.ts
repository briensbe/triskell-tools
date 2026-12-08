import {
  CONSOLIDATED_TIMESHEET_STATUSES,
  TimesheetEntry,
  roundDays,
} from '../models';
import { buildDashboardAnalytics } from './analytics-dashboard.aggregator';

export interface ServiceTeamMember {
  id: string;
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  daysByMonth: number[];
  totalDays: number;
  incompleteDaysCount: number;
  unconsolidatedDaysCount: number;
}

export interface ServiceTeamKpis {
  teamSize: number;
  totalDays: number;
  buildSharePct: number;
  externalSharePct: number;
  totalAnomalyAlerts: number;
}

export interface ServiceTeamResult {
  unit: string;
  rows: ServiceTeamMember[];
  kpis: ServiceTeamKpis;
}

interface MemberAccumulator {
  id: string;
  ressource: string;
  typeRessource: string;
  siteRessource: string;
  daysByMonth: number[];
  totalDays: number;
  dayTotals: Map<string, number>;
  unconsolidatedDays: Set<string>;
}

export function buildServiceTeam(
  entries: readonly TimesheetEntry[],
  unit: string
): ServiceTeamResult {
  const unitEntries = entries.filter((entry) => entry.unite === unit);
  const members = new Map<string, MemberAccumulator>();

  for (const entry of unitEntries) {
    const id = entry.idRessource || entry.ressource || '(vide)';
    let member = members.get(id);
    if (!member) {
      member = {
        id,
        ressource: entry.ressource || '(vide)',
        typeRessource: entry.typeRessource || '(vide)',
        siteRessource: entry.siteRessource || '(vide)',
        daysByMonth: Array.from({ length: 12 }, () => 0),
        totalDays: 0,
        dayTotals: new Map(),
        unconsolidatedDays: new Set(),
      };
      members.set(id, member);
    }

    member.totalDays = roundDays(member.totalDays + entry.tempsSaisi);
    if (entry.mois >= 1 && entry.mois <= 12) {
      member.daysByMonth[entry.mois - 1] = roundDays(
        member.daysByMonth[entry.mois - 1] + entry.tempsSaisi
      );
    }

    const tri = entry.tri || entry.dateDebutConso;
    member.dayTotals.set(
      tri,
      roundDays((member.dayTotals.get(tri) ?? 0) + entry.tempsSaisi)
    );
    if (!CONSOLIDATED_TIMESHEET_STATUSES.has(entry.statutFeuilleTemps)) {
      member.unconsolidatedDays.add(tri);
    }
  }

  const rows = [...members.values()]
    .map((member): ServiceTeamMember => ({
      id: member.id,
      ressource: member.ressource,
      typeRessource: member.typeRessource,
      siteRessource: member.siteRessource,
      daysByMonth: member.daysByMonth,
      totalDays: member.totalDays,
      incompleteDaysCount: [...member.dayTotals.values()].filter(
        (total) => total > 0 && total < 0.999
      ).length,
      unconsolidatedDaysCount: member.unconsolidatedDays.size,
    }))
    .sort((a, b) => a.ressource.localeCompare(b.ressource, 'fr'));

  const analytics = buildDashboardAnalytics(unitEntries, {
    mois: null,
    site: 'ALL',
    typeRessource: 'ALL',
    statutMode: 'ALL',
    topDimension: 'activiteRacine',
    excludeNonProductive: false,
  });

  return {
    unit,
    rows,
    kpis: {
      teamSize: rows.length,
      totalDays: analytics.kpis.totalAllDays,
      buildSharePct: analytics.kpis.buildSharePct,
      externalSharePct: analytics.kpis.externalSharePct,
      totalAnomalyAlerts: analytics.kpis.totalAnomalyAlerts,
    },
  };
}
