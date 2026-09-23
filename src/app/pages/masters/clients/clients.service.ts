import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { MASTER_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService, HttpOptions } from '@/core/api/api-client.service';
import {
  ClientItem,
  ClientListResponse,
  ClientQueryFilter,
} from './clients.models';

/**
 * Feature Domain Service for Clients Master.
 * Follows AGENTS.md Rule 4 (Strict API Call Flow: Component -> Feature Service -> ApiClientService).
 */
@Injectable({
  providedIn: 'root',
})
export class ClientService {
  private readonly apiClient = inject(ApiClientService);

  // In-memory fallback mock dataset
  private mockData: ClientItem[] = [
    {
      id: 'cl-1',
      clientCode: 'CLI-ACME',
      clientName: 'Acme Global Relocations',
      email: 'logistics@acme.com',
      phone: '+1 555-0199',
      isActive: true,
      addresses: [
        {
          addressType: 'Headquarters',
          addressLine1: '100 Enterprise Blvd, Suite 400',
          city: 'Chicago',
          postalCode: '60601',
        },
      ],
      createdAt: '2026-01-05T09:00:00Z',
    },
    {
      id: 'cl-2',
      clientCode: 'CLI-TITAN',
      clientName: 'Titan Freight & Logistics',
      email: 'operations@titanfreight.com',
      phone: '+1 555-0245',
      isActive: true,
      addresses: [
        {
          addressType: 'Billing',
          addressLine1: '450 Industrial Parkway',
          city: 'Houston',
          postalCode: '77001',
        },
      ],
      createdAt: '2026-01-08T11:00:00Z',
    },
    {
      id: 'cl-3',
      clientCode: 'CLI-NEXUS',
      clientName: 'Nexus Supply Chains Ltd',
      email: 'contact@nexussupply.com',
      phone: '+1 555-0378',
      isActive: false,
      addresses: [
        {
          addressType: 'Shipping',
          addressLine1: '88 Harbor Way',
          city: 'Seattle',
          postalCode: '98101',
        },
      ],
      createdAt: '2026-01-10T14:30:00Z',
    },
  ];

  getClients(filter: ClientQueryFilter = {}): Observable<ClientListResponse> {
    const params: Record<string, string | number | boolean> = {};
    if (filter.search) params['search'] = filter.search;
    if (filter.isActive !== undefined) params['isActive'] = filter.isActive;
    if (filter.page !== undefined) params['page'] = filter.page;
    if (filter.pageSize !== undefined) params['pageSize'] = filter.pageSize;

    const options: HttpOptions = { params };

    return this.apiClient
      .get<ClientListResponse>(MASTER_ENDPOINTS.CLIENTS, 'api', options)
      .pipe(
        catchError(() => {
          return of(this.getMockListResponse(filter));
        }),
      );
  }

  getClientById(id: string): Observable<ClientItem> {
    return this.apiClient
      .get<ClientItem>(`${MASTER_ENDPOINTS.CLIENTS}/${id}`, 'api')
      .pipe(
        catchError(() => {
          const item = this.mockData.find((c) => c.id === id);
          if (!item) {
            throw new Error(`Client with ID ${id} not found`);
          }
          return of({ ...item });
        }),
      );
  }

  createClient(data: Partial<ClientItem>): Observable<ClientItem> {
    return this.apiClient
      .post<ClientItem>(MASTER_ENDPOINTS.CLIENTS, data, 'api')
      .pipe(
        catchError(() => {
          const newItem: ClientItem = {
            id: `cl-${Date.now()}`,
            clientCode: data.clientCode || 'CLI-NEW',
            clientName: data.clientName || 'New Client',
            email: data.email || 'client@example.com',
            phone: data.phone || '',
            isActive: data.isActive ?? true,
            addresses: data.addresses || [],
            createdAt: new Date().toISOString(),
          };
          this.mockData = [newItem, ...this.mockData];
          return of(newItem);
        }),
      );
  }

  updateClient(id: string, data: Partial<ClientItem>): Observable<ClientItem> {
    return this.apiClient
      .put<ClientItem>(`${MASTER_ENDPOINTS.CLIENTS}/${id}`, data, 'api')
      .pipe(
        catchError(() => {
          const index = this.mockData.findIndex((c) => c.id === id);
          if (index === -1) {
            throw new Error(`Client with ID ${id} not found`);
          }
          const updated: ClientItem = {
            ...this.mockData[index],
            ...data,
            updatedAt: new Date().toISOString(),
          };
          this.mockData[index] = updated;
          return of(updated);
        }),
      );
  }

  deleteClient(id: string): Observable<void> {
    return this.apiClient
      .delete<void>(`${MASTER_ENDPOINTS.CLIENTS}/${id}`, 'api')
      .pipe(
        catchError(() => {
          this.mockData = this.mockData.filter((c) => c.id !== id);
          return of(undefined);
        }),
        map(() => undefined),
      );
  }

  private getMockListResponse(filter: ClientQueryFilter): ClientListResponse {
    let filtered = [...this.mockData];

    if (filter.search) {
      const q = filter.search.toLowerCase().trim();
      filtered = filtered.filter(
        (item) =>
          item.clientCode.toLowerCase().includes(q) ||
          item.clientName.toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q),
      );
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
