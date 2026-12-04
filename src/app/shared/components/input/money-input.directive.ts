import { CurrencyPipe } from '@angular/common';
import { Directive, ElementRef, Renderer2, afterRender, inject, input } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: 'input[appMoneyInput]',
  standalone: true,
  providers: [CurrencyPipe],
  host: { '(focus)': 'beginEditing()', '(blur)': 'endEditing()' },
})
export class MoneyInputDirective {
  readonly currency = input<string | undefined>(undefined, { alias: 'appMoneyInput' });
  private readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly control = inject(NgControl, { self: true });
  private readonly pipe = inject(CurrencyPipe);
  private readonly renderer = inject(Renderer2);
  private focused = false;

  constructor() {
    afterRender(() => this.render());
  }

  beginEditing() {
    this.focused = true;
    this.write(this.control.value ?? '');
  }

  endEditing() {
    this.focused = false;
    this.render();
  }

  private render() {
    if (this.focused) return;
    const value = String(this.control.value ?? '');
    const code = this.currency();
    const formatted = code && /^\d{1,8}(\.\d{1,2})?$/.test(value)
      ? this.pipe.transform(value, code, 'symbol-narrow', '1.2-2', 'en-US') : null;
    this.write(formatted ?? value);
  }

  private write(value: string) {
    if (this.field.value !== value) this.renderer.setProperty(this.field, 'value', value);
  }
}
