import { Component, DestroyRef, ElementRef, Renderer2, ViewEncapsulation, afterRender, inject } from '@angular/core';
import { FormGroupDirective, NgControl, NgForm, Validators } from '@angular/forms';

let nextErrorId = 0;

@Component({
  selector: 'input[appInput]',
  standalone: true,
  template: '',
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class.app-required-input]': 'isRequiredByForm',
    '[attr.aria-required]': 'isRequiredByForm ? "true" : null',
    '(beforeinput)': 'checkLengthAttempt($event)',
    '(input)': 'clearLengthAttempt()',
    '(blur)': 'onBlur()',
    '(invalid)': 'onInvalid()',
  },
  styles: [`
    input[appInput]:not([type='checkbox']):not([type='radio']):not([type='hidden']):not([type='range']):not([type='color']) {
      border-inline-start: 3px solid var(--input-accent, var(--accent));
    }
    input[appInput][aria-invalid='true'] { --input-accent: var(--danger); }
    input[appInput].app-input-invalid { --input-accent: var(--danger); }
    .app-input-error {
      display: block;
      color: var(--danger);
      font-size: 0.8125rem;
      line-height: 1.35;
    }

    .app-required-mark {
      margin-inline-start: 0.2em;
      color: var(--danger);
      font-weight: 700;
    }
  `],
})
export class InputComponent {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly ngControl = inject(NgControl, { self: true, optional: true });
  private readonly reactiveForm = inject(FormGroupDirective, { optional: true });
  private readonly templateForm = inject(NgForm, { optional: true });
  private readonly renderer = inject(Renderer2);
  private readonly errorId = `app-input-error-${++nextErrorId}`;
  private messageNode?: HTMLElement;
  private labelText?: { node: Node; wrapper: HTMLElement };
  private renderedMessage = '';
  private nativeTouched = false;
  private attemptedMaximum = false;

  constructor() {
    afterRender(() => {
      this.renderRequiredMark();
      this.renderError();
    });
    inject(DestroyRef).onDestroy(() => {
      this.removeRequiredMark();
      this.removeMessage();
    });
  }

  private renderRequiredMark(): void {
    const input = this.element.nativeElement;
    if (!(input.required || this.isRequiredByForm)) {
      this.removeRequiredMark();
      return;
    }
    if (this.labelText) return;

    const label = input.labels?.item(0);
    if (!label) return;
    const walker = label.ownerDocument.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !node.textContent?.trim()) node = walker.nextNode();
    const parent = node?.parentNode;
    if (!node || !parent) return;

