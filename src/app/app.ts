import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TimesheetStore } from './core/state/timesheet.store';
import { ImportDropzoneComponent } from './features/import/import-dropzone.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ImportDropzoneComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly store = inject(TimesheetStore);

  ngOnInit(): void {
    void this.store.restoreFromCache();
  }

  protected async onReplaceFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      await this.store.loadFile(file);
      input.value = '';
    }
  }

  protected async onClear(): Promise<void> {
    await this.store.clearDataset();
  }
}
