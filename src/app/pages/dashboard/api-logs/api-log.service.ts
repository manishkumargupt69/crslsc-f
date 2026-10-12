import { Injectable, inject } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ApiClientService } from '@/core/api/api-client.service';
import { API_LOG_EXECUTION_ENDPOINTS, API_MODULE_ENDPOINTS, CLIENT_ENDPOINTS } from '@/apiEndPoint';

// ─── Filter ──────────────────────────────────────────────────────────────────

export interface ApiLogFilterPayload {
    mode: 'GLOBAL' | 'CLIENT';
    fromDate: string;
    toDate: string;
    apiId?: string;
    statusCode?: number;
    clientId?: number;
}

interface ApiLogDashboardRequestBody {
    mode: 'GLOBAL' | 'CLIENT';
    clientId?: number;
    filters: {
        apiId?: string;
        statusCode?: number;
        dateFrom: string;
        dateTo: string;
    };
}

interface ApiLogDashboardApiResponse {
    status?: string;
    message?: string;
    data?: ApiLogDashboardApiData;
}

interface ApiLogDashboardApiData {
    mode: 'GLOBAL' | 'CLIENT';
    scope?: {
        type?: string;
        clientId?: number;
        clientName?: string;
    };
    summary?: {
        totalHits?: number;
        totalErrors?: number;
        errorRate?: number;
        avgResponseMs?: number;
        dataTransferredMb?: number;
    };
    trends?: {
        hitsLast14Days?: Array<{ date?: string; count?: number }>;
    };
    distribution?: {
        statusCodes?: Array<{ code?: number; count?: number }>;
    };
    topEndpoints?: Array<{ path?: string; hits?: number }>;
    topClients?: Array<{ clientId?: number; name?: string; hits?: number }>;
}

// ─── Dropdown Options ─────────────────────────────────────────────────────────

export interface ApiLogClientOption {
    clientId: number;
    clientName: string;
}

export interface ApiLogApiOption {
    apiId: string;
    apiName: string;
    endpoint: string;
}

// ─── Dashboard Response ───────────────────────────────────────────────────────

export interface ApiLogSummaryCard {
    key?: ApiLogSummaryKey;
    label: string;
    value: number | string;
    helper: string;
    icon: string;
    accentClass: string;
}

export type ApiLogSummaryKey = 'TOTAL_HITS' | 'TOTAL_ERRORS' | 'AVG_RESPONSE';

export interface ApiLogChartItem {
    label: string;
    value: number;
}

export interface ApiLogDashboardData {
    mode: 'GLOBAL' | 'CLIENT';
    title: string;
    subtitle: string;
    scopeLabel: string;
    summaryCards: ApiLogSummaryCard[];
    hitsTrend: ApiLogChartItem[];
    statusChart: ApiLogChartItem[];
    endpointChart: ApiLogChartItem[];
    topClients: ApiLogChartItem[];
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable({ providedIn: 'root' })
export class ApiLogService {
    private readonly apiClient = inject(ApiClientService);

    // ── Client list ──────────────────────────────────────────────────────────

    getClientsList(): Observable<ApiLogClientOption[]> {
        return this.apiClient
            .post<unknown>(CLIENT_ENDPOINTS.GET_ALL, {
                sortBy: 'createdAt',
                sortOrder: 'desc',
                include: {
                    state: { select: { name: true } },
                    city:  { select: { name: true } }
                }
            })
            .pipe(
                map((response) =>
                    this.extractItems<ApiLogClientSearchItem>(response)
                        .map((item) => ({
                            clientId:   Number(item.clientId),
                            clientName: item.displayName || item.name || `Client ${item.clientId}`
                        }))
                        .filter((item) => !Number.isNaN(item.clientId) && !!item.clientName)
                        .sort((a, b) => a.clientName.localeCompare(b.clientName))
                ),
                catchError(() => of([]))
            );
    }

    // ── API options (for dropdown) ────────────────────────────────────────────

    getApiOptions(): Observable<ApiLogApiOption[]> {
        return this.apiClient
            .post<unknown>(API_MODULE_ENDPOINTS.GET_ALL, {
                sortBy: 'createdAt',
                sortOrder: 'desc',
                include: {
                    apis: {
                        include: { assignments: { include: { configs: true, schedules: true } } }
                    }
                }
            })
            .pipe(
                map((response) => {
                    const modules = this.extractItems<ApiModuleSearchItem>(response);
                    const apiMap  = new Map<string, ApiLogApiOption>();

                    modules.forEach((mod) => {
                        (mod.apis ?? []).forEach((api) => {
                            if (!api?.id || !api?.apiName) return;
                            apiMap.set(api.id, {
                                apiId:    api.id,
                                apiName:  api.apiName,
                                endpoint: api.path || api.fullUrl || api.apiCode || api.id
                            });
                        });
                    });

                    return [...apiMap.values()].sort((a, b) => a.apiName.localeCompare(b.apiName));
                }),
                catchError(() => of([]))
            );
    }

