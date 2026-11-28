import { InjectionToken } from '@angular/core';
import { TranslationService } from '@/core/i18n/translation.service';
import { CategoryDef, FilterDef, FilterGroupDef, FilterVisibility, ReportDef } from './reports.models';

/** Override if the app prefixes API calls itself (e.g. environment.apiUrl). */
export const REPORTS_API_BASE = new InjectionToken<string>('REPORTS_API_BASE', {
  providedIn: 'root',
  factory: () => '',
});

export const flattenFilters = (r: ReportDef): FilterDef[] => r.filterGroups.flatMap(g => g.filters);

export const isUnresolvedEndpoint = (e?: string): boolean => !e || e.startsWith('EXISTING_');

/** Relative endpoints only – never call another origin from JSON. */
export const isSafeEndpoint = (e: string): boolean => !/^([a-z][a-z0-9+.-]*:)?\/\//i.test(e) && !/^javascript:/i.test(e);

export function parseYmd(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

/** Local yyyy-MM-dd (toISOString would shift the day in IST). */
export function toYmd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const isEmpty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && !v.length);

export function isVisible(v: FilterVisibility | undefined, values: Record<string, unknown>): boolean {
  if (!v) return true;
  const cur = values[v.key];
  switch (v.operator ?? 'eq') {
    case 'eq': return cur === v.value;
    case 'neq': return cur !== v.value;
    case 'in': return Array.isArray(v.value) && v.value.includes(cur);
    case 'notEmpty': return !isEmpty(cur);
    case 'empty': return isEmpty(cur);
    default: return true;
  }
}

/**
 * Merges a base reusable filter definition with report-specific overrides.
 * Any property set in override takes precedence over base.
 * Deep-merges object properties like payload and validation.
 */
export function mergeFilterDef(base: FilterDef, override: Partial<FilterDef>): FilterDef {
  const result: any = { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v === undefined) continue;
    if (
      v !== null &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      typeof result[k] === 'object' &&
      !Array.isArray(result[k])
    ) {
      result[k] = { ...result[k], ...v };
    } else {
      result[k] = v;
    }
  }
  return result as FilterDef;
}

/**
 * Translates a filter label using TranslationService:
 * 1. Uses explicit `labelKey` if provided.
 * 2. If `label` contains a dot (e.g. "label.customer"), treats it as a key.
 * 3. Checks standard project namespace `label.<key>`.
 * 4. Falls back to `label` or `key`.
 */
export function translateFilterLabel(i18n: TranslationService, f: FilterDef): string {
  if (f.labelKey) {
    return i18n.translate(f.labelKey, f.label ?? f.key);
  }
  if (f.label && f.label.includes('.')) {
    return i18n.translate(f.label, f.label);
  }
  if (f.key) {
    const keyCandidate = `label.${f.key}`;
    const translated = i18n.translate(keyCandidate, '');
    if (translated && translated !== keyCandidate) {
      return translated;
    }
  }
  return f.label ? i18n.translate(f.label, f.label) : f.key;
}

/**
 * Translates a filter placeholder using TranslationService:
 * 1. Uses explicit `placeholderKey` if provided.
 * 2. If `placeholder` contains a dot, treats it as a key.
 * 3. Falls back to `placeholder`.
 */
export function translateFilterPlaceholder(i18n: TranslationService, f: FilterDef): string {
  if (f.placeholderKey) {
    return i18n.translate(f.placeholderKey, f.placeholder ?? '');
  }
  if (f.placeholder && f.placeholder.includes('.')) {
    return i18n.translate(f.placeholder, f.placeholder);
  }
  return f.placeholder ? i18n.translate(f.placeholder, f.placeholder) : '';
}

/**
 * Translates a filter group label using TranslationService.
 */
export function translateGroupLabel(i18n: TranslationService, g: FilterGroupDef): string {
  if (g.labelKey) {
    return i18n.translate(g.labelKey, g.label ?? g.id);
  }
  if (g.label && g.label.includes('.')) {
    return i18n.translate(g.label, g.label);
  }
  if (g.id) {
    const keyCandidate = `label.${g.id}`;
    const translated = i18n.translate(keyCandidate, '');
    if (translated && translated !== keyCandidate) {
      return translated;
    }
  }
  return g.label ? i18n.translate(g.label, g.label) : g.id;
}

/**
 * Translates a report name using TranslationService.
 */
export function translateReportName(i18n: TranslationService, r: ReportDef): string {
  if (r.nameKey) {
    return i18n.translate(r.nameKey, r.name ?? r.id);
  }
  if (r.name && r.name.includes('.')) {
    return i18n.translate(r.name, r.name);
  }
  return r.name ? i18n.translate(r.name, r.name) : r.id;
}

/**
 * Translates a category module label using TranslationService.
 */
export function translateCategoryLabel(i18n: TranslationService, c: CategoryDef): string {
  if (c.labelKey) {
    return i18n.translate(c.labelKey, c.label ?? c.id);
  }
  if (c.label && c.label.includes('.')) {
    return i18n.translate(c.label, c.label);
  }
  return c.label ? i18n.translate(c.label, c.label) : c.id;
}
