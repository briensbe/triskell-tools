import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TimesheetStore } from './core/state/timesheet.store';
import { ImportDropzoneComponent } from './features/import/import-dropzone.component';
import { SourcesPanelComponent } from './features/sources-panel/sources-panel.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ImportDropzoneComponent,
    SourcesPanelComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly store = inject(TimesheetStore);
  protected readonly sourcesPanelOpen = signal(false);
  private readonly router = inject(Router);

  ngOnInit(): void {
    void this.store.restoreFromCache();
  }

  protected async onAddFiles(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (files && files.length > 0) {
      await this.store.addFiles(files);
      input.value = '';
    }
  }

  protected onYearChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (Number.isFinite(value)) {
      this.store.setActiveYear(value);
    }
  }

  protected onUnitChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const unit = value === 'ALL' ? '' : value;
    this.store.setActiveUnit(unit);
    void this.router.navigate([], {
      queryParams: { unite: unit || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected openSourcesPanel(): void {
    this.sourcesPanelOpen.set(true);
  }

  protected closeSourcesPanel(): void {
    this.sourcesPanelOpen.set(false);
  }

  protected async onClear(): Promise<void> {
    this.sourcesPanelOpen.set(false);
    await this.store.clearDataset();
  }
}
