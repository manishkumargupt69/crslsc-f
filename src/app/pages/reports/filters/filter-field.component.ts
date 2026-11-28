import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { TranslationService } from '@/core/i18n/translation.service';
import { FilterDef } from '../models/reports.models';
import { translateFilterLabel } from '../models/reports.util';
import { FILTER_RENDERERS } from './filter-registry';

@Component({
  selector: 'rpt-filter-field',
  standalone: true,
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.grid-column]': 'gridColumnStyle()',
    '[class.is-invalid]': 'isInvalid()',
  },
  template: `
    <div class="form-field rpt-field">
      <label class="rpt-field__label" [attr.for]="def().key">
        {{ displayLabel() }}@if (isRequired()) {<span class="rpt-field__req" aria-hidden="true"> *</span>}
      </label>
      @if (renderer(); as cmp) {
        <ng-container *ngComponentOutlet="cmp; inputs: { def: def(), control: control() }" />
      } @else {
        <small class="text-xs text-red-500">Unsupported filter type "{{ def().type }}"</small>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-width: 0;
    }
    .rpt-field {
      display: flex;
      flex-direction: column;
      gap: 3.5px;
      min-width: 0;
    }
    .rpt-field__label {
      margin: 0;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--text-color, #334155);
      line-height: 1.2;
    }
    .rpt-field__req {
      color: var(--red-500, #dc2626);
      font-weight: 700;
    }
    :host.is-invalid ::ng-deep {
      .lazy-dropdown-wrapper .lazy-dropdown-trigger,
      .lms-wrapper .lms-trigger,
      .p-datepicker,
      .p-select,
      .p-multiselect,
      .p-inputtext {
        border-color: #ef4444 !important;
      }
    }
    :host ::ng-deep {
      .p-select,
      .p-multiselect,
      .p-inputtext:not(.p-datepicker-input) {
        height: 32px !important;
        min-height: 32px !important;
        font-size: 0.8125rem !important;
      }
      .p-select-label,
      .p-multiselect-label {
        padding: 0.25rem 0.5rem !important;
        font-size: 0.8125rem !important;
        line-height: 1.5 !important;
      }
    }
  `],
})
export class FilterFieldComponent {
  private readonly i18n = inject(TranslationService);

  readonly def = input.required<FilterDef>();
  readonly control = input.required<FormControl>();

  readonly displayLabel = computed(() => {
    this.i18n.language();
    return translateFilterLabel(this.i18n, this.def());
  });

  readonly isInvalid = computed(() => {
    const c = this.control();
    return !!(c && c.invalid && (c.touched || c.dirty));
  });

  readonly isRequired = computed(() => {
    const d = this.def();
    const c = this.control();
    return (
      d?.required === true ||
      (d?.required as any) === 'true' ||
      (c && typeof c.hasValidator === 'function' && c.hasValidator(Validators.required))
    );
  });

  readonly renderer = computed(() => {
    const d = this.def();
    if (
      d.type === 'lazy-dropdown' ||
      d.type === 'lazy-select' ||
      d.type === 'lazy-multiselect' ||
      d.type === 'lazy-multi-select' ||
      d.source?.type === 'lazy'
    ) {
      return FILTER_RENDERERS['lazy-dropdown'] ?? null;
    }
    if (!d.type) return null;
    return FILTER_RENDERERS[d.type] ?? null;
  });

  readonly gridColumnStyle = computed(() => {
    const cs = this.def().colSpan;
    if (!cs) return null;
    if (cs === 'full') return '1 / -1';
    return `span ${cs}`;
  });
}
