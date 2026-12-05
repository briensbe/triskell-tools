import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-expandable-ellipsis',
  standalone: true,
  templateUrl: './expandable-ellipsis.component.html',
  styleUrl: './expandable-ellipsis.component.css',
})
export class ExpandableEllipsisComponent {
  readonly text = input.required<string>();

  protected readonly isTruncated = signal<boolean>(false);
  protected readonly isExpanded = signal<boolean>(false);
  protected readonly isInteractive = computed(() => this.isTruncated() || this.isExpanded());

  private readonly textEl = viewChild<ElementRef<HTMLElement>>('textEl');

  constructor() {
    effect(() => {
      this.text();
      this.isExpanded.set(false);
    });

    afterRenderEffect((onCleanup) => {
      this.text();
      const expanded = this.isExpanded();
      const el = this.textEl()?.nativeElement;
      if (!el) return;

      const measure = (): void => {
        if (!this.isExpanded()) {
          this.isTruncated.set(el.scrollWidth > el.clientWidth);
        }
      };

      if (!expanded) {
        measure();
      }

      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(() => measure());
        observer.observe(el);
        onCleanup(() => observer.disconnect());
      }
    });
  }

  protected toggle(): void {
    if (!this.isInteractive()) return;
    this.isExpanded.update((value) => !value);
  }
}
