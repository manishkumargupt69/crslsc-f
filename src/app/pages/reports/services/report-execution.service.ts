import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { ASSESMENT_REQUEST_ENDPOINTS, BOOKING_ENDPOINTS } from '@/apiEndPoint';
import { ReportDef } from '../models/reports.models';
import { flattenFilters, isSafeEndpoint, isUnresolvedEndpoint, toYmd } from '../models/reports.util';

export interface GeneratedReport {
  blob?: Blob;
  url?: string;
  filename: string;
  message?: string;
  totalRecords?: number;
}

const REPORT_ENDPOINTS: Record<string, string> = {
  'ASSESSMENT_ENDPOINTS.LSP_REPORT': ASSESMENT_REQUEST_ENDPOINTS.LSP_REPORT,
  'ASSESSMENT_ENDPOINTS.LSP_GAP_REPORT': ASSESMENT_REQUEST_ENDPOINTS.LSP_GAP_REPORT,
  'ASSESSMENT_ENDPOINTS.LSP_CERTIFICATE_REPORT': ASSESMENT_REQUEST_ENDPOINTS.LSP_CERTIFICATE_REPORT,
  'ASSESSMENT_ENDPOINTS.SHIPPER_REPORT': ASSESMENT_REQUEST_ENDPOINTS.SHIPPER_REPORT,
};

function setNestedParam(target: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  let current: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (typeof current[part] !== 'object' || current[part] === null || Array.isArray(current[part])) {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]] = value;
}

function resolveEndpoint(endpoint: string): string {
  return REPORT_ENDPOINTS[endpoint] ?? endpoint;
}

function serialise(v: unknown): unknown {
  if (v == null) return undefined;
  if (v instanceof Date) return toYmd(v);
  if (typeof v === 'string') return v.trim() === '' ? undefined : v.trim();
  if (Array.isArray(v)) return v.length ? v.map(x => serialise(x)).filter(x => x !== undefined) : undefined;
  return v;
}

export function buildPayload(report: ReportDef, values: Record<string, unknown>, formatId: string): Record<string, unknown> {
  const filterValues: Record<string, unknown> = {};
  for (const f of flattenFilters(report)) {
    if (!(f.key in values)) continue;
    const v = serialise(values[f.key]);
    if (v !== undefined) {
      setNestedParam(filterValues, f.apiParameter ?? f.key, v);
    }
  }

  // If requestMapping is 'filters' or report defines include/defaultPayload
  if (report.api.requestMapping === 'filters' || report.api.include) {
    const payload: Record<string, unknown> = {
      page: 1,
      limit: 25,
      ...(report.api.defaultPayload ?? {}),
    };

    if (report.api.include) {
      payload['include'] = report.api.include;
    }

    const normFormat = (formatId ?? 'xlsx').toLowerCase();
    if (report.api.formatMapping && report.api.formatMapping[normFormat]) {
      Object.assign(payload, report.api.formatMapping[normFormat]);
    } else if (normFormat === 'xlsx' || normFormat === 'excel' || normFormat === 'xls') {
      payload['Excel'] = true;
    } else if (normFormat === 'pdf') {
      payload['Pdf'] = true;
    } else if (normFormat === 'csv') {
      payload['Csv'] = true;
    } else {
      payload[report.api.formatParameter ?? 'format'] = formatId;
    }

    payload['filters'] = filterValues;
    return payload;
  }

  const payload: Record<string, unknown> = { ...filterValues };
  const normFormat = (formatId ?? 'xlsx').toLowerCase();
  if (report.api.formatMapping && report.api.formatMapping[normFormat]) {
    Object.assign(payload, report.api.formatMapping[normFormat]);
  } else {
    payload[report.api.formatParameter ?? 'format'] = formatId;
  }
  return payload;
}

@Injectable({ providedIn: 'root' })
export class ReportExecutionService {
  private apiClient = inject(ApiClientService);

  generate(report: ReportDef, formatId: string, values: Record<string, unknown>): Observable<GeneratedReport> {
    const format = report.outputFormats.find(f => f.id === formatId);
    if (!format) return throwError(() => new Error('Select an output format.'));

    const rawEndpoint = report.api.endpoints?.[formatId] ?? report.api.endpoint;
    if (isUnresolvedEndpoint(rawEndpoint) || !isSafeEndpoint(rawEndpoint)) {
      return throwError(() => new Error('Report API endpoint is not configured.'));
    }

    const endpoint = resolveEndpoint(rawEndpoint);
    const payload = buildPayload(report, values, formatId);
    const filename = `${report.result?.filename ?? report.id}.${format.extension}`;

    return this.apiClient.post<any>(endpoint, payload).pipe(
      switchMap(res => {
        if (!res) {
          return throwError(() => new Error('Empty response received from server.'));
        }

        // If response is a direct Blob
        if (res instanceof Blob) {
          if (res.size === 0) return throwError(() => new Error('The server returned an empty file.'));
          return of({ blob: res, filename });
        }

        // JSON response with data.fileUrl / data.url
        const fileUrl = res.data?.fileUrl ?? res.data?.url ?? res.fileUrl ?? res.url;
        if (res.status === 'success' || fileUrl) {
          if (!fileUrl) {
            return throwError(() => new Error(res.message || 'Report generated but no download URL returned.'));
          }
          return of({
            url: fileUrl,
            filename: res.data?.fileName ?? res.fileName ?? filename,
            message: res.message,
            totalRecords: res.data?.totalRecords,
          });
        }

        // Error status in response
        if (res.status === 'error' || res.message) {
          return throwError(() => new Error(res.message ?? 'Failed to generate report.'));
        }

        return of({ filename });
      }),
      catchError(err => this.toError(err)),
    );
  }

  private toError(err: unknown): Observable<never> {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) return throwError(() => new Error('Network error. Please check your connection.'));
      return throwError(() => new Error(err.error?.message ?? `Failed to generate report (${err.status}).`));
    }
    return throwError(() => (err instanceof Error ? err : new Error('Failed to generate report.')));
  }
}
