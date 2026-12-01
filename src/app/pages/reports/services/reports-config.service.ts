import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { CategoryDef, FilterDef, OutputFormatDef, ReportApiDef, ReportDef, ReportsConfig } from '../models/reports.models';
import { flattenFilters, isSafeEndpoint, isUnresolvedEndpoint, mergeFilterDef } from '../models/reports.util';

export const REPORTS_CONFIG_URL = 'assets/reports.config.json';
export const REPORT_FILTERS_CONFIG_URL = 'assets/report-filters.config.json';
export const REPORT_FORMATS_CONFIG_URL = 'assets/report-formats.config.json';

export const DEFAULT_OUTPUT_FORMAT = 'xlsx';

export const DEFAULT_OUTPUT_FORMATS: OutputFormatDef[] = [
  {
    id: 'pdf',
    label: 'PDF',
    extension: 'pdf',
    mimeType: 'application/pdf',
    enabled: true,
    icon: 'file-pdf',
  },
  {
    id: 'xlsx',
    label: 'Excel',
    extension: 'xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    enabled: true,
    icon: 'file-spreadsheet',
  },
  {
    id: 'csv',
    label: 'CSV',
    extension: 'csv',
    mimeType: 'text/csv',
    enabled: true,
    icon: 'file-spreadsheet',
  },
];

export const DEFAULT_FORMAT_MAPPING: Record<string, Record<string, unknown>> = {
  xlsx: { Excel: true },
  excel: { Excel: true },
  pdf: { Pdf: true },
  csv: { Csv: true },
};

export interface ResolvedFormatsConfig {
  defaultOutputFormat: string;
  outputFormats: OutputFormatDef[];
  formatMap: Map<string, OutputFormatDef>;
  formatMapping: Record<string, Record<string, unknown>>;
}

const SUPPORTED_FILTER_TYPES = new Set(['number', 'select', 'date', 'lazy-dropdown', 'lazy-select', 'lazy-multiselect', 'lazy-multi-select']);
const API_PARAM = /^[A-Za-z_][\w.-]*$/;
const byOrder = <T extends { order?: number }>(a: T, b: T) => (a.order ?? 999) - (b.order ?? 999);

@Injectable({ providedIn: 'root' })
export class ReportsConfigService {
  private readonly http = inject(HttpClient);

  load(
    url: string = REPORTS_CONFIG_URL,
    filtersUrl: string = REPORT_FILTERS_CONFIG_URL,
    formatsUrl: string = REPORT_FORMATS_CONFIG_URL
  ): Observable<ReportsConfig> {
    const bust = (u: string) => `${u}?t=${Date.now()}`;
    return forkJoin({
      cfg: this.http.get<ReportsConfig>(bust(url)),
      sharedFilters: this.http.get<any>(bust(filtersUrl)).pipe(
        catchError(err => {
          console.warn('Could not load report-filters.config.json:', err);
          return of({ filters: {} });
        })
      ),
      sharedFormats: this.http.get<any>(bust(formatsUrl)).pipe(
        catchError(err => {
          console.warn('Could not load report-formats.config.json:', err);
          return of(null);
        })
      ),
    }).pipe(
      map(({ cfg, sharedFilters, sharedFormats }) => {
        const filterMap = this.buildFilterMap(sharedFilters);
        const formatsConfig = this.buildFormatsConfig(sharedFormats, cfg);
        return this.normalise(cfg, filterMap, formatsConfig);
      })
    );
  }

  private buildFilterMap(raw: any): Map<string, FilterDef> {
    const map = new Map<string, FilterDef>();
    if (!raw) return map;
    const dict = raw.filters ?? raw;
    if (Array.isArray(dict)) {
      for (const f of dict) {
        if (f && typeof f === 'object' && f.key) map.set(f.key, f);
      }
    } else if (typeof dict === 'object') {
      for (const [k, v] of Object.entries(dict)) {
        if (v && typeof v === 'object') {
          const f = v as FilterDef;
          map.set(f.key || k, { ...f, key: f.key || k });
        }
      }
    }
    return map;
  }

