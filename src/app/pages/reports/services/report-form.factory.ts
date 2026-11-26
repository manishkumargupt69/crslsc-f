import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { FilterDef, ReportDef } from '../models/reports.models';
import { flattenFilters, parseYmd } from '../models/reports.util';

export type ReportForm = FormGroup<Record<string, FormControl<any>>>;

export function defaultValueOf(f: FilterDef): unknown {
  const v = f.defaultValue ?? null;
  if (f.type === 'date' && typeof v === 'string') return parseYmd(v);
  if (v === null && (f.type === 'multi-select' || f.multiple || f.type === 'lazy-multiselect' || f.type === 'lazy-multi-select' || (f.type === 'select' && f.multiple))) return [];
  return v;
}

export function defaultsOf(r: ReportDef): Record<string, unknown> {
  return Object.fromEntries(flattenFilters(r).map(f => [f.key, defaultValueOf(f)]));
}

const arrayRequired: ValidatorFn = c => (Array.isArray(c.value) && c.value.length ? null : { required: true });

const time = (v: unknown) => (v instanceof Date ? v.getTime() : NaN);

function compare(otherKey: string, otherLabel: string, op: 'gte' | 'lte'): ValidatorFn {
  const name = op === 'gte' ? 'greaterThanOrEqual' : 'lessThanOrEqual';
  return (c: AbstractControl): ValidationErrors | null => {
    const a = time(c.value);
    const b = time(c.parent?.get(otherKey)?.value);
    if (isNaN(a) || isNaN(b)) return null;
    return (op === 'gte' ? a >= b : a <= b) ? null : { [name]: otherLabel };
  };
}

export function buildReportForm(r: ReportDef): ReportForm {
  const filters = flattenFilters(r);
  const labels = Object.fromEntries(filters.map(f => [f.key, f.label ?? f.key]));
  const controls: Record<string, FormControl<any>> = {};

  for (const f of filters) {
    const v: ValidatorFn[] = [];
    const isRequired = f.required === true || (f.required as any) === 'true';
    const isMulti = !!f.multiple || f.type === 'multi-select' || f.type === 'lazy-multiselect' || f.type === 'lazy-multi-select';
    if (isRequired) v.push(isMulti ? arrayRequired : Validators.required);
    const val = f.validation;
    if (val?.min != null) v.push(Validators.min(val.min));
    if (val?.max != null) v.push(Validators.max(val.max));
    if (val?.pattern) v.push(Validators.pattern(val.pattern));
    if (val?.greaterThanOrEqual) {
      v.push(compare(val.greaterThanOrEqual, labels[val.greaterThanOrEqual] ?? val.greaterThanOrEqual, 'gte'));
    }
    if (val?.lessThanOrEqual) {
      v.push(compare(val.lessThanOrEqual, labels[val.lessThanOrEqual] ?? val.lessThanOrEqual, 'lte'));
    }
    controls[f.key] = new FormControl({ value: defaultValueOf(f), disabled: !!f.disabled }, v);
  }
  const form = new FormGroup(controls);

  // re-validate dependent controls when the referenced control changes
  for (const f of filters) {
    for (const ref of [f.validation?.greaterThanOrEqual, f.validation?.lessThanOrEqual]) {
      if (ref) form.controls[ref]?.valueChanges.subscribe(() => form.controls[f.key].updateValueAndValidity({ emitEvent: false }));
    }
  }
  return form;
}

export function errorMessage(f: FilterDef, e: ValidationErrors | null, label?: string): string {
  if (!e) return '';
  const lbl = label || f.label || f.key;
  if (e['required']) return `${lbl} is required`;
  if (e['greaterThanOrEqual']) return `${lbl} must be on or after ${e['greaterThanOrEqual']}`;
  if (e['lessThanOrEqual']) return `${lbl} must be on or before ${e['lessThanOrEqual']}`;
  if (e['min']) return `${lbl} must be at least ${e['min'].min}`;
  if (e['max']) return `${lbl} must be at most ${e['max'].max}`;
  return `${lbl} is invalid`;
}
