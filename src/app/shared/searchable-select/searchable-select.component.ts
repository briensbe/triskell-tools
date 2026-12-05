import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

@Component({
  selector: 'app-searchable-select',
  standalone: true,
  templateUrl: './searchable-select.component.html',
  styleUrl: './searchable-select.component.css',
})
export class SearchableSelectComponent {
  private readonly hostEl = inject(ElementRef<HTMLElement>);

  readonly options = input.required<readonly string[]>();
  readonly value = input<string>('');
  readonly inputId = input.required<string>();
  readonly placeholder = input<string>('Rechercher…');
  readonly emptyMessage = input<string>('Aucun résultat');
  readonly clearLabel = input<string>('Effacer la recherche');
  readonly toggleLabel = input<string>('Afficher la liste');

  readonly valueChange = output<string>();

  protected readonly isOpen = signal(false);
  protected readonly isFiltering = signal(false);
  protected readonly query = signal('');
  protected readonly highlightedIndex = signal(-1);

  protected readonly listboxId = computed(() => `${this.inputId()}-listbox`);

  protected readonly displayValue = computed(() =>
    this.isFiltering() ? this.query() : this.value()
  );

  protected readonly showClearButton = computed(() => this.displayValue().length > 0);

  protected readonly filteredOptions = computed(() => {
    const all = this.options();
    if (!this.isFiltering()) return all;

    const normalizedQuery = normalizeSearchText(this.query());
    if (!normalizedQuery) return all;

    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return all.filter((opt) => {
      const normalizedOpt = normalizeSearchText(opt);
      return tokens.every((token) => normalizedOpt.includes(token));
    });
  });

  protected readonly activeOptionId = computed(() => {
    const idx = this.highlightedIndex();
    const list = this.filteredOptions();
    if (!this.isOpen() || idx < 0 || idx >= list.length) {
      return null;
    }
    return this.optionId(idx);
  });

  protected optionId(index: number): string {
    return `${this.inputId()}-opt-${index}`;
  }

  protected onInputFocus(inputEl: HTMLInputElement): void {
    this.openWithCurrentSelection();
    inputEl.select();
  }

  protected onInputClick(inputEl: HTMLInputElement): void {
    if (!this.isOpen()) {
      this.openWithCurrentSelection();
      inputEl.select();
    }
  }

  protected onInput(event: Event): void {
    const nextQuery = (event.target as HTMLInputElement).value;
    this.query.set(nextQuery);
    this.isFiltering.set(true);
    this.isOpen.set(true);
    this.highlightedIndex.set(this.filteredOptions().length > 0 ? 0 : -1);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const list = this.filteredOptions();

    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault();
        if (!this.isOpen()) {
          this.openWithCurrentSelection();
          return;
        }
        if (list.length === 0) return;
        const nextIdx = (this.highlightedIndex() + 1) % list.length;
        this.highlightedIndex.set(nextIdx);
        this.scrollHighlightedIntoView();
        break;
      }
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.isOpen()) {
          this.openWithCurrentSelection();
          return;
        }
        if (list.length === 0) return;
        const curr = this.highlightedIndex();
        const prevIdx = curr <= 0 ? list.length - 1 : curr - 1;
        this.highlightedIndex.set(prevIdx);
        this.scrollHighlightedIntoView();
        break;
      }
      case 'Home': {
        if (!this.isOpen() || list.length === 0) return;
        event.preventDefault();
        this.highlightedIndex.set(0);
        this.scrollHighlightedIntoView();
        break;
      }
      case 'End': {
        if (!this.isOpen() || list.length === 0) return;
        event.preventDefault();
        this.highlightedIndex.set(list.length - 1);
        this.scrollHighlightedIntoView();
        break;
      }
      case 'Enter': {
        if (event.isComposing || !this.isOpen()) return;
        const idx = this.highlightedIndex();
        if (idx >= 0 && idx < list.length) {
          event.preventDefault();
          this.selectOption(list[idx]);
        } else if (list.length === 1) {
          event.preventDefault();
          this.selectOption(list[0]);
        }
        break;
      }
      case 'Escape': {
        if (!this.isOpen()) return;
        event.preventDefault();
        this.close();
        break;
      }
    }
  }

  protected onOptionMouseDown(event: MouseEvent, option: string): void {
    event.preventDefault();
    this.selectOption(option);
  }

  protected onOptionHover(index: number): void {
    this.highlightedIndex.set(index);
  }

  protected clearSearch(event: MouseEvent, inputEl: HTMLInputElement): void {
    event.preventDefault();
    this.query.set('');
    this.isFiltering.set(true);
    this.isOpen.set(true);
    this.highlightedIndex.set(this.options().length > 0 ? 0 : -1);
    inputEl.focus();
  }

  protected toggleDropdown(event: MouseEvent, inputEl: HTMLInputElement): void {
    event.preventDefault();
    if (this.isOpen()) {
      this.close();
    } else {
      this.openWithCurrentSelection();
      inputEl.focus();
      inputEl.select();
    }
  }

  protected onFocusOut(event: FocusEvent): void {
    const nextFocus = event.relatedTarget as Node | null;
    if (nextFocus && this.hostEl.nativeElement.contains(nextFocus)) {
      return;
    }
    this.close();
  }

  private openWithCurrentSelection(): void {
    this.isFiltering.set(false);
    this.query.set('');
    this.isOpen.set(true);
    const list = this.options();
    const currentIdx = list.indexOf(this.value());
    this.highlightedIndex.set(currentIdx >= 0 ? currentIdx : list.length > 0 ? 0 : -1);
    this.scrollHighlightedIntoView();
  }

  private selectOption(option: string): void {
    if (option !== this.value()) {
      this.valueChange.emit(option);
    }
    this.close();
  }

  private close(): void {
    this.isOpen.set(false);
    this.isFiltering.set(false);
    this.query.set('');
    this.highlightedIndex.set(-1);
  }

  private scrollHighlightedIntoView(): void {
    queueMicrotask(() => {
      const id = this.activeOptionId();
      if (!id) return;
      const el = document.getElementById(id);
      el?.scrollIntoView?.({ block: 'nearest' });
    });
  }
}