  private buildFormatsConfig(raw: any, rootCfg?: Partial<ReportsConfig>): ResolvedFormatsConfig {
    const defaultOutputFormat =
      rootCfg?.defaultOutputFormat ?? raw?.defaultOutputFormat ?? DEFAULT_OUTPUT_FORMAT;

    const rawList = rootCfg?.outputFormats ?? raw?.outputFormats ?? DEFAULT_OUTPUT_FORMATS;
    let list: OutputFormatDef[] = [];

    if (Array.isArray(rawList)) {
      for (const item of rawList) {
        if (typeof item === 'string') {
          const matched = DEFAULT_OUTPUT_FORMATS.find(f => f.id.toLowerCase() === item.toLowerCase());
          if (matched) {
            list.push({ ...matched });
          } else {
            list.push({
              id: item,
              label: item.toUpperCase(),
              extension: item,
              mimeType: 'application/octet-stream',
              enabled: true,
              icon: 'file',
            });
          }
        } else if (item && typeof item === 'object' && item.id) {
          list.push({ ...item });
        }
      }
    } else if (rawList && typeof rawList === 'object') {
      for (const [k, v] of Object.entries(rawList)) {
        if (v && typeof v === 'object') {
          const f = v as OutputFormatDef;
          list.push({ ...f, id: f.id || k });
        }
      }
    }

    if (!list.length) {
      list = DEFAULT_OUTPUT_FORMATS.map(f => ({ ...f }));
    }

    const formatMap = new Map<string, OutputFormatDef>();
    for (const def of DEFAULT_OUTPUT_FORMATS) {
      formatMap.set(def.id.toLowerCase(), { ...def });
    }
    for (const f of list) {
      formatMap.set(f.id.toLowerCase(), f);
      if (f.id.toLowerCase() === 'xlsx') {
        if (!formatMap.has('excel')) formatMap.set('excel', f);
        if (!formatMap.has('xls')) formatMap.set('xls', f);
      }
    }

    const formatMapping: Record<string, Record<string, unknown>> = {
      ...DEFAULT_FORMAT_MAPPING,
      ...(raw?.formatMapping ?? {}),
      ...(rootCfg?.formatMapping ?? {}),
    };

    return {
      defaultOutputFormat,
      outputFormats: list,
      formatMap,
      formatMapping,
    };
  }

  private normalise(
    cfg: ReportsConfig,
    filterMap: Map<string, FilterDef>,
    formatsConfig: ResolvedFormatsConfig
  ): ReportsConfig {
    if (!cfg || cfg.module !== 'reports' || !Array.isArray(cfg.categories)) {
      throw new Error('Invalid reports configuration');
    }
    const categories: CategoryDef[] = cfg.categories
      .filter(c => c.enabled !== false)
      .sort(byOrder)
      .map(c => ({
        ...c,
        reports: (c.reports ?? [])
          .filter(r => r.enabled !== false)
          .sort(byOrder)
          .map(r => this.normaliseReport(r, filterMap, formatsConfig)),
      }));
    return { ...cfg, categories };
  }

  private normaliseReport(
    r: ReportDef,
    filterMap: Map<string, FilterDef>,
    formatsConfig: ResolvedFormatsConfig
  ): ReportDef {
    const issues: string[] = [];
    const filterGroups = [...(r.filterGroups ?? [])].sort(byOrder).map(g => ({
      ...g,
      columns: Math.min(Math.max(g.columns ?? 1, 1), 4),
      filters: (g.filters ?? [])
        .map((f, idx) => this.resolveFilter(f, idx, filterMap, issues))
        .sort(byOrder),
    }));

    const rawFormats = r.outputFormats ?? r.formats;
    let resolvedFormats: OutputFormatDef[];
    if (rawFormats == null) {
      resolvedFormats = formatsConfig.outputFormats.map(f => ({ ...f }));
    } else if (typeof rawFormats === 'string') {
      resolvedFormats = [this.resolveFormat(rawFormats, formatsConfig)];
    } else if (Array.isArray(rawFormats)) {
      if (rawFormats.length === 0) {
        resolvedFormats = formatsConfig.outputFormats.map(f => ({ ...f }));
      } else {
        resolvedFormats = rawFormats.map(f => this.resolveFormat(f, formatsConfig));
      }
    } else {
      resolvedFormats = formatsConfig.outputFormats.map(f => ({ ...f }));
    }

    const outputFormats = resolvedFormats.filter(f => f && f.enabled !== false);

    let defaultOutputFormat = r.defaultOutputFormat ?? formatsConfig.defaultOutputFormat ?? DEFAULT_OUTPUT_FORMAT;
    if (outputFormats.length && !outputFormats.some(f => f.id.toLowerCase() === defaultOutputFormat.toLowerCase())) {
      defaultOutputFormat = outputFormats[0]?.id;
    }

    const api: ReportApiDef = {
      ...(r.api ?? { method: 'POST', endpoint: '' }),
    };
    if (!api.method) api.method = 'POST';
    if (!api.endpoint) api.endpoint = '';
    api.formatMapping = {
      ...formatsConfig.formatMapping,
      ...(r.formatMapping ?? {}),
      ...(r.api?.formatMapping ?? {}),
    };

    const out: ReportDef = {
      ...r,
      filterGroups,
      outputFormats,
      defaultOutputFormat,
      api,
      configIssues: issues,
    };

    const filters = flattenFilters(out);
    const keys = new Set<string>();
    for (const f of filters) {
      if (keys.has(f.key)) issues.push(`Duplicate filter key "${f.key}"`);
      keys.add(f.key);
    }
    for (const f of filters) this.checkFilter(f, keys, issues);

    if (!outputFormats.length) issues.push('No output formats enabled');
    if (r.api?.requestMapping && r.api.requestMapping !== 'filters') issues.push(`Unsupported requestMapping "${r.api.requestMapping}"`);

    for (const e of [out.api?.endpoint, ...Object.values(out.api?.endpoints ?? {})]) this.checkEndpoint(e, 'Report API', issues);
    return out;
  }

