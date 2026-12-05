import { Component, HostListener, computed, inject, input, output } from '@angular/core';
import { ExportDateOrigin, ImportedSource } from '../../core/models';
import { TimesheetStore } from '../../core/state/timesheet.store';

@Component({
  selector: 'app-sources-panel',
  standalone: true,
  templateUrl: './sources-panel.component.html',
  styleUrl: './sources-panel.component.css',
})
export class SourcesPanelComponent {
  protected readonly store = inject(TimesheetStore);

  readonly open = input<boolean>(false);
  readonly closed = output<void>();

  protected readonly sortedSources = computed<ImportedSource[]>(() => {
    return [...this.store.sources()].sort((a, b) => {
      const diff = (Date.parse(b.exportDate) || 0) - (Date.parse(a.exportDate) || 0);
      if (diff !== 0) return diff;
      return (Date.parse(b.importedAt) || 0) - (Date.parse(a.importedAt) || 0);
    });
  });

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }

  protected onBackdropClick(): void {
    this.closed.emit();
  }

  protected onClose(): void {
    this.closed.emit();
  }

  protected async onAddFiles(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files;
    if (files && files.length > 0) {
      await this.store.addFiles(files);
      inputEl.value = '';
    }
  }

  protected async onRemoveSource(id: string): Promise<void> {
    await this.store.removeSource(id);
    if (!this.store.hasData()) {
      this.closed.emit();
    }
  }

  protected async onClearAll(): Promise<void> {
    await this.store.clearDataset();
    this.closed.emit();
  }

  protected formatDateTime(iso: string): string {
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return iso;
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  }

  protected dateOriginLabel(origin: ExportDateOrigin): string {
    switch (origin) {
      case 'excel':
        return 'Excel';
      case 'file':
        return 'Fichier';
      case 'legacy':
        return 'Cache v1';
      default:
        return 'Import';
    }
  }

  protected dateOriginTitle(origin: ExportDateOrigin): string {
    switch (origin) {
      case 'excel':
        return 'Date extraite des métadonnées internes du classeur (docProps/core.xml)';
      case 'file':
        return 'Date de modification système du fichier (file.lastModified)';
      case 'legacy':
        return 'Source migrée automatiquement depuis le cache local v1';
      default:
        return 'Date horodatée lors de l’import dans le navigateur';
    }
  }
}
