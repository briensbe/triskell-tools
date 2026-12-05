import { Component, inject, signal } from '@angular/core';
import { TimesheetStore } from '../../core/state/timesheet.store';

@Component({
  selector: 'app-import-dropzone',
  standalone: true,
  templateUrl: './import-dropzone.component.html',
  styleUrl: './import-dropzone.component.css',
})
export class ImportDropzoneComponent {
  protected readonly store = inject(TimesheetStore);
  protected readonly isDragging = signal(false);

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      await this.store.addFiles(files);
    }
  }

  protected async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (files && files.length > 0) {
      await this.store.addFiles(files);
      input.value = '';
    }
  }
}
