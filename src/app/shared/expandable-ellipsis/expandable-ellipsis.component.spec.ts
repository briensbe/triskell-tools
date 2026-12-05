import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpandableEllipsisComponent } from './expandable-ellipsis.component';

describe('ExpandableEllipsisComponent', () => {
  let fixture: ComponentFixture<ExpandableEllipsisComponent>;
  let resizeCallback: ResizeObserverCallback | null = null;
  let originalResizeObserver: typeof ResizeObserver | undefined;
  let originalScrollWidth: PropertyDescriptor | undefined;
  let originalClientWidth: PropertyDescriptor | undefined;
  let simulatedScrollWidth = 0;
  let simulatedClientWidth = 0;

  class MockResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizeCallback = callback;
    }

    observe(): void {
      // noop
    }

    unobserve(): void {
      // noop
    }

    disconnect(): void {
      // noop
    }
  }

  beforeEach(async () => {
    resizeCallback = null;
    simulatedScrollWidth = 0;
    simulatedClientWidth = 0;

    originalResizeObserver = globalThis.ResizeObserver;
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    originalScrollWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollWidth');
    originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return this.classList.contains('ellipsis-text') ? simulatedScrollWidth : 0;
      },
    });

    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return this.classList.contains('ellipsis-text') ? simulatedClientWidth : 0;
      },
    });

    await TestBed.configureTestingModule({
      imports: [ExpandableEllipsisComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ExpandableEllipsisComponent);
  });

  afterEach(() => {
    if (originalResizeObserver) {
      vi.stubGlobal('ResizeObserver', originalResizeObserver);
    } else {
      vi.unstubAllGlobals();
    }

    if (originalScrollWidth) {
      Object.defineProperty(HTMLElement.prototype, 'scrollWidth', originalScrollWidth);
    }
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
  });

  it('affiche un simple span non interactif lorsque le texte ne déborde pas', () => {
    simulatedScrollWidth = 40;
    simulatedClientWidth = 140;

    fixture.componentRef.setInput('text', 'Lo1');
    fixture.detectChanges();

    const span = fixture.nativeElement.querySelector('.ellipsis-text') as HTMLElement | null;
    expect(span).not.toBeNull();
    expect(span?.textContent?.trim()).toBe('Lo1');
    expect(fixture.nativeElement.querySelector('button.ellipsis-trigger')).toBeNull();
  });

  it('devient cliquable quand le texte est tronqué puis se déplie et se replie au clic', () => {
    simulatedScrollWidth = 240;
    simulatedClientWidth = 140;

    fixture.componentRef.setInput('text', 'PRJ-2026-CODE-PARENT-TRES-LONG-001');
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      'button.ellipsis-trigger'
    ) as HTMLButtonElement | null;
    expect(button).not.toBeNull();
    expect(button?.getAttribute('aria-expanded')).toBe('false');

    // Simule un clic pour déplier (le texte passe sur plusieurs lignes -> plus de débordement horizontal)
    simulatedScrollWidth = 140;
    button?.click();
    fixture.detectChanges();

    const innerSpan = button?.querySelector('.ellipsis-text') as HTMLElement;
    expect(button?.getAttribute('aria-expanded')).toBe('true');
    expect(innerSpan.classList.contains('is-expanded')).toBe(true);

    // Un ResizeObserver déclenché pendant l'état déplié ne doit pas refermer ni désactiver le bouton
    resizeCallback?.([], {} as ResizeObserver);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('button.ellipsis-trigger')?.getAttribute('aria-expanded')
    ).toBe('true');

    // Re-clic pour refermer
    simulatedScrollWidth = 240;
    button?.click();
    fixture.detectChanges();

    expect(button?.getAttribute('aria-expanded')).toBe('false');
    expect(innerSpan.classList.contains('is-expanded')).toBe(false);
  });

  it('replie automatiquement si le texte change vers un terme court', () => {
    simulatedScrollWidth = 240;
    simulatedClientWidth = 140;

    fixture.componentRef.setInput('text', 'PRJ-2026-CODE-PARENT-TRES-LONG-001');
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      'button.ellipsis-trigger'
    ) as HTMLButtonElement;
    simulatedScrollWidth = 140;
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');

    simulatedScrollWidth = 40;
    fixture.componentRef.setInput('text', 'Lo1');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button.ellipsis-trigger')).toBeNull();
    expect(fixture.nativeElement.querySelector('.ellipsis-text')?.textContent?.trim()).toBe('Lo1');
  });
});
