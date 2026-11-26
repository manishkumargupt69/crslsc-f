import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DatePicker } from 'primeng/datepicker';
import { TranslationService } from '@/core/i18n/translation.service';
import { FilterDef } from '../models/reports.models';
import { translateFilterPlaceholder } from '../models/reports.util';

@Component({
  selector: 'rpt-date-filter',
  standalone: true,
  imports: [ReactiveFormsModule, DatePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-datepicker
      [formControl]="control()"
      dateFormat="dd-M-yy"
      [showIcon]="true"
      [showOnFocus]="false"
      [showButtonBar]="true"
      [showClear]="!!def().clearable"
      [placeholder]="placeholder()"
      appendTo="body"
      class="w-full"
      [style]="{ width: '100%' }"
      [inputId]="def().key" />
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
    :host ::ng-deep {
      p-datepicker {
        display: block !important;
        width: 100% !important;
        border: none !important;
        padding: 0 !important;
      }
      .p-datepicker {
        display: flex !important;
        align-items: stretch !important;
        width: 100% !important;
        height: 32px !important;
        min-height: 32px !important;
        max-height: 32px !important;
        border: 1px solid #d1d5db !important;
        border-radius: 6px !important;
        background: #ffffff !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
        transition: border-color 0.15s ease, box-shadow 0.15s ease !important;

        &:hover {
          border-color: #6366f1 !important;
        }

        &:focus-within {
          border-color: #6366f1 !important;
          box-shadow: 0 0 0 1px #6366f1 !important;
        }

        &.ng-invalid.ng-touched,
        &.ng-invalid.ng-dirty {
          border-color: #ef4444 !important;
        }

        .p-datepicker-input,
        input {
          flex: 1 1 auto !important;
          width: 100% !important;
          height: 100% !important;
          border: none !important;
          border-radius: 0 !important;
          background: transparent !important;
          padding: 0.25rem 0.6rem !important;
          font-size: 12px !important;
          line-height: 1.25 !important;
          color: #111827 !important;
          box-shadow: none !important;
          outline: none !important;
        }

        .p-datepicker-trigger,
        button {
          flex: 0 0 28px !important;
          width: 28px !important;
          height: 100% !important;
          border: none !important;
          border-left: 1px solid #d1d5db !important;
          border-radius: 0 !important;
          background: #f8fafc !important;
          color: #64748b !important;
          cursor: pointer !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          padding: 0 !important;
          margin: 0 !important;
          box-shadow: none !important;

          &:hover {
            background: #f1f5f9 !important;
            color: #6366f1 !important;
          }

          .pi,
          .p-icon {
            font-size: 11px !important;
            width: 12px !important;
            height: 12px !important;
          }
        }
      }
    }
  `],
})
export class DateFilterComponent {
  private readonly i18n = inject(TranslationService);

  readonly def = input.required<FilterDef>();
  readonly control = input.required<FormControl>();

  readonly placeholder = computed(() => {
    this.i18n.language();
    return translateFilterPlaceholder(this.i18n, this.def());
  });
}
