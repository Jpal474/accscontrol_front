import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { InputComponent } from './input.component';

@Component({
  standalone: true,
  imports: [InputComponent, ReactiveFormsModule],
  template: '<label>Nombre<input appInput [formControl]="field" minlength="2" maxlength="4" aria-describedby="hint"></label><small id="hint">Ayuda</small>',
})
class TestInput {
  readonly field = new FormControl('', [Validators.required, Validators.minLength(2), Validators.maxLength(4)]);
}

describe('InputComponent shared validation', () => {
  it('renders required and length errors and keeps existing accessibility descriptions', () => {
    const fixture = TestBed.createComponent(TestInput);
    const field = fixture.componentInstance.field;
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const error = () => fixture.nativeElement.querySelector('.app-input-error') as HTMLElement | null;
    fixture.detectChanges();
    expect(error()).toBeNull();
    const label = fixture.nativeElement.querySelector('label') as HTMLLabelElement;
    expect(label.querySelector('.app-required-mark')?.textContent).toBe('*');
    expect(label.querySelector('.app-required-mark')?.getAttribute('aria-hidden')).toBe('true');
    expect(label.querySelector('.app-required-mark')?.previousSibling?.textContent).toBe('Nombre');

    field.markAsTouched();
    fixture.detectChanges();
    expect(error()?.textContent).toBe('Campo requerido');
    expect(input.getAttribute('aria-describedby')).toBe('hint ' + error()?.id);

    field.setValue('abcdef');
    fixture.detectChanges();
    expect(error()?.textContent).toContain('entre 2 y 4');

    field.setValue('abcd');
    fixture.detectChanges();
    expect(error()).toBeNull();
    input.setSelectionRange(4, 4);
    input.dispatchEvent(new InputEvent('beforeinput', { data: 'e', inputType: 'insertText', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(error()?.textContent).toContain('entre 2 y 4');

    field.setValue('ab');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(error()).toBeNull();
    expect(input.getAttribute('aria-describedby')).toBe('hint');
  });
});