    // ── Full API module list (for the API list table) ─────────────────────────
    //  Returns raw module objects so the component can flatten them into rows.

    getApiModules(): Observable<ApiModuleSearchItem[]> {
        return this.apiClient
            .post<unknown>(API_MODULE_ENDPOINTS.GET_ALL, {
                sortBy: 'displayOrder',
                sortOrder: 'asc',
                include: {
                    apis: {
                        include: { assignments: { include: { configs: true, schedules: true } } }
                    }
                }
            })
            .pipe(
                map((response) => this.extractItems<ApiModuleSearchItem>(response)),
                catchError(() => of([]))
            );
    }

    // ── Dashboard ────────────────────────────────────────────────────────────

    getDashboardData(payload: ApiLogFilterPayload): Observable<ApiLogDashboardData> {
        if (new Date(payload.fromDate).getTime() > new Date(payload.toDate).getTime()) {
            return throwError(() => new Error('From date cannot be after To date.'));
        }

        const requestBody: ApiLogDashboardRequestBody = {
            mode: payload.mode,
            clientId: payload.clientId,
            filters: {
                dateFrom: payload.fromDate,
                dateTo: payload.toDate,
                ...(payload.apiId ? { apiId: payload.apiId } : {}),
                ...(payload.statusCode ? { statusCode: payload.statusCode } : {})
            }
        };

        return this.apiClient
            .post<ApiLogDashboardApiResponse>(API_MODULE_ENDPOINTS.DASHBOARD, requestBody)
            .pipe(map((response) => this.mapDashboardResponse(response)));
    }

    // ── Status options ───────────────────────────────────────────────────────

    getStatusOptions(): number[] {
        return [200, 201, 400, 401, 404, 429, 500, 503];
    }

    searchApiExecutionLogs(payload: ApiExecutionLogSearchPayload): Observable<ApiExecutionLogRow[]> {
        return this.apiClient.post<unknown>(API_LOG_EXECUTION_ENDPOINTS.LOG_DATA, payload).pipe(
            map((response) =>
                this.extractItems<ApiExecutionLogItem>(response).map((item) => this.mapExecutionLogItem(item))
            ),
            catchError(() => of([]))
        );
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private mapDashboardResponse(response: ApiLogDashboardApiResponse): ApiLogDashboardData {
        const data = response?.data;
        if (!data || (data.mode !== 'GLOBAL' && data.mode !== 'CLIENT')) {
            throw new Error('Unexpected dashboard response.');
        }

        const scopeLabel =
            data.mode === 'GLOBAL'
                ? 'All Clients'
                : (data.scope?.clientName?.trim() || (data.scope?.clientId ? `Client ${data.scope.clientId}` : 'Client'));

        const title = data.mode === 'GLOBAL' ? 'System-wide API Usage' : 'Client API Usage';
        const subtitle =
            data.mode === 'GLOBAL'
                ? 'Aggregated API traffic across all clients.'
                : `API traffic and response health for ${scopeLabel}.`;

        const summary = data.summary ?? {};
        const totalHits = this.toNumber(summary.totalHits);
        const totalErrors = this.toNumber(summary.totalErrors);
        const errorRate = summary.errorRate;
        const avgResponseMs = this.toNumber(summary.avgResponseMs);

        const errorHelper =
            typeof errorRate === 'number' ? `${errorRate.toFixed(1)}% error rate` : 'Total error responses';

        // Data Usage card removed — only 3 summary cards now
        const summaryCards: ApiLogSummaryCard[] = [
            {
                key: 'TOTAL_HITS',
                label: data.mode === 'GLOBAL' ? 'Total API Hits' : 'Total Hits',
                value: totalHits,
                helper: data.mode === 'GLOBAL' ? 'All clients combined' : 'Client total',
                icon: data.mode === 'GLOBAL' ? 'pi pi-chart-bar' : 'pi pi-chart-line',
                accentClass: 'accent-total'
            },
            {
                key: 'TOTAL_ERRORS',
                label: 'Total Errors',
                value: totalErrors,
                helper: errorHelper,
                icon: data.mode === 'GLOBAL' ? 'pi pi-times-circle' : 'pi pi-exclamation-circle',
                accentClass: 'accent-error'
            },
            {
                key: 'AVG_RESPONSE',
                label: 'Avg Response',
                value: `${avgResponseMs} ms`,
                helper: data.mode === 'GLOBAL' ? 'Across all clients' : 'Client average',
                icon: 'pi pi-bolt',
                accentClass: 'accent-response'
            }
        ];

        const hitsTrend: ApiLogChartItem[] = (data.trends?.hitsLast14Days ?? []).map((item) => ({
            label: this.formatTrendLabel(item?.date),
            value: this.toNumber(item?.count)
        }));

        const statusChart: ApiLogChartItem[] = (data.distribution?.statusCodes ?? []).map((item) => ({
            label: String(item?.code ?? ''),
            value: this.toNumber(item?.count)
        }));

        const endpointChart: ApiLogChartItem[] = (data.topEndpoints ?? []).map((item) => ({
            label: item?.path ?? '',
            value: this.toNumber(item?.hits)
        }));

        const topClients: ApiLogChartItem[] =
            data.mode === 'GLOBAL'
                ? (data.topClients ?? []).map((item) => ({
                      label: item?.name || (item?.clientId ? `Client ${item.clientId}` : ''),
                      value: this.toNumber(item?.hits)
                  }))
                : [];

        return {
            mode: data.mode,
            title,
            subtitle,
            scopeLabel,
            summaryCards,
            hitsTrend,
            statusChart,
            endpointChart,
            topClients
        };
    }

    private extractItems<T>(response: unknown): T[] {
        if (Array.isArray(response)) return response as T[];
        if (!response || typeof response !== 'object') return [];

        const obj = response as Record<string, unknown>;

        if (obj['data'] && typeof obj['data'] === 'object') {
            const dataObj = obj['data'] as Record<string, unknown>;

            if (Array.isArray(dataObj['data'])) return dataObj['data'] as T[];
            if (Array.isArray(dataObj['records'])) return dataObj['records'] as T[];
            if (Array.isArray(dataObj['rows'])) return dataObj['rows'] as T[];
        }

        if (Array.isArray(obj['data'])) return obj['data'] as T[];
        if (Array.isArray(obj['records'])) return obj['records'] as T[];
        if (Array.isArray(obj['rows'])) return obj['rows'] as T[];

        return [];
    }

    private toNumber(value: unknown): number {
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string') {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : 0;
        }
        return 0;
    }

