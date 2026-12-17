import { Component, InjectionToken, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { buildTimesheetAnomalies } from '../../core/aggregators';
import { ResourceAnomalyWeeksRow } from '../../core/models';
import { EmailDirectoryService } from '../../core/state/email-directory.service';
import { TimesheetStore } from '../../core/state/timesheet.store';
import {
  buildAnomalyMail,
  buildMailtoUrl,
  isMailtoTooLong,
} from '../../core/utils/anomaly-mail.utils';
import { formatDays } from '../../core/utils/format.utils';
import {
  IsoWeek,
  addDays,
  compareWeeks,
  formatTri,
  isoWeekOf,
  listWeeks,
  mondayOf,
  parseTri,
  parseWeekKey,
  weekKey,
} from '../../core/utils/iso-week.utils';

/** Date du jour injectable pour rendre le composant testable. */
export const ANOMALIES_TODAY = new InjectionToken<() => Date>('ANOMALIES_TODAY', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

type AnomalyTypeFilter = 'ALL' | 'INCOMPLETE' | 'NON_SOUMISE';
type AnomalySortKey = 'ressource' | 'typeRessource' | 'anomalyWeeksCount';

interface MailDraft {
  to: string;
  subject: string;
  body: string;
}

const DEFAULT_WEEKS_BACK = 4;
const DAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'];
const SENT_STORAGE_KEY = 'triskell-tools:anomaly-mails-sent';

/** Coches « mail envoyé » limitées à la session du navigateur (onglet en cours). */
function readSentIds(): Set<string> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SENT_STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeSentIds(ids: ReadonlySet<string>): void {
  try {
    sessionStorage.setItem(SENT_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Dégradation gracieuse si le stockage de session est bloqué
  }
}

function formatTriShort(tri: string): string {
  return `${tri.slice(6, 8)}/${tri.slice(4, 6)}`;
}

@Component({
  selector: 'app-anomalies-saisie',
  standalone: true,
  templateUrl: './anomalies-saisie.component.html',
  styleUrl: './anomalies-saisie.component.css',
})
export class AnomaliesSaisieComponent {
  protected readonly store = inject(TimesheetStore);
  private readonly directory = inject(EmailDirectoryService);
  private readonly today = inject(ANOMALIES_TODAY)();
  private readonly route = inject(ActivatedRoute, { optional: true });

  private readonly currentWeek = isoWeekOf(this.today);
  private readonly defaultStart = isoWeekOf(addDays(this.today, -7 * DEFAULT_WEEKS_BACK));

  protected readonly dayLabels = DAY_LABELS;
  protected readonly formatDays = formatDays;
  protected readonly formatTriShort = formatTriShort;

  protected readonly startKey = signal(weekKey(this.defaultStart));
  /** Dernière semaine saisie, au minimum la semaine en cours. */
  private readonly latestWeek = computed(() => {
    let maxTri = '';
    for (const entry of this.store.unitEntriesAllYears()) {
      if (entry.tri.length === 8 && entry.tri > maxTri) maxTri = entry.tri;
    }
    const maxDate = maxTri ? parseTri(maxTri) : null;
    const week = maxDate ? isoWeekOf(maxDate) : null;
    return week && compareWeeks(week, this.currentWeek) > 0 ? week : this.currentWeek;
  });
  private readonly endKeyOverride = signal<string | null>(null);
  protected readonly endKey = computed(() => this.endKeyOverride() ?? weekKey(this.latestWeek()));
  protected readonly typeFilter = signal<AnomalyTypeFilter>('ALL');
  protected readonly search = signal('');
  protected readonly sortKey = signal<AnomalySortKey>('ressource');
  protected readonly sortAscending = signal(true);
  protected readonly showAll = signal(false);
  protected readonly excludeEndOfMission = signal(false);
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedId = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly sentIds = signal<ReadonlySet<string>>(readSentIds());

  private readonly drafts = signal<Record<string, Partial<MailDraft>>>({});

  constructor() {
    void this.directory.load();
    const initialSearch = this.route?.snapshot.queryParamMap.get('search')?.trim();
    if (initialSearch) {
      this.search.set(initialSearch);
    }
  }

  protected readonly lastExportLabel = computed(() => {
    const dates = this.store
      .sources()
      .map((source) => new Date(source.exportDate))
      .filter((date) => !Number.isNaN(date.getTime()));
    if (dates.length === 0) return null;
    const latest = new Date(Math.max(...dates.map((date) => date.getTime())));
    return latest.toLocaleDateString('fr-FR');
  });

  protected readonly weekOptions = computed(() => {
    let oldest = this.defaultStart;
    let minTri = '';
    for (const entry of this.store.unitEntriesAllYears()) {
      if (entry.tri.length === 8 && (!minTri || entry.tri < minTri)) minTri = entry.tri;
    }
    const minDate = minTri ? parseTri(minTri) : null;
    if (minDate && compareWeeks(isoWeekOf(minDate), oldest) < 0) {
      oldest = isoWeekOf(minDate);
    }
    return listWeeks(oldest, this.latestWeek()).map((week) => ({
      key: weekKey(week),
      label: this.weekOptionLabel(week),
    }));
  });

  protected readonly result = computed(() => {
    const startWeek = parseWeekKey(this.startKey()) ?? this.defaultStart;
    const endWeek = parseWeekKey(this.endKey()) ?? this.latestWeek();
    return buildTimesheetAnomalies(this.store.unitEntriesAllYears(), {
      startWeek,
      endWeek,
      today: this.today,
      excludeEndOfMission: this.excludeEndOfMission(),
    });
  });

  protected readonly visibleRows = computed(() => {
    const filter = this.typeFilter();
    const showAll = this.showAll();
    const needle = this.search().trim().toLowerCase();
    const key = this.sortKey();
    const direction = this.sortAscending() ? 1 : -1;
    return this.result()
      .rows.filter((row) => {
        if (needle && !row.ressource.toLowerCase().includes(needle)) return false;
        if (filter === 'INCOMPLETE') return row.incompleteWeeksCount > 0;
        if (filter === 'NON_SOUMISE') return row.unsubmittedWeeksCount > 0;
        return showAll || row.anomalyWeeksCount > 0;
      })
      .sort((a, b) => direction * this.compareRows(a, b, key));
  });

  protected readonly selectedRow = computed(() => {
    const id = this.selectedId();
    return id === null ? null : (this.result().rows.find((row) => row.id === id) ?? null);
  });

  protected readonly mailDraft = computed(() => {
    const row = this.selectedRow();
    return row ? this.draftFor(row) : null;
  });

  protected readonly mailtoUrl = computed(() => {
    const draft = this.mailDraft();
    return draft ? buildMailtoUrl(draft.to, draft.subject, draft.body) : '';
  });

  protected readonly mailTooLong = computed(() => isMailtoTooLong(this.mailtoUrl()));

  protected onStartChange(event: Event): void {
    this.startKey.set((event.target as HTMLSelectElement).value);
  }

  protected onEndChange(event: Event): void {
    this.endKeyOverride.set((event.target as HTMLSelectElement).value);
  }

  protected onTypeChange(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value as AnomalyTypeFilter);
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected sortBy(key: AnomalySortKey): void {
    if (this.sortKey() === key) {
      this.sortAscending.update((ascending) => !ascending);
      return;
    }
    this.sortKey.set(key);
    this.sortAscending.set(true);
  }

  protected sortIndicator(key: AnomalySortKey): string {
    if (this.sortKey() !== key) return '';
    return this.sortAscending() ? ' ▲' : ' ▼';
  }

  protected onShowAllChange(event: Event): void {
    this.showAll.set((event.target as HTMLInputElement).checked);
  }

  protected onExcludeEndOfMissionChange(event: Event): void {
    this.excludeEndOfMission.set((event.target as HTMLInputElement).checked);
  }

  protected toggleExpanded(id: string): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected selectForMail(row: ResourceAnomalyWeeksRow): void {
    this.selectedId.set(row.id);
    this.copied.set(false);
  }

  /** Ouvre directement le client mail avec le mail généré ; lien trop long : bascule sur le panneau (copie). */
  protected sendMail(row: ResourceAnomalyWeeksRow): void {
    const draft = this.draftFor(row);
    if (!draft) return;
    const url = buildMailtoUrl(draft.to, draft.subject, draft.body);
    if (isMailtoTooLong(url)) {
      this.selectForMail(row);
      return;
    }
    this.openMailClient(url);
    this.markSent(row.id);
  }

  /** Appelé depuis le panneau « Préparer le mail » lors du clic sur « Envoyer le mail ». */
  protected onPanelSend(): void {
    const id = this.selectedId();
    if (id !== null) this.markSent(id);
  }

  private markSent(id: string): void {
    const next = new Set(this.sentIds()).add(id);
    this.sentIds.set(next);
    writeSentIds(next);
  }

  protected closeMail(): void {
    this.selectedId.set(null);
  }

  protected onDraftInput(field: keyof MailDraft, event: Event): void {
    const id = this.selectedId();
    if (id === null) return;
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.drafts.update((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
  }

  protected resetDraft(): void {
    const id = this.selectedId();
    if (id === null) return;
    this.drafts.update(({ [id]: _removed, ...rest }) => rest);
  }

  protected async copyBody(): Promise<void> {
    const draft = this.mailDraft();
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.body);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }

  protected weekRangeLabel(mondayTri: string, fridayTri: string): string {
    return `${formatTriShort(mondayTri)} – ${formatTriShort(fridayTri)}`;
  }

  private draftFor(row: ResourceAnomalyWeeksRow) {
    const generated = buildAnomalyMail(row, this.result().weeks);
    if (!generated) return null;
    const edited = this.drafts()[row.id] ?? {};
    return {
      name: row.ressource,
      to: edited.to ?? this.directory.resolveEmail(row.ressource, row.typeRessource),
      subject: edited.subject ?? generated.subject,
      body: edited.body ?? generated.body,
    };
  }

  private openMailClient(url: string): void {
    const link = document.createElement('a');
    link.href = url;
    link.click();
  }

  private weekOptionLabel(week: IsoWeek): string {
    const monday = mondayOf(week.year, week.week);
    const range = this.weekRangeLabel(formatTri(monday), formatTri(addDays(monday, 4)));
    return `S${String(week.week).padStart(2, '0')} ${week.year} (${range})`;
  }

  private compareRows(
    a: ResourceAnomalyWeeksRow,
    b: ResourceAnomalyWeeksRow,
    key: AnomalySortKey
  ): number {
    switch (key) {
      case 'ressource':
        return a.ressource.localeCompare(b.ressource, 'fr');
      case 'typeRessource':
        return (
          a.typeRessource.localeCompare(b.typeRessource, 'fr') ||
          a.ressource.localeCompare(b.ressource, 'fr')
        );
      case 'anomalyWeeksCount':
        return (
          a.anomalyWeeksCount - b.anomalyWeeksCount ||
          a.ressource.localeCompare(b.ressource, 'fr')
        );
    }
  }
}
