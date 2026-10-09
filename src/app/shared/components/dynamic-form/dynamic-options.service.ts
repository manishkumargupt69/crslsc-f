import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DynamicOptionSource, DynamicSelectOption } from './dynamic-form.models';

/**
 * Dynamic Options Service.
 * Fulfills AGENTS.md Rule 4 (Client-Side Lookup Caching & Request Deduplication via shareReplay).
 */
@Injectable({
  providedIn: 'root',
})
export class DynamicOptionsService {
  private readonly apiClient = inject(ApiClientService);
  private readonly optionsCache = new Map<string, Observable<DynamicSelectOption[]>>();

  /**
   * Retrieves options from a static collection or dynamic API endpoint with caching.
   */
  getOptions(
    source?: DynamicOptionSource,
    parentValue?: any,
  ): Observable<DynamicSelectOption[]> {
    if (!source) {
      return of([]);
    }

    if (source.type === 'static') {
      const items = source.data ?? [];
      if (source.parentKey && parentValue !== undefined && parentValue !== null && parentValue !== '') {
        const filtered = items.filter((opt) => opt.data?.[source.parentKey!] === parentValue);
        return of(filtered);
      }
      return of(items);
    }

    if (source.type === 'dynamic' && source.endpoint) {
      if (
        source.parentKey &&
        (parentValue === undefined || parentValue === null || parentValue === '')
      ) {
        return of([]);
      }

      const parentParam =
        parentValue !== undefined && parentValue !== null ? String(parentValue) : '';
      const cacheKey = `${source.endpoint}_${JSON.stringify(source.payload ?? {})}_${parentParam}`;

      const cached = this.optionsCache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const payload: Record<string, any> = {
        ...(source.payload ?? {}),
      };

      if (source.parentKey && parentValue !== undefined && parentValue !== null && parentValue !== '') {
        payload[source.parentKey] = parentValue;
        payload['filters'] = {
          ...(payload['filters'] ?? {}),
          [source.parentKey]: parentValue,
        };
      }

      const request$ = this.apiClient.post<any>(source.endpoint, payload).pipe(
        map((response: any) => {
          const body = response?.data ?? response;
          const rawList = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.items)
              ? body.items
              : Array.isArray(body?.list)
                ? body.list
                : Array.isArray(body)
                  ? body
                  : Array.isArray(response?.data)
                    ? response.data
                    : Array.isArray(response)
                      ? response
                      : [];

          const labelKey = source.optionLabel ?? 'label';
          const valueKey = source.optionValue ?? 'value';

          const processedList: any[] = [];
          for (const item of rawList) {
            if (Array.isArray(item?.area) && item.area.length > 0) {
              for (const a of item.area) {
                const codeStr = a.code || item.code || '';
                const nameStr = a.name ? a.name.trim() : '';
                const displayLabel =
                  codeStr && nameStr
                    ? `${codeStr} - ${nameStr}`
                    : codeStr || nameStr || item.name || '';
                processedList.push({
                  ...item,
                  ...a,
                  id: a.id || item.id,
                  label: displayLabel || a[labelKey] || item[labelKey],
                  value: a.id || item.id,
                  code: codeStr,
                  data: a,
                });
              }
            } else {
              processedList.push(item);
            }
          }

          return processedList.map((item: any) => {
            const postalLabel =
              item.code && (item.area || item.areaName)
                ? `${item.code}${typeof item.area === 'object' && !Array.isArray(item.area) ? (item.area?.name ? ' - ' + item.area.name : '') : item.area ? ' - ' + item.area : item.areaName ? ' - ' + item.areaName : ''}`
                : undefined;

            return {
              label: String(
                item.label ??
                item[labelKey] ??
                postalLabel ??
                item.nameCode ??
                item.name ??
                item.codeType ??
                item.title ??
                item.code ??
                item.key ??
                '',
              ),
              value:
                item.value !== undefined
                  ? item.value
                  : item[valueKey] !== undefined
                    ? item[valueKey]
                    : item.id ?? item.codeType ?? item.key ?? item.code ?? item,
              data: item,
            };
          });
        }),
        catchError(() => of([])),
        shareReplay(1),
      );

      this.optionsCache.set(cacheKey, request$);
      return request$;
    }

    return of([]);
  }

  /**
   * Clears the options cache.
   */
  clearCache(): void {
    this.optionsCache.clear();
  }
}
