import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-active-filter',
  template: `
    <label>
      <input #toggle type="checkbox" [checked]="activeOnly === undefined"
        (change)="activeOnlyChange.emit(toggle.checked ? undefined : true)" />
      Mostrar inactivos
    </label>
  `,
  styles: [`
    :host { display: block; margin-block: .75rem; }
    label { display: inline-flex; align-items: center; gap: .5rem; cursor: pointer; font-size: .9rem; }
    input { width: 1rem; height: 1rem; margin: 0; accent-color: var(--primary); }
  `],
})
export class ActiveFilterComponent {
  @Input() activeOnly: true | undefined = true;
  @Output() readonly activeOnlyChange = new EventEmitter<true | undefined>();
}
