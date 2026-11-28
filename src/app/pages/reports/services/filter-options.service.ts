import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, throwError } from 'rxjs';
import { FilterOption, FilterSource } from '../models/reports.models';
import { REPORTS_API_BASE, isSafeEndpoint, isUnresolvedEndpoint } from '../models/reports.util';

@Injectable({ providedIn: 'root' })
export class FilterOptionsService {
  private http = inject(HttpClient);
  private base = inject(REPORTS_API_BASE);
  private cache = new Map<string, Observable<FilterOption[]>>();

  options$(source: FilterSource): Observable<FilterOption[]> {
    if (source.type === 'static') return of(source.options ?? []);
    const { endpoint, method = 'GET' } = source;
    if (isUnresolvedEndpoint(endpoint) || !isSafeEndpoint(endpoint!)) {
      return throwError(() => new Error('Options endpoint not configured'));
    }
    const key = `${method} ${endpoint} ${source.valueField}|${source.labelField}`;
    let req = this.cache.get(key);
    if (!req) {
      req = this.http.request<unknown>(method, this.base + endpoint).pipe(
        map(res => this.toOptions(res, source)),
        catchError(err => { this.cache.delete(key); return throwError(() => err); }),
        shareReplay(1),
      );
      this.cache.set(key, req);
    }
    return req;
  }

  /** Accepts a bare array or common envelopes ({data|items|rows}). */
  private toOptions(res: any, s: FilterSource): FilterOption[] {
    const list: any[] = Array.isArray(res) ? res : res?.data ?? res?.items ?? res?.rows ?? [];
    const vf = s.valueField ?? 'id';
    const lf = s.labelField ?? 'name';
    return list.filter(i => i && i[vf] != null).map(i => ({ value: i[vf], label: String(i[lf] ?? i[vf]) }));
  }
}
