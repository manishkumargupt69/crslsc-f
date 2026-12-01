import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal, effect } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { InputNumberModule } from 'primeng/inputnumber';
import { TableModule } from 'primeng/table';
import { TranslationService } from '@/core/i18n/translation.service';
import { FilterFieldComponent } from '../filters/filter-field.component';
import { FilterDef, ReportDef } from '../models/reports.models';
import { ReportForm } from '../services/report-form.factory';

interface WeightageRow {
  sno: number;
  key: string;
  coreParameter: string;
  subLabel: string;
}

const WEIGHTAGE_ROWS: WeightageRow[] = [
  {
    sno: 1,
    key: 'statutoryBharat',
    coreParameter: 'Essential Indian Regulatory Mandates',
    subLabel: 'Statutory - Bharat'
  },
  {
    sno: 2,
    key: 'sectorMandatory',
    coreParameter: 'Industry-Specific User Requirements',
    subLabel: 'Sector Mandatory'
  },
  {
    sno: 3,
    key: 'statutoryGlobal',
    coreParameter: 'Global Compliance Standards and Mandates',
    subLabel: 'Statutory - Global'
  },
  {
    sno: 4,
    key: 'sectorPreferred',
    coreParameter: 'Industry-Specific Preferences',
    subLabel: 'Sector Specific Preferred'
  },
  {
    sno: 5,
    key: 'clientSpecific',
    coreParameter: 'Tailored Additional Requirements',
    subLabel: 'Client Specific'
  }
];

@Component({
  selector: 'rpt-shipper-report-panel',
  standalone: true,
  imports: [ReactiveFormsModule, InputNumberModule, TableModule, FilterFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form()" (ngSubmit)="$event.preventDefault()" class="flex flex-col gap-4">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        @for (f of generalFilters(); track f.key) {
          <rpt-filter-field [def]="f" [control]="getControl(f.key)" />
        }
      </div>

      <div class="w-full max-w-2xl">
        <p-table [value]="weightageRows" styleClass="p-datatable-sm p-datatable-gridlines">
          <ng-template pTemplate="header">
            <tr>
              <th class="text-center w-14">{{ t('label.sNo', 'S.No.') }}</th>
              <th>{{ t('label.coreParameters', 'Core Parameters') }}</th>
              <th class="w-36 text-center">{{ t('label.weightageLabel', 'Weightage') }} (%)</th>
            </tr>
          </ng-template>
          <ng-template pTemplate="body" let-row>
            <tr>
              <td class="text-center font-medium w-14">{{ row.sno }}</td>
              <td>
                <div class="font-medium text-xs text-surface-800 dark:text-surface-100">{{ row.coreParameter }}</div>
                <div class="text-[11px] text-surface-500">{{ row.subLabel }}</div>
              </td>
              <td class="w-36">
                <p-inputNumber
                  [formControl]="getControl(row.key)"
                  [min]="0"
                  [max]="100"
                  [maxFractionDigits]="2"
                  [inputId]="'weightage_' + row.key"
                  class="w-full"
                  [style]="{ width: '100%' }"
                  [inputStyle]="{ width: '100%', height: '30px', fontSize: '12px', textAlign: 'right', padding: '0.25rem 0.5rem' }" />
              </td>
            </tr>
          </ng-template>
          <ng-template pTemplate="footer">
            <tr>
              <td colspan="2" class="text-right font-semibold text-xs">{{ t('label.total', 'Total') }}</td>
              <td class="text-right font-bold text-xs w-36"
                [class.text-emerald-600]="totalWeightage() === 100"
                [class.text-red-600]="totalWeightage() !== 100">
                {{ totalWeightage() }}%
              </td>
            </tr>
          </ng-template>
        </p-table>
        @if (totalWeightage() !== 100) {
          <small class="block mt-1 text-red-600 text-xs font-medium">
            {{ t('label.weightageTotalMustBe100', 'Total weightage should be 100%.') }}
          </small>
        }
      </div>
    </form>
  `,
})
export class ShipperReportPanelComponent {
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly report = input.required<ReportDef>();
  readonly form = input.required<ReportForm>();

  readonly weightageRows = WEIGHTAGE_ROWS;
  readonly totalWeightage = signal(100);

  readonly generalFilters = computed<FilterDef[]>(() => {
    const group = this.report().filterGroups.find((g) => g.id === 'general');
    return group?.filters ?? [];
  });

  constructor() {
    effect((onCleanup) => {
      const f = this.form();
      const weightageControls = WEIGHTAGE_ROWS
        .map((row) => f.controls[row.key])
        .filter((ctrl): ctrl is FormControl => Boolean(ctrl));

      const updateTotal = () => {
        const sum = weightageControls.reduce((acc, ctrl) => acc + (Number(ctrl.value) || 0), 0);
        this.totalWeightage.set(Math.round(sum * 100) / 100);
      };

      updateTotal();

      if (weightageControls.length > 0) {
        const sub = merge(...weightageControls.map((ctrl) => ctrl.valueChanges))
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe(() => updateTotal());
        onCleanup(() => sub.unsubscribe());
      }
    });
  }

  getControl(key: string): FormControl {
    return this.form().controls[key] as FormControl;
  }
}