  private resolveFormat(
    f: OutputFormatDef | string,
    formatsConfig: ResolvedFormatsConfig
  ): OutputFormatDef {
    if (typeof f === 'string') {
      const key = f.toLowerCase();
      const base = formatsConfig.formatMap.get(key);
      if (base) {
        return { ...base };
      }
      return {
        id: f,
        label: f.toUpperCase(),
        extension: f,
        mimeType: 'application/octet-stream',
        enabled: true,
        icon: 'file',
      };
    }

    const baseKey = (f.id ?? '').toLowerCase();
    const base = formatsConfig.formatMap.get(baseKey);
    if (base) {
      return { ...base, ...f };
    }
    return f;
  }

  private resolveFilter(
    f: FilterDef | string,
    index: number,
    filterMap: Map<string, FilterDef>,
    issues: string[]
  ): FilterDef {
    if (typeof f === 'string') {
      const base = filterMap.get(f);
      if (base) {
        return { ...base, order: base.order ?? index + 1 };
      }
      issues.push(`Referenced filter "${f}" not found in report-filters.config.json`);
      return { key: f, label: f, type: 'text', order: index + 1 };
    }

    const refKey = (f as any).ref ?? f.key;
    const base = filterMap.get(refKey);
    if (base) {
      const merged = mergeFilterDef(base, f);
      merged.key = f.key || refKey;
      return merged;
    }

    if (!f.type) {
      issues.push(`Filter "${f.key}": type is missing and no matching filter in report-filters.config.json`);
    }
    return f;
  }

  private checkFilter(f: FilterDef, keys: Set<string>, issues: string[]) {
    if (!f.type || !SUPPORTED_FILTER_TYPES.has(f.type)) issues.push(`Filter "${f.key}": unsupported type "${f.type}"`);
    if (f.apiParameter && !API_PARAM.test(f.apiParameter)) issues.push(`Filter "${f.key}": invalid apiParameter`);
    for (const ref of [f.validation?.greaterThanOrEqual, f.validation?.lessThanOrEqual, f.visibility?.key, f.dependsOn]) {
      if (ref && !keys.has(ref)) issues.push(`Filter "${f.key}": references unknown filter "${ref}"`);
    }
    if (f.type === 'select') {
      if (!f.source) issues.push(`Filter "${f.key}": select needs a source`);
      else if (f.source.type === 'api') this.checkEndpoint(f.source.endpoint, `Filter "${f.key}"`, issues);
    }
    if (f.type === 'lazy-dropdown' || f.type === 'lazy-select' || f.type === 'lazy-multiselect' || f.type === 'lazy-multi-select') {
      const ep = f.endpoint || f.source?.endpoint;
      if (!ep) issues.push(`Filter "${f.key}": lazy dropdown needs an endpoint`);
      else this.checkEndpoint(ep, `Filter "${f.key}"`, issues);
    }
  }

  private checkEndpoint(e: string | undefined, who: string, issues: string[]) {
    if (isUnresolvedEndpoint(e)) issues.push(`${who}: endpoint not configured (${e ?? 'missing'})`);
    else if (!isSafeEndpoint(e!)) issues.push(`${who}: absolute URLs are not allowed`);
  }
}

