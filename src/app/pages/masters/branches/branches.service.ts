import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { MASTER_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService, HttpOptions } from '@/core/api/api-client.service';
import {
  BranchItem,
  BranchListResponse,
  BranchQueryFilter,
} from './branches.models';

/**
 * Feature Domain Service for Branch Master.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 */
@Injectable({
  providedIn: 'root',
})
export class BranchService {
  private readonly apiClient = inject(ApiClientService);

  // In-memory fallback mock dataset
  private mockData: BranchItem[] = [
    {
      id: 'br-1',
      branchCode: 'BR-DEL-01',
      branchName: 'Delhi Central Hub',
      branchType: 'Hub',
      phone: '+91 11 2345 6789',
      email: 'delhi.hub@clsrc.com',
      addressLine1: 'Plot 45, Okhla Industrial Area Phase III',
      city: 'New Delhi',
      state: 'Delhi',
      postalCode: '110020',
      country: 'India',
      isActive: true,
      createdAt: '2026-01-05T09:00:00Z',
    },
    {
      id: 'br-2',
      branchCode: 'BR-BOM-02',
      branchName: 'Mumbai Port Operations',
      branchType: 'Hub',
      phone: '+91 22 8765 4321',
      email: 'mumbai.hub@clsrc.com',
      addressLine1: 'Dock Road, Nhava Sheva Terminal',
      city: 'Navi Mumbai',
      state: 'Maharashtra',
      postalCode: '400707',
      country: 'India',
      isActive: true,
      createdAt: '2026-01-08T11:00:00Z',
    },
    {
      id: 'br-3',
      branchCode: 'BR-BLR-03',
      branchName: 'Bangalore Tech Zone Hub',
      branchType: 'Regional Office',
      phone: '+91 80 4567 8901',
      email: 'blr.office@clsrc.com',
      addressLine1: 'Electronic City Phase 1, Hosur Road',
      city: 'Bangalore',
      state: 'Karnataka',
      postalCode: '560100',
      country: 'India',
      isActive: true,
      createdAt: '2026-01-12T14:30:00Z',
    },
    {
      id: 'br-4',
      branchCode: 'BR-MAA-04',
      branchName: 'Chennai Freight Depot',
      branchType: 'Warehouse',
      phone: '+91 44 3210 9876',
      email: 'chennai.depot@clsrc.com',
      addressLine1: '12 GST Road, Guindy Industrial Estate',
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600032',
      country: 'India',
      isActive: true,
      createdAt: '2026-01-15T16:00:00Z',
    },
    {
      id: 'br-5',
      branchCode: 'BR-CCU-05',
      branchName: 'Kolkata Eastern Spoke',
      branchType: 'Spoke',
      phone: '+91 33 6543 2109',
      email: 'kolkata.spoke@clsrc.com',
      addressLine1: 'Sector V, Salt Lake City',
      city: 'Kolkata',
      state: 'West Bengal',
      postalCode: '700091',
      country: 'India',
      isActive: false,
      createdAt: '2026-01-20T10:15:00Z',
    },
  ];

  getBranches(filter?: BranchQueryFilter): Observable<BranchListResponse> {
    const params: Record<string, string | number | boolean> = {};
    if (filter?.page !== undefined) params['page'] = filter.page;
    if (filter?.pageSize !== undefined) params['pageSize'] = filter.pageSize;
    if (filter?.search) params['search'] = filter.search;
    if (filter?.branchType) params['branchType'] = filter.branchType;
    if (filter?.isActive !== undefined) params['isActive'] = filter.isActive;
    if (filter?.sortBy) params['sortBy'] = filter.sortBy;
    if (filter?.sortOrder) params['sortOrder'] = filter.sortOrder;

    const options: HttpOptions = { params };

    return this.apiClient
      .get<BranchListResponse>(MASTER_ENDPOINTS.BRANCHES, 'api', options)
      .pipe(
        catchError(() => {
          let items = [...this.mockData];

          if (filter?.search) {
            const query = filter.search.toLowerCase();
            items = items.filter(
              (b) =>
                b.branchCode.toLowerCase().includes(query) ||
                b.branchName.toLowerCase().includes(query) ||
                b.city.toLowerCase().includes(query) ||
                b.phone.toLowerCase().includes(query),
            );
          }

          if (filter?.branchType) {
            items = items.filter((b) => b.branchType === filter.branchType);
          }

          if (filter?.isActive !== undefined) {
            items = items.filter((b) => b.isActive === filter.isActive);
          }

          const page = filter?.page ?? 1;
          const pageSize = filter?.pageSize ?? 10;
          const totalRecords = items.length;
          const start = (page - 1) * pageSize;
          const pagedItems = items.slice(start, start + pageSize);

          return of({
            items: pagedItems,
            totalRecords,
            page,
            pageSize,
          });
        }),
      );
  }

  getBranchById(id: string): Observable<BranchItem | null> {
    return this.apiClient
      .get<BranchItem>(`${MASTER_ENDPOINTS.BRANCHES}/${id}`, 'api')
      .pipe(
        catchError(() => {
          const found = this.mockData.find((b) => b.id === id);
          return of(found ? { ...found } : null);
        }),
      );
  }

  createBranch(data: Partial<BranchItem>): Observable<BranchItem> {
    return this.apiClient
      .post<BranchItem>(MASTER_ENDPOINTS.BRANCHES, data, 'api')
      .pipe(
        catchError(() => {
          const newBranch: BranchItem = {
            id: `br-${Date.now()}`,
            branchCode: data.branchCode || `BR-${Date.now().toString().slice(-4)}`,
            branchName: data.branchName || 'New Branch',
            branchType: data.branchType || 'Hub',
            phone: data.phone || '',
            email: data.email || '',
            addressLine1: data.addressLine1 || '',
            city: data.city || '',
            state: data.state || '',
            postalCode: data.postalCode || '',
            country: data.country || 'India',
            isActive: data.isActive ?? true,
            createdAt: new Date().toISOString(),
          };
          this.mockData.unshift(newBranch);
          return of(newBranch);
        }),
      );
  }

  updateBranch(id: string, data: Partial<BranchItem>): Observable<BranchItem> {
    return this.apiClient
      .put<BranchItem>(`${MASTER_ENDPOINTS.BRANCHES}/${id}`, data, 'api')
      .pipe(
        catchError(() => {
          const index = this.mockData.findIndex((b) => b.id === id);
          if (index !== -1) {
            this.mockData[index] = {
              ...this.mockData[index],
              ...data,
              updatedAt: new Date().toISOString(),
            };
            return of(this.mockData[index]);
          }
          return of({ ...data, id } as BranchItem);
        }),
      );
  }

  deleteBranch(id: string): Observable<boolean> {
    return this.apiClient
      .delete<boolean>(`${MASTER_ENDPOINTS.BRANCHES}/${id}`, 'api')
      .pipe(
        map(() => true),
        catchError(() => {
          this.mockData = this.mockData.filter((b) => b.id !== id);
          return of(true);
        }),
      );
  }
}
