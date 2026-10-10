import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  TYRE_FLEET_ORDER_BILL_ENDPOINTS,
  TYRE_MASTER_ENDPOINTS,
  VENDOR_ENDPOINTS,
  LOCATION_ENDPOINTS,
  STORE_ENDPOINTS,
} from '@/apiEndPoint';

@Injectable({ providedIn: 'root' })
export class TyreFleetService {
  private apiClient = inject(ApiClientService);

  // ── Order Bill CRUD ─────────────────────────────────────────────────────────

  getOrderBillList(payload: any): Observable<any> {
    return this.apiClient.post<any>(TYRE_FLEET_ORDER_BILL_ENDPOINTS.GET_ALL, payload);
  }

  addOrderBill(payload: any): Observable<any> {
    return this.apiClient.post<any>(TYRE_FLEET_ORDER_BILL_ENDPOINTS.ADD, payload);
  }

  updateOrderBill(id: string, payload: any): Observable<any> {
    return this.apiClient.put<any>(`${TYRE_FLEET_ORDER_BILL_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  getOrderBillDetail(id: string): Observable<any> {
    const payload = {
      include: {
        tyres: {
          select: {
            id: true,
            tyreId: true,
            remarks: true,
            saleAmount: true,
            currentDepth: true,
            initialDepth: true,
            currentKm: true,
            initialKm: true,
            "tyre": {
              "select": {
                "id": true,
                "tyreNumber": true,
                "make": true,
                "model": true,
                "size": true,
                "totalKms": true,
                "currentDepth": true,
                "initialDepth": true,
                "currentKm": true,
                "initialKm": true,
                "purchaseDate": true,
                "currentCost": true,
                "purchaseCost": true,
                "life": true,
                "stockStatus": {
                  "select": {
                    "id": true,
                    "status": true,
                    "nameCode": true
                  }
                },
                "inventoryStatus": {
                  "select": {
                    "id": true,
                    "status": true,
                    "nameCode": true
                  }
                }
              }
            },


          }
        },
        vendor: {
          select: {
            nameCode: true,
            id: true
          }
        },
        store: {
          select: {
            storeName: true,
            id: true
          }
        },
        location: {
          select: {
            nameCode: true,
            id: true
          }
        }
      }
    };
    return this.apiClient.post<any>(`${TYRE_FLEET_ORDER_BILL_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  deleteOrderBill(id: string): Observable<any> {
    return this.apiClient.delete<any>(`${TYRE_FLEET_ORDER_BILL_ENDPOINTS.DELETE}/${id}`);
  }

  closeTyreOrder(id: string): Observable<any> {
    return this.apiClient.post<any>(`${TYRE_FLEET_ORDER_BILL_ENDPOINTS.CLOSE_TYRE_ORDER}/${id}`, {});
  }

  // ── Vendor Lookup ───────────────────────────────────────────────────────────

  searchVendors(search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, nameCode: true },
    };
    if (search) {
      payload.filters = { nameCode: { contains: search } };
    }
    return this.apiClient.post<any>(VENDOR_ENDPOINTS.GET_ALL, payload);
  }

  // ── Location Lookup ─────────────────────────────────────────────────────────

  searchLocations(search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, nameCode: true },
    };
    if (search) {
      payload.filters = { nameCode: { contains: search } };
    }
    return this.apiClient.post<any>(LOCATION_ENDPOINTS.GET_ALL, payload);
  }

  // ── Store Lookup (dependent on location) ────────────────────────────────────

  getStores(locationId: string, search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { locationId },
      select: {
        storeName: true,
        id: true,
        contactPerson: { select: { nameCode: true } },
        location: { select: { nameCode: true } },
      },
    };
    if (search) {
      payload.filters.storeName = { contains: search };
    }
    return this.apiClient.post<any>(STORE_ENDPOINTS.GET_ALL, payload);
  }

  // ── Tyre Lookup (filtered by currentStoreId) ─────────────────────────────────

  searchTyres(storeId: string, search: string = '', orderType?: string, vendorId?: string): Observable<any> {
    const filters: any = {
      currentStoreId: storeId,
    };
    if (vendorId) {
      filters.vendorId = vendorId;
    }
    if (orderType) {
      const typeStr = orderType.trim().toUpperCase();
      if (typeStr === 'SCRAP' || typeStr === 'SCRAPE') {
        // filters.stockStatus = { code: 'AVL' };
        filters.inventoryStatus = { code: 'SCM' };
      } else if (typeStr === 'CLAIM' || typeStr === 'CLAIMED') {
        // filters.stockStatus = { code: 'AVL' };
        filters.inventoryStatus = { code: 'WCM' };
      } else if (typeStr === 'REMOULD' || typeStr === 'REMOLD') {
        // filters.stockStatus = { code: 'AVL' };
        filters.inventoryStatus = { code: 'RMM' };
      }
    }
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        id: true,
        tyreNumber: true,
        make: true,
        model: true,
        size: true,
        totalKms: true,
        currentDepth: true,
        initialDepth: true,
        currentKm: true,
        initialKm: true,
        purchaseDate: true,
        currentCost: true,
        purchaseCost: true,
        life: true,
        stockStatus: {
          select: {
            id: true,
            status: true,
            nameCode: true,
            code: true,
          }
        },
        inventoryStatus: {
          select: {
            id: true,
            status: true,
            nameCode: true,
            code: true,
          }
        }
      },
      filters,
    };
    if (search) {
      payload.filters.tyreNumber = { contains: search };
    }
    return this.apiClient.post<any>(TYRE_MASTER_ENDPOINTS.GET_ALL, payload);
  }
}
