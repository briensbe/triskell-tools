import { describe, expect, it } from 'vitest';
import { TimesheetEntry } from '../models';
import {
  buildDashboardAnalytics,
  buildDeveloperWorkspace,
} from './index';

function makeEntry(overrides: Partial<TimesheetEntry> = {}): TimesheetEntry {
  return {
    idRessource: '1',
    typeRessource: 'Interne',
    ressource: 'Alice MARTIN',
    siteRessource: 'Annecy',
    idTache: '10',
    tache: 'Développement API',
    tri: '20260105',
    mois: 1,
    tempsSaisi: 1,
    statutFeuilleTemps: 'Submitted',
    unite: 'SIDI-Développements Distribution',
    dpt: 'SI Distribution',
    codeContribution: 'Cn1',
    libelleContribution: 'DED - API',
    chantier: 'Chantier Alpha',
    codeParentDirect: 'Lo1',
    libelleParentDirect: 'Lot API',
    typeParentDirect: 'Lot',
    codeActiviteRacine: '2026_001',
    activiteRacine: 'Projet Alpha',
    annee: 2026,
    dateDebutConso: '05/01/2026',
    dateFinConso: '05/01/2026',
    periode: '1 / 2026',
    ...overrides,
  };
}

describe('Agrégateurs Analytiques V2', () => {
  const entries: TimesheetEntry[] = [
    // Alice (Interne, Annecy) : 1j Lot (Submitted), 0.5j Maintenance (Booked -> incomplet + non consolidé), 1j Congés (Submitted)
    makeEntry({
      ressource: 'Alice MARTIN',
      tri: '20260105',
      mois: 1,
      tempsSaisi: 1,
      typeParentDirect: 'Lot',
      statutFeuilleTemps: 'Submitted',
    }),
    makeEntry({
      ressource: 'Alice MARTIN',
      tri: '20260106',
      mois: 1,
      tempsSaisi: 0.5,
      typeParentDirect: 'Maintenance',
      activiteRacine: 'Maintenance technique',
      chantier: '',
      tache: 'Correctif prod',
      statutFeuilleTemps: 'Booked',
    }),
    makeEntry({
      ressource: 'Alice MARTIN',
      tri: '20260107',
      mois: 1,
      tempsSaisi: 1,
      typeParentDirect: 'Activité Non Productive',
      activiteRacine: 'Activité Non Productive',
      chantier: '',
      tache: 'Congés',
      statutFeuilleTemps: 'Submitted',
    }),
    // Bob (Externe, Mer) : 20.6j Evolution (Re-Submitted) sur un jour fictif pour tester ETP = 0.1
    makeEntry({
      ressource: 'Bob DUPONT',
      typeRessource: 'Externe',
      siteRessource: 'Mer',
      tri: '20260108',
      mois: 1,
      tempsSaisi: 1,
      typeParentDirect: 'Evolution',
      activiteRacine: 'Enveloppe Sécurité',
      chantier: 'Chantier Sécu',
      tache: 'Audit',
      statutFeuilleTemps: 'Re-Submitted',
    }),
    makeEntry({
      ressource: 'Bob DUPONT',
      typeRessource: 'Externe',
      siteRessource: 'Mer',
      tri: '20260202',
      mois: 2,
      tempsSaisi: 1,
      typeParentDirect: 'Activité Récurrente',
      activiteRacine: 'Réunions',
      chantier: '',
      tache: 'Réunion équipe',
      statutFeuilleTemps: 'Submitted',
    }),
  ];

  describe('buildDashboardAnalytics', () => {
    it('calcule les KPIs, le mix, le Top 10 et détecte les anomalies', () => {
      const res = buildDashboardAnalytics(entries, {
        mois: null,
        site: 'ALL',
        typeRessource: 'ALL',
        statutMode: 'ALL',
        topDimension: 'activiteRacine',
      });

      // Productif + Récurrent = 1 (Lot) + 0.5 (Maint) + 1 (Evol) + 1 (Rec) = 3.5j
      expect(res.kpis.totalProductiveAndRecurrentDays).toBe(3.5);
      expect(res.kpis.totalAllDays).toBe(4.5);
      expect(res.kpis.buildDays).toBe(2);
      expect(res.kpis.runAndRecurrentDays).toBe(1.5);
      expect(res.kpis.externalDays).toBe(2);
      expect(res.kpis.unconsolidatedDays).toBe(0.5);
      expect(res.kpis.incompleteDaysCount).toBe(1);
      expect(res.anomalies).toHaveLength(1);
      expect(res.anomalies[0].ressource).toBe('Alice MARTIN');
    });

    it('exclut Booked des volumes en mode CONSOLIDATED mais conserve le radar anomalies', () => {
      const res = buildDashboardAnalytics(entries, {
        mois: null,
        site: 'ALL',
        typeRessource: 'ALL',
        statutMode: 'CONSOLIDATED',
        topDimension: 'chantier',
      });

      // Exclut 0.5j Booked -> 3.0j productif/récurrent
      expect(res.kpis.totalProductiveAndRecurrentDays).toBe(3);
      // Anomalies toujours visibles !
      expect(res.anomalies).toHaveLength(1);
      expect(res.kpis.unconsolidatedDays).toBe(0.5);
      // Top par Chantier
      expect(res.topConsumers.map((t) => t.label)).toContain('Chantier Sécu');
    });

    it('exclut les activités non productives des KPIs et séries tout en conservant les anomalies', () => {
      const res = buildDashboardAnalytics(entries, {
        mois: null,
        site: 'ALL',
        typeRessource: 'ALL',
        statutMode: 'ALL',
        topDimension: 'activiteRacine',
        excludeNonProductive: true,
      });

      expect(res.kpis.totalAllDays).toBe(3.5);
      expect(res.kpis.totalProductiveAndRecurrentDays).toBe(3.5);
      expect(res.activityMix.nonProductive).toBe(0);
      expect(res.monthlyByCategory.nonProductive.every((v) => v === 0)).toBe(true);
      // En janvier : Alice a 1j Lot + 0.5j Maintenance = 1.5j (les 1j Congés sont exclus)
      expect(res.monthlyInternalExternal.interne[0]).toBe(1.5);
      // Le radar d'anomalies continue de prendre en compte les journées complètes
      expect(res.anomalies).toHaveLength(1);
    });
  });

  describe('buildDeveloperWorkspace', () => {
    it('calcule les KPIs personnels, la dispersion et les états du calendrier', () => {
      const res = buildDeveloperWorkspace(entries, {
        ressource: 'Alice MARTIN',
        mois: 1,
        calendarYear: 2026,
        calendarMonth: 1,
      });

      expect(res.kpis.totalDays).toBe(2.5);
      expect(res.kpis.productiveDays).toBe(1.5);
      expect(res.kpis.buildDays).toBe(1);
      expect(res.kpis.distinctActivitiesCount).toBe(2);
      expect(res.kpis.distinctTasksCount).toBe(2);
      expect(res.kpis.unconsolidatedDays).toBe(0.5);
      expect(res.kpis.incompleteDaysCount).toBe(1);
      expect(res.kpis.daysToRegularize).toBe(1);

      const day5 = res.calendarDays.find((d) => d.tri === '20260105');
      const day6 = res.calendarDays.find((d) => d.tri === '20260106');
      const day7 = res.calendarDays.find((d) => d.tri === '20260107');

      expect(day5?.state).toBe('ok');
      expect(day6?.state).toBe('unconsolidated');
      expect(day7?.state).toBe('absence');
      expect(res.calendarDays.length % 7).toBe(0);
      expect(res.topContributions).toHaveLength(2);
    });

    it('exclut les activités non productives du total et du graphique mensuel tout en gardant le calendrier complet', () => {
      const res = buildDeveloperWorkspace(entries, {
        ressource: 'Alice MARTIN',
        mois: 1,
        calendarYear: 2026,
        calendarMonth: 1,
        excludeNonProductive: true,
      });

      expect(res.kpis.totalDays).toBe(1.5);
      expect(res.kpis.productiveDays).toBe(1.5);
      expect(res.monthlyByCategory.nonProductive.every((v) => v === 0)).toBe(true);
      // Le calendrier et la détection des jours à régulariser restent complets
      const day7 = res.calendarDays.find((d) => d.tri === '20260107');
      expect(day7?.state).toBe('absence');
      expect(res.kpis.daysToRegularize).toBe(1);
    });
  });
});
