import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ChartDataTableComponent } from './chart-data-table.component';
import {
  buildActivityMixTable,
  buildInternalExternalTable,
  buildMonthlyCategoryTable,
  buildTopConsumersTable,
} from './chart-table.builders';

describe('ChartDataTableComponent & builders', () => {
  it('construit un tableau mensuel par catégorie avec totaux de lignes et de colonnes', () => {
    const model = buildMonthlyCategoryTable({
      months: [1, 2],
      lot: [10, 5],
      evolution: [2, 0],
      maintenance: [0, 3],
      recurrente: [1, 1],
      nonProductive: [0, 0],
    });

    expect(model.rows.length).toBe(2);
    expect(model.rows[0].cells['mois']).toBe('Janvier');
    expect(model.rows[0].cells['total']).toBe('13,00 j');
    expect(model.rows[0].cells['maintenance']).toBe('—');
    expect(model.footerRow?.cells['mois']).toBe('Total');
    expect(model.footerRow?.cells['lot']).toBe('15,00 j');
    expect(model.footerRow?.cells['total']).toBe('22,00 j');
  });

  it('construit les tableaux mix activité, top consommateurs et interne/externe', () => {
    const mix = buildActivityMixTable({
      lot: 50,
      evolution: 25,
      maintenance: 15,
      recurrente: 10,
      nonProductive: 0,
    });
    expect(mix.rows.length).toBe(5);
    expect(mix.rows[0].cells['share']).toBe('50 %');
    expect(mix.footerRow?.cells['share']).toBe('100 %');

    const top = buildTopConsumersTable(
      [{ label: 'Projet Alpha complet sans troncature', code: 'A1', days: 40, sharePct: 40 }],
      'Activité racine'
    );
    expect(top.columns[1].label).toBe('Activité racine');
    expect(top.rows[0].cells['label']).toBe('Projet Alpha complet sans troncature');

    const ie = buildInternalExternalTable({
      months: [1],
      interne: [60],
      externe: [40],
    });
    expect(ie.rows[0].cells['externalShare']).toBe('40 %');
    expect(ie.footerRow?.cells['total']).toBe('100,00 j');
  });

  it('rend un tableau sémantique accessible (caption, scope, region focusable)', async () => {
    await TestBed.configureTestingModule({
      imports: [ChartDataTableComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ChartDataTableComponent);
    const model = buildActivityMixTable({
      lot: 10,
      evolution: 10,
      maintenance: 0,
      recurrente: 0,
      nonProductive: 0,
    });

    fixture.componentRef.setInput('detailsId', 'test-chart-table');
    fixture.componentRef.setInput('caption', "Mix d'activité global");
    fixture.componentRef.setInput('columns', model.columns);
    fixture.componentRef.setInput('rows', model.rows);
    fixture.componentRef.setInput('footerRow', model.footerRow);
    fixture.componentRef.setInput('defaultOpen', true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const region = el.querySelector('[role="region"]');
    const caption = el.querySelector('caption');
    const colHeaders = el.querySelectorAll('thead th[scope="col"]');
    const rowHeaders = el.querySelectorAll('tbody th[scope="row"]');
    const footerRowHeader = el.querySelector('tfoot th[scope="row"]');

    expect(region?.getAttribute('tabindex')).toBe('0');
    expect(region?.getAttribute('aria-labelledby')).toBe(caption?.id);
    expect(caption?.textContent?.trim()).toBe("Mix d'activité global");
    expect(colHeaders.length).toBe(3);
    expect(rowHeaders.length).toBe(5);
    expect(footerRowHeader?.textContent?.trim()).toBe('Total');
  });

  it('rend une colonne d action avec RouterLink lorsque les lignes définissent action', async () => {
    await TestBed.configureTestingModule({
      imports: [ChartDataTableComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(ChartDataTableComponent);
    const model = buildTopConsumersTable(
      [{ label: 'Migration Core', code: 'MC', days: 25, sharePct: 50 }],
      'Activité racine',
      (item) => ({
        label: 'Explorer',
        routerLink: ['/explorateur-activites'],
        queryParams: { mode: 'drilldown', dim: 'activiteRacine', val: item.label },
      })
    );

    fixture.componentRef.setInput('detailsId', 'test-action-table');
    fixture.componentRef.setInput('caption', 'Top consommateurs');
    fixture.componentRef.setInput('columns', model.columns);
    fixture.componentRef.setInput('rows', model.rows);
    fixture.componentRef.setInput('footerRow', model.footerRow);
    fixture.componentRef.setInput('defaultOpen', true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const colHeaders = el.querySelectorAll('thead th[scope="col"]');
    const link = el.querySelector('tbody a.table-action-link') as HTMLAnchorElement | null;

    expect(colHeaders.length).toBe(5);
    expect(link?.textContent).toContain('Explorer');
    expect(link?.getAttribute('href')).toContain('/explorateur-activites');
    expect(link?.getAttribute('href')).toContain('val=Migration%20Core');
  });
});
