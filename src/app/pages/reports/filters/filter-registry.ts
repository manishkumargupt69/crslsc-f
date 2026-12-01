import { Type } from '@angular/core';
import { FilterType } from '../models/reports.models';
import { DateFilterComponent } from './date-filter.component';
import { LazyDropdownFilterComponent } from './lazy-dropdown-filter.component';
import { NumberFilterComponent } from './number-filter.component';
import { SelectFilterComponent } from './select-filter.component';

/**
 * Add a new filter type = 1 component (inputs: def, control) + 1 line here
 * + the type name in SUPPORTED_FILTER_TYPES (reports-config.service.ts).
 */
export const FILTER_RENDERERS: Partial<Record<FilterType, Type<unknown>>> = {
  number: NumberFilterComponent,
  select: SelectFilterComponent,
  date: DateFilterComponent,
  'lazy-dropdown': LazyDropdownFilterComponent,
  'lazy-select': LazyDropdownFilterComponent,
  'lazy-multiselect': LazyDropdownFilterComponent,
  'lazy-multi-select': LazyDropdownFilterComponent,
};
