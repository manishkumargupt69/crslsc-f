import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { TranslationService } from '@/core/i18n/translation.service';
import { FilterDef } from '../models/reports.models';
import { translateFilterPlaceholder } from '../models/reports.util';

@Component({
  selector: 'rpt-number-filter',
  standalone: true,
  imports: [ReactiveFormsModule, InputNumberModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-inputNumber
      [formControl]="control()"
      [min]="def().min ?? 0"
      [max]="def().max ?? 100"
      [maxFractionDigits]="2"
      [placeholder]="placeholder()"
      [inputId]="def().key"
      class="w-full"
      [style]="{ width: '100%' }"
      [inputStyle]="{ width: '100%', height: '32px', fontSize: '12px', padding: '0.25rem 0.6rem' }" />
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
    :host ::ng-deep .p-inputnumber {
      width: 100%;
    }
  `],
})
export class NumberFilterComponent {
  private readonly i18n = inject(TranslationService);

  readonly def = input.required<FilterDef>();
  readonly control = input.required<FormControl>();

  readonly placeholder = computed(() => {
    this.i18n.language();
    return translateFilterPlaceholder(this.i18n, this.def());
  });
}