    private formatTrendLabel(date: unknown): string {
        if (typeof date !== 'string') return '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date.slice(5);
        return date;
    }

    private formatMb(value: unknown): string {
        const n = this.toNumber(value);
        if (n === 0) return '0';
        return n.toFixed(2);
    }

    private mapExecutionLogItem(item: ApiExecutionLogItem): ApiExecutionLogRow {
        const clientName =
            item.client?.displayName?.trim() ||
            item.client?.name?.trim() ||
            (typeof item.clientId === 'number' ? `Client ${item.clientId}` : '');

        const apiName = item.api?.apiName?.trim() || item.api?.apiCode?.trim() || item.handlerKey?.trim() || '';

        const scheduleName = item.requestMeta?.scheduleName?.trim() || item.schedule?.scheduleName?.trim() || '';

        const handlerKey = item.handlerKey?.trim() || item.api?.handlerKey?.trim() || '';

        return {
            id: item.id,
            clientName,
            apiName,
            scheduleName,
            handlerKey,
            status: item.status ?? '',
            startedAt: item.startedAt ?? '',
            endedAt: item.endedAt ?? '',
            durationMs: this.toNumber(item.durationMs),
            errorMessage: item.errorMessage ?? ''
        };
    }
}

// ─── Internal search item shapes ─────────────────────────────────────────────

interface ApiLogClientSearchItem {
    clientId:     number | string;
    name?:        string | null;
    displayName?: string | null;
}

interface ApiModuleSearchItem {
    category?:   string | null;
    moduleCode?: string | null;
    apis?:       ApiModuleApiItem[] | null;
}

interface ApiModuleApiItem {
    id:        string;
    apiCode?:  string | null;
    apiName?:  string | null;
    path?:     string | null;
    fullUrl?:  string | null;
    method?:   string | null;
    apiType?:  string | null;
    isActive?: boolean | null;
}

export interface ApiExecutionLogSearchPayload {
    status?: string;
    apiId?: string;
    clientId?: number;
    filters?: any;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    page?: number;
    include?: Record<string, unknown>;
}

export interface ApiExecutionLogRow {
    id: string;
    clientName: string;
    apiName: string;
    scheduleName: string;
    handlerKey: string;
    status: string;
    startedAt: string;
    endedAt: string;
    durationMs: number;
    errorMessage: string | null;
}

interface ApiExecutionLogItem {
    id: string;
    clientId?: number;
    apiId?: string;
    assignmentId?: string;
    scheduleId?: string;
    handlerKey?: string;
    requestMeta?: {
        timezone?: string;
        scheduleName?: string;
        cronExpression?: string;
        intervalMinutes?: number;
    } | null;
    responseMeta?: Record<string, unknown> | null;
    status?: string;
    errorMessage?: string | null;
    startedAt?: string;
    endedAt?: string;
    durationMs?: number;
    createdAt?: string;
    client?: {
        clientId?: number;
        name?: string | null;
        displayName?: string | null;
    } | null;
    api?: {
        id?: string;
        apiCode?: string | null;
        apiName?: string | null;
        handlerKey?: string | null;
        providerType?: string | null;
    } | null;
    schedule?: {
        id?: string;
        scheduleName?: string | null;
        cronExpression?: string | null;
        intervalMinutes?: number | null;
    } | null;
}
