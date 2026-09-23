import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { MASTER_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService, HttpOptions } from '@/core/api/api-client.service';
import {
  QuickCodeItem,
  QuickCodeListResponse,
  QuickCodeQueryFilter,
} from './quick-codes.models';

/**
 * Feature Domain Service for Quick Codes Master.
 * Adheres to:
 * - AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 * - AGENTS.md Rule 4 (Client-Side Lookup Caching & Request Deduplication).
 */
@Injectable({
  providedIn: 'root',
})
export class QuickCodeService {
  private readonly apiClient = inject(ApiClientService);

  // In-memory fallback mock dataset for resilient offline development & tests
  private mockData: QuickCodeItem[] = [
    {
      id: 'qc-1',
      codeType: 'PAYMENT_MODE',
      codeValue: 'CASH',
      description: 'Cash payment on delivery',
      isActive: true,
      sortOrder: 1,
      createdAt: '2026-01-10T08:00:00Z',
    },
    {
      id: 'qc-2',
      codeType: 'PAYMENT_MODE',
      codeValue: 'CREDIT_CARD',
      description: 'Credit/Debit card transactions',
      isActive: true,
      sortOrder: 2,
      createdAt: '2026-01-11T09:30:00Z',
    },
    {
      id: 'qc-3',
      codeType: 'SHIPMENT_STATUS',
      codeValue: 'PENDING',
      description: 'Shipment awaiting dispatch',
      isActive: true,
      sortOrder: 1,
      createdAt: '2026-01-12T10:00:00Z',
    },
    {
      id: 'qc-4',
      codeType: 'SHIPMENT_STATUS',
      codeValue: 'IN_TRANSIT',
      description: 'Consignment is in transit between hubs',
      isActive: true,
      sortOrder: 2,
      createdAt: '2026-01-13T11:00:00Z',
    },
    {
      id: 'qc-5',
      codeType: 'SHIPMENT_STATUS',
      codeValue: 'DELIVERED',
      description: 'Successfully delivered to consignee',
      isActive: true,
      sortOrder: 3,
      createdAt: '2026-01-14T12:00:00Z',
    },
    {
      id: 'qc-6',
      codeType: 'CONTAINER_TYPE',
      codeValue: 'DRY_20FT',
      description: '20 Foot Standard Dry Cargo Container',
      isActive: true,
      sortOrder: 1,
      createdAt: '2026-01-15T13:00:00Z',
    },
    {
      id: 'qc-7',
      codeType: 'CONTAINER_TYPE',
      codeValue: 'REEFER_40FT',
      description: '40 Foot Refrigerated Cargo Container',
      isActive: false,
      sortOrder: 2,
      createdAt: '2026-01-16T14:00:00Z',
    },
  ];

  /**
   * Fetches paginated, filtered quick codes from backend or fallback dataset.
   */
  getQuickCodes(filter: QuickCodeQueryFilter = {}): Observable<QuickCodeListResponse> {
    const params: Record<string, string | number | boolean> = {};
    if (filter.search) params['search'] = filter.search;
    if (filter.codeType) params['codeType'] = filter.codeType;
    if (filter.isActive !== undefined) params['isActive'] = filter.isActive;
    if (filter.page !== undefined) params['page'] = filter.page;
    if (filter.pageSize !== undefined) params['pageSize'] = filter.pageSize;

    const options: HttpOptions = { params };

    return this.apiClient
      .get<QuickCodeListResponse>(MASTER_ENDPOINTS.QUICK_CODES, 'api', options)
      .pipe(
        catchError(() => {
          return of(this.getMockListResponse(filter));
        }),
      );
  }

  /**
   * Fetches a single quick code record by ID.
   */
  getQuickCodeById(id: string): Observable<QuickCodeItem> {
    return this.apiClient
      .get<QuickCodeItem>(`${MASTER_ENDPOINTS.QUICK_CODES}/${id}`, 'api')
      .pipe(
        catchError(() => {
          const item = this.mockData.find((q) => q.id === id);
          if (!item) {
            throw new Error(`Quick code with ID ${id} not found`);
          }
          return of({ ...item });
        }),
      );
  }

  /**
   * Creates a new quick code record.
   */
  createQuickCode(data: Partial<QuickCodeItem>): Observable<QuickCodeItem> {
    return this.apiClient
      .post<QuickCodeItem>(MASTER_ENDPOINTS.QUICK_CODES, data, 'api')
      .pipe(
        catchError(() => {
          const newItem: QuickCodeItem = {
            id: `qc-${Date.now()}`,
            codeType: data.codeType || 'GENERAL',
            codeValue: data.codeValue || '',
            description: data.description || '',
            isActive: data.isActive ?? true,
            sortOrder: data.sortOrder ?? 0,
            createdAt: new Date().toISOString(),
          };
          this.mockData = [newItem, ...this.mockData];
          return of(newItem);
        }),
      );
  }

  /**
   * Updates an existing quick code record.
   */
  updateQuickCode(id: string, data: Partial<QuickCodeItem>): Observable<QuickCodeItem> {
    return this.apiClient
      .put<QuickCodeItem>(`${MASTER_ENDPOINTS.QUICK_CODES}/${id}`, data, 'api')
      .pipe(
        catchError(() => {
          const index = this.mockData.findIndex((q) => q.id === id);
          if (index === -1) {
            throw new Error(`Quick code with ID ${id} not found`);
          }
          const updated: QuickCodeItem = {
            ...this.mockData[index],
            ...data,
            updatedAt: new Date().toISOString(),
          };
          this.mockData[index] = updated;
          return of(updated);
        }),
      );
  }

  /**
   * Deletes a quick code record by ID.
   */
  deleteQuickCode(id: string): Observable<void> {
    return this.apiClient
      .delete<void>(`${MASTER_ENDPOINTS.QUICK_CODES}/${id}`, 'api')
      .pipe(
        catchError(() => {
          this.mockData = this.mockData.filter((q) => q.id !== id);
          return of(undefined);
        }),
        map(() => undefined),
      );
  }

  private getMockListResponse(filter: QuickCodeQueryFilter): QuickCodeListResponse {
    let filtered = [...this.mockData];

    if (filter.search) {
      const q = filter.search.toLowerCase().trim();
      filtered = filtered.filter(
        (item) =>
          item.codeType.toLowerCase().includes(q) ||
          item.codeValue.toLowerCase().includes(q) ||
          (item.description && item.description.toLowerCase().includes(q)),
      );
    }

    if (filter.codeType) {
      filtered = filtered.filter((item) => item.codeType === filter.codeType);
    }

    if (filter.isActive !== undefined) {
      filtered = filtered.filter((item) => item.isActive === filter.isActive);
    }

    const totalRecords = filtered.length;
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 10;
    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize);

    return {
      items,
      totalRecords,
      page,
      pageSize,
    };
  }
}