    const wrapper = this.renderer.createElement('span') as HTMLElement;
    const mark = this.renderer.createElement('span');
    this.renderer.addClass(mark, 'app-required-mark');
    this.renderer.setAttribute(mark, 'aria-hidden', 'true');
    this.renderer.appendChild(mark, this.renderer.createText('*'));
    this.renderer.insertBefore(parent, wrapper, node);
    this.renderer.appendChild(wrapper, node);
    this.renderer.appendChild(wrapper, mark);
    this.labelText = { node, wrapper };
  }

  private removeRequiredMark(): void {
    if (!this.labelText) return;
    const { node, wrapper } = this.labelText;
    const parent = this.renderer.parentNode(wrapper);
    if (parent) {
      this.renderer.insertBefore(parent, node, wrapper);
      this.renderer.removeChild(parent, wrapper);
    }
    this.labelText = undefined;
  }

  checkLengthAttempt(event: InputEvent): void {
    const input = this.element.nativeElement;
    const inserted = event.data ?? event.dataTransfer?.getData('text/plain');
    if (!event.inputType.startsWith('insert') || inserted == null || input.maxLength < 0) return;
    const selectionStart = input.selectionStart;
    const selectionEnd = input.selectionEnd;
    const selectedLength = selectionStart == null || selectionEnd == null ? 0 : selectionEnd - selectionStart;
    const nextLength = input.value.length - selectedLength + inserted.length;
    this.attemptedMaximum = nextLength > input.maxLength;
  }

  clearLengthAttempt(): void {
    if (this.value.length !== this.element.nativeElement.maxLength) this.attemptedMaximum = false;
  }

  onBlur(): void {
    this.nativeTouched = true;
    this.attemptedMaximum = false;
  }

  onInvalid(): void {
    this.nativeTouched = true;
  }

  private generalError(): string {
    const input = this.element.nativeElement;
    const control = this.ngControl?.control;
    if (input.disabled || control?.disabled || input.type === 'hidden') return '';

    const errors = control?.errors;
    const submitted = this.reactiveForm?.submitted || this.templateForm?.submitted;
    const touched = control ? control.touched : this.nativeTouched;
    if ((touched || submitted) && (errors?.['required'] || input.validity.valueMissing)) return 'Campo requerido';

    const minimum = errors?.['minlength']?.requiredLength ?? Math.max(
      this.isRequiredByForm || input.required ? 1 : 0, input.minLength,
    );
    const maximum = errors?.['maxlength']?.requiredLength ?? input.maxLength;
    if (errors?.['maxlength'] || input.validity.tooLong || this.attemptedMaximum) {
      return `Longitud máxima superada, el campo acepta valores entre ${minimum} y ${maximum} de largo`;
    }
    if ((touched || submitted) && (errors?.['minlength'] || input.validity.tooShort)) {
      return maximum < 0
        ? `Longitud mínima no alcanzada, el campo requiere al menos ${minimum} caracteres`
        : `Longitud mínima no alcanzada, el campo acepta valores entre ${minimum} y ${maximum} de largo`;
    }
    if (errors?.['nameContainsNumber']) return 'El nombre o apellido no puede contener números.';
    if ((touched || submitted) && (errors?.['email'] || input.type === 'email' && input.validity.typeMismatch)) {
      return 'Ingresa un correo electrónico válido.';
    }
    return '';
  }

  private renderError(): void {
    const input = this.element.nativeElement;
    const message = this.generalError();
    if (!message && !this.messageNode) return;
    const descriptions = new Set((input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean));
    if (!message) {
      this.removeMessage();
      this.renderer.removeClass(input, 'app-input-invalid');
      descriptions.delete(this.errorId);
      if (descriptions.size) this.renderer.setAttribute(input, 'aria-describedby', [...descriptions].join(' '));
      else this.renderer.removeAttribute(input, 'aria-describedby');
      return;
    }

    if (!this.messageNode) {
      const anchor = input.closest('.password') ?? input;
      const parent = this.renderer.parentNode(anchor);
      if (!parent) return;
      const node = this.renderer.createElement('small') as HTMLElement;
      this.renderer.setAttribute(node, 'id', this.errorId);
      this.renderer.addClass(node, 'app-input-error');
      this.renderer.setAttribute(node, 'aria-live', 'polite');
      this.renderer.insertBefore(parent, node, this.renderer.nextSibling(anchor));
      this.messageNode = node;
      this.renderer.addClass(input, 'app-input-invalid');
    }
    if (this.renderedMessage !== message) {
      this.renderer.setProperty(this.messageNode, 'textContent', message);
      this.renderedMessage = message;
    }
    if (!descriptions.has(this.errorId)) {
      descriptions.add(this.errorId);
      this.renderer.setAttribute(input, 'aria-describedby', [...descriptions].join(' '));
    }
  }

  private removeMessage(): void {
    if (!this.messageNode) return;
    const parent = this.renderer.parentNode(this.messageNode);
    if (parent) this.renderer.removeChild(parent, this.messageNode);
    this.messageNode = undefined;
    this.renderedMessage = '';
  }

  get isRequiredByForm(): boolean {
    const control = this.ngControl?.control;
    return control?.hasValidator(Validators.required) === true
      || control?.hasValidator(Validators.requiredTrue) === true;
  }

  get value(): string {
    return this.element.nativeElement.value;
  }
}
