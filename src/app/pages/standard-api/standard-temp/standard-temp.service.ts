import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { STANDARD_API } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

export interface StandardTempSearchPayload {
    page?: number;
    limit?: number;
    search?: string | Record<string, any>;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc' | string;
    filters?: Record<string, any>;
    [key: string]: any;
}

export interface StandardTempRecord<T = Record<string, any>> {
    id: string;
    apiName: string;
    endpoint: string;
    payload: T;
    status: 'SUCCESS' | 'FAILED' | 'PENDING' | string;
    errorMessage: string | null;
    errorDetails?: any;
    clientId?: number;
    companyId?: string;
    branchId?: string;
    createdBy?: string;
    createdByRole?: string;
    createdById?: string;
    createdAt?: string;
    updatedAt?: string | null;
    processedAt?: string | null;
}

export interface StandardTempApiResponse<T = any> {
    status?: string;
    message?: string;
    data?: {
        data?: T[];
        totalRecords?: number;
        count?: number;
        [key: string]: any;
    } | T[];
}

export interface StandardTempNavigationContext {
    records: StandardTempRecord[];
    currentIndex: number;
    searchPayload: StandardTempSearchPayload;
    totalRecords: number;
    currentPage: number;
}

@Injectable({
    providedIn: 'root'
})
export class StandardTempService {
    private readonly apiClient = inject(ApiClientService);
    private navigationContext: StandardTempNavigationContext | null = null;
    private readonly SEARCH_PAYLOAD_STORAGE_KEY = 'STANDARD_TEMP_LAST_SEARCH';

    getStandardTempList(payload: StandardTempSearchPayload): Observable<StandardTempApiResponse> {
        const finalPayload: StandardTempSearchPayload = {
            ...payload,
            sortBy: 'status',
            sortOrder: 'asc'
        };
        return this.apiClient.post<StandardTempApiResponse>(STANDARD_API.GET_ALL, finalPayload);
    }

    getStandardTempDetail(idOrPayload: string | Record<string, any>): Observable<any> {
        if (typeof idOrPayload === 'string') {
            return this.apiClient.post<any>(`${STANDARD_API.GET_DETAIL}/${idOrPayload}`, {});
        }
        return this.apiClient.post<any>(STANDARD_API.GET_DETAIL, idOrPayload || {});
    }

    resubmitStandardTemp(id: string, payload: any): Observable<any> {
        return this.apiClient.put<any>(`${STANDARD_API.UPDATE}/${id}`, payload);
    }

    saveSearchPayload(payload: StandardTempSearchPayload): void {
        try {
            sessionStorage.setItem(this.SEARCH_PAYLOAD_STORAGE_KEY, JSON.stringify(payload));
        } catch {
            // Ignore quota errors
        }
    }

    getSavedSearchPayload(): StandardTempSearchPayload | null {
        try {
            const raw = sessionStorage.getItem(this.SEARCH_PAYLOAD_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    setNavigationContext(
        records: StandardTempRecord[],
        currentIndex: number,
        searchPayload: StandardTempSearchPayload,
        totalRecords: number,
        currentPage: number
    ): void {
        this.navigationContext = {
            records: [...records],
            currentIndex,
            searchPayload: { ...searchPayload },
            totalRecords,
            currentPage
        };
        this.saveSearchPayload(searchPayload);
    }

    getNavigationContext(): StandardTempNavigationContext | null {
        return this.navigationContext;
    }

    updateCurrentIndex(index: number): void {
        if (this.navigationContext) {
            this.navigationContext.currentIndex = index;
        }
    }

    updateRecordStatus(id: string, status: string, errorMessage: string | null = null): void {
        if (this.navigationContext?.records) {
            const item = this.navigationContext.records.find(r => r.id === id);
            if (item) {
                item.status = status;
                item.errorMessage = errorMessage;
            }
        }
    }

    appendRecords(newRecords: StandardTempRecord[], newPage: number, totalRecords?: number): void {
        if (this.navigationContext) {
            this.navigationContext.records = [...this.navigationContext.records, ...newRecords];
            this.navigationContext.currentPage = newPage;
            if (typeof totalRecords === 'number') {
                this.navigationContext.totalRecords = totalRecords;
            }
        }
    }

    clearNavigationContext(): void {
        this.navigationContext = null;
    }

    isExcludedPayloadKey(key: string): boolean {
        if (!key) return true;
        const lower = key.toLowerCase();

        // Exactly 'id' or '_id'
        if (lower === 'id' || lower === '_id') return true;

        // Standard non-id English words that end in 'id'
        const nonIdWords = ['paid', 'valid', 'liquid', 'solid', 'rapid', 'hybrid', 'grid', 'acid', 'void', 'mid'];
        if (nonIdWords.includes(lower)) return false;

        // Ends with 'Id' or '_id' or 'id' (e.g. branchId, clientId, companyId, createdById, tripId, vehicleId)
        if (key.endsWith('Id') || lower.endsWith('_id') || lower.endsWith('id')) return true;

        // Prefixed with id followed by uppercase or underscore (e.g. id_user, idType)
        if (/^id[A-Z_]/i.test(key) || /_id_/i.test(key)) return true;

        // Metadata audit fields that shouldn't be part of the request payload
        if (lower === 'createdby' || lower === 'createdbyrole' || lower === 'updatedby') return true;

        return false;
    }

    filterPayloadExclusions(raw: any): any {
        if (raw === null || raw === undefined) return raw;
        if (Array.isArray(raw)) {
            return raw.map(item => this.filterPayloadExclusions(item));
        }
        if (typeof raw === 'object' && !(raw instanceof Date)) {
            const clean: Record<string, any> = {};
            Object.keys(raw).forEach(key => {
                if (!this.isExcludedPayloadKey(key)) {
                    clean[key] = this.filterPayloadExclusions(raw[key]);
                }
            });
            return clean;
        }
        return raw;
    }

    resubmitRecordWithExistingPayload(record: any): Observable<any> {
        if (!record?.id) {
            return throwError(() => new Error('Missing record ID'));
        }

        // If payload is present directly on the record as an object
        if (record.payload && typeof record.payload === 'object' && Object.keys(record.payload).length > 0) {
            const cleanPayload = this.filterPayloadExclusions(record.payload);
            return this.resubmitStandardTemp(record.id, cleanPayload);
        }

        // If payload is a JSON string
        if (typeof record.payload === 'string' && record.payload.trim()) {
            try {
                const parsed = JSON.parse(record.payload);
                const cleanPayload = this.filterPayloadExclusions(parsed);
                return this.resubmitStandardTemp(record.id, cleanPayload);
            } catch {
                // Not valid JSON, fallback to detail fetch below
            }
        }

        // If payload is not present on the row data, fetch details first then resubmit
        return this.getStandardTempDetail(record.id).pipe(
            switchMap((res: any) => {
                const data = res?.data?.data?.[0] || res?.data?.data || (Array.isArray(res?.data) ? res.data[0] : res?.data) || res;
                const detailPayload = data?.payload || {};
                const cleanPayload = this.filterPayloadExclusions(detailPayload);
                return this.resubmitStandardTemp(record.id, cleanPayload);
            })
        );
    }
}
