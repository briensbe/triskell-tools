import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { SearchableSelectComponent } from './searchable-select.component';

describe('SearchableSelectComponent', () => {
  let fixture: ComponentFixture<SearchableSelectComponent>;
  let emitted: string[];

  const resources = ['DUPONT René', 'MARTIN Claire', 'LEFEVRE Élodie', 'BERNARD Jean-Luc'];

  beforeEach(async () => {
    emitted = [];

    await TestBed.configureTestingModule({
      imports: [SearchableSelectComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchableSelectComponent);
    fixture.componentRef.setInput('inputId', 'dev-resource');
    fixture.componentRef.setInput('options', resources);
    fixture.componentRef.setInput('value', 'MARTIN Claire');
    fixture.componentRef.setInput('emptyMessage', 'Aucune ressource trouvée');
    fixture.componentInstance.valueChange.subscribe((val) => emitted.push(val));
    fixture.detectChanges();
  });

  function getInput(): HTMLInputElement {
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement | null;
    if (!input) throw new Error('Input introuvable');
    return input;
  }

  it('affiche la valeur sélectionnée et ouvre la liste complète au focus', () => {
    const input = getInput();
    expect(input.value).toBe('MARTIN Claire');
    expect(fixture.nativeElement.querySelectorAll('[role="option"]').length).toBe(0);

    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();

    const options = fixture.nativeElement.querySelectorAll('[role="option"]');
    expect(options.length).toBe(4);
    expect(input.getAttribute('aria-expanded')).toBe('true');
  });

  it('filtre sans tenir compte de la casse, des accents ni de l’ordre des mots', () => {
    const input = getInput();
    input.dispatchEvent(new FocusEvent('focus'));
    input.value = 'rene dup';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const options = Array.from(
      fixture.nativeElement.querySelectorAll('[role="option"]')
    ) as HTMLElement[];
    expect(options.length).toBe(1);
    expect(options[0].textContent?.trim()).toBe('DUPONT René');
  });

  it('sélectionne une option au clavier (ArrowDown + Enter) et émet valueChange', () => {
    const input = getInput();
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();

    // MARTIN Claire est à l'index 1 -> ArrowDown passe à l'index 2 (LEFEVRE Élodie)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(emitted).toEqual(['LEFEVRE Élodie']);
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('ignore la touche Enter pendant une composition IME', () => {
    const input = getInput();
    input.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();

    const composingEnter = new KeyboardEvent('keydown', { key: 'Enter', isComposing: true });
    input.dispatchEvent(composingEnter);
    fixture.detectChanges();

    expect(emitted).toEqual([]);
    expect(input.getAttribute('aria-expanded')).toBe('true');
  });

  it('ferme la liste et restaure la valeur sélectionnée sur Escape', () => {
    const input = getInput();
    input.dispatchEvent(new FocusEvent('focus'));
    input.value = 'inconnu';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.combobox-empty')?.textContent).toContain(
      'Aucune ressource trouvée'
    );

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.value).toBe('MARTIN Claire');
  });
});
