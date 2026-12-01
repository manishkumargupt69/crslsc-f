import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { FilterDef } from '../models/reports.models';
import { translateFilterPlaceholder } from '../models/reports.util';

@Component({
  selector: 'rpt-lazy-dropdown-filter',
  standalone: true,
  imports: [ReactiveFormsModule, LazyDropdownComponent, LazyMultiselectDropdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isMultiple()) {
      <app-lazy-multiselect-dropdown
        [formControl]="control()"
        [endpoint]="endpoint()"
        [payload]="currentPayload()"
        [optionLabel]="optionLabel()"
        [optionValue]="optionValue()"
        [labelField]="labelField()"
        [placeholder]="placeholder()"
        [disabled]="!!def().disabled"
        class="w-full">
      </app-lazy-multiselect-dropdown>
    } @else {
      <app-lazy-dropdown
        [formControl]="control()"
        [endpoint]="endpoint()"
        [payload]="currentPayload()"
        [optionLabel]="optionLabel()"
        [optionValue]="optionValue()"
        [labelField]="labelField()"
        [placeholder]="placeholder()"
        [showClear]="def().clearable !== false"
        [disabled]="!!def().disabled"
        class="w-full">
      </app-lazy-dropdown>
    }
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
    :host ::ng-deep {
      .lazy-dropdown-wrapper .lazy-dropdown-trigger {
        height: 32px !important;
        min-height: 32px !important;
        padding: 0.25rem 0.5rem !important;
      }
      .lazy-dropdown-wrapper .lazy-dropdown-trigger .lazy-dropdown-value {
        font-size: 0.8125rem !important;
      }
      .lms-wrapper .lms-trigger {
        height: 32px !important;
        min-height: 32px !important;
        padding: 0.15rem 0.45rem !important;
      }
    }
  `],
})
export class LazyDropdownFilterComponent {
  private readonly i18n = inject(TranslationService);

  readonly def = input.required<FilterDef>();
  readonly control = input.required<FormControl>();

  readonly currentPayload = signal<any>({});

  readonly placeholder = computed(() => {
    this.i18n.language();
    const p = translateFilterPlaceholder(this.i18n, this.def());
    return p || this.i18n.translate('common.select', 'Select');
  });

  readonly isMultiple = computed(() => {
    const d = this.def();
    return d.multiple === true || d.type === 'lazy-multiselect' || d.type === 'lazy-multi-select';
  });

  readonly endpoint = computed(() => {
    const d = this.def();
    return d.endpoint || d.source?.endpoint || '';
  });

  readonly optionLabel = computed(() => {
    const d = this.def();
    return d.optionLabel || d.source?.labelField || 'nameCode';
  });

  readonly optionValue = computed(() => {
    const d = this.def();
    return d.optionValue || d.source?.valueField || 'id';
  });

  readonly labelField = computed(() => {
    const d = this.def();
    return d.labelField || d.source?.labelField || 'nameCode';
  });

  constructor() {
    effect(onCleanup => {
      const d = this.def();
      const ctrl = this.control();
      const basePayload = d.payload || (d.source as any)?.payload || {};

      const syncPayload = () => {
        const depKey = d.dependsOn || (d.source as any)?.dependsOn;
        if (depKey && ctrl.parent) {
          const depCtrl = ctrl.parent.get(depKey);
          const depVal = depCtrl?.value;
          const depFilter = Array.isArray(depVal)
            ? (depVal.length > 0 ? { in: depVal } : undefined)
            : depVal;
          const filterKey = d.dependsOnParam || depKey;
          const mergedFilters = {
            ...(basePayload.filters || {}),
            ...(depFilter !== undefined && depFilter !== null && depFilter !== '' ? { [filterKey]: depFilter } : {}),
          };
          this.currentPayload.set({
            ...basePayload,
            ...(Object.keys(mergedFilters).length > 0 ? { filters: mergedFilters } : {}),
          });
        } else {
          this.currentPayload.set({ ...basePayload });
        }
      };

      syncPayload();

      const depKey = d.dependsOn || (d.source as any)?.dependsOn;
      if (depKey && ctrl.parent) {
        const depCtrl = ctrl.parent.get(depKey);
        if (depCtrl) {
          const sub = depCtrl.valueChanges.subscribe(() => {
            // Reset child selection when parent changes
            ctrl.setValue(this.isMultiple() ? [] : null);
            syncPayload();
          });
          onCleanup(() => sub.unsubscribe());
        }
      }
    });
  }
}
