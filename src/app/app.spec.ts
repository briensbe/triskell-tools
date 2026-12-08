import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';
import { TimesheetStore } from './core/state/timesheet.store';

@Component({ standalone: true, template: '' })
class EmptyRouteComponent {}

describe('App', () => {
  it('crée le composant racine et affiche la zone d’import quand le cache est vide', async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain(
      'Triskell — Suivi des temps passés'
    );
  });

  it('synchronise le choix d unité avec le paramètre URL', async () => {
    const store = {
      restoring: () => false,
      hasData: () => true,
      availableYears: () => [],
      activeYear: () => 2026,
      availableUnits: () => ['Unité A', 'Unité B'],
      activeUnit: () => '',
      metadata: () => null,
      sources: () => [],
      error: () => null,
      setActiveUnit: vi.fn(),
      restoreFromCache: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([{ path: '', component: EmptyRouteComponent }]),
        { provide: TimesheetStore, useValue: store },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      'select[aria-label="Périmètre unité"]'
    ) as HTMLSelectElement;
    select.value = 'Unité B';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(store.setActiveUnit).toHaveBeenCalledWith('Unité B');
    const router = TestBed.inject(Router);
    expect(router.parseUrl(router.url).queryParams['unite']).toBe('Unité B');
  });
});
