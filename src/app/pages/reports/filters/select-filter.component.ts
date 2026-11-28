import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { TranslationService } from '@/core/i18n/translation.service';
import { FilterDef, FilterOption } from '../models/reports.models';
import { translateFilterPlaceholder } from '../models/reports.util';
import { FilterOptionsService } from '../services/filter-options.service';

@Component({
  selector: 'rpt-select-filter',
  standalone: true,
  imports: [ReactiveFormsModule, Select, MultiSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (def().multiple) {
      <p-multiselect
        [formControl]="control()" [options]="options()" optionLabel="label" optionValue="value"
        [placeholder]="placeholder()" [filter]="!!def().searchable" [showClear]="!!def().clearable"
        [loading]="loading()" display="chip" appendTo="body" styleClass="w-full" [inputId]="def().key" />
    } @else {
      <p-select
        [formControl]="control()" [options]="options()" optionLabel="label" optionValue="value"
        [placeholder]="placeholder()" [filter]="!!def().searchable" [showClear]="!!def().clearable"
        [loading]="loading()" appendTo="body" styleClass="w-full" [inputId]="def().key" />
    }
    @if (loadError()) { <small class="rpt-filter__err">Unable to load options</small> }
  `,
  styles: [`.rpt-filter__err{color:var(--red-500,#dc2626)}`],
})
export class SelectFilterComponent {
  readonly def = input.required<FilterDef>();
  readonly control = input.required<FormControl>();

  private svc = inject(FilterOptionsService);
  private readonly i18n = inject(TranslationService);

  readonly placeholder = computed(() => {
    this.i18n.language();
    return translateFilterPlaceholder(this.i18n, this.def());
  });

  readonly options = signal<FilterOption[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal(false);

  constructor() {
    effect(onCleanup => {
      const source = this.def().source;
      if (!source) return;
      this.loading.set(true);
      this.loadError.set(false);
      const sub = this.svc.options$(source).subscribe({
        next: o => { this.options.set(o); this.loading.set(false); },
        error: () => { this.options.set([]); this.loadError.set(true); this.loading.set(false); },
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
}
