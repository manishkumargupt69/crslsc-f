import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { MATERIAL_REQUEST_ENDPOINTS, ON_HAND_INVENTORY_ENDPOINTS } from '@/apiEndPoint';

export interface MaterialIssueItemPayload {
  mrDetailId: string;
  mrIssueId?: string;
  issueQty: number;
  remarks?: string;
  serialNos?: string[];
  stockStatusId?: string | null;
  inventoryStatusId?: string | null;
}

export interface MaterialConsumeItemPayload {
  mrDetailId: string;
  consumeQty: number;
  remarks?: string;
}

export interface MaterialReturnItemPayload {
  mrDetailId: string;
  returnQty: number;
  remarks?: string;
  serialNos?: string[];
}

@Injectable({
  providedIn: 'root'
})
export class MaterialAgainstJobsheetService {
  private readonly apiClient = inject(ApiClientService);

  getMaterialAgainstJobsheetList(payload: any): Observable<any> {
    return this.apiClient.post<any>(MATERIAL_REQUEST_ENDPOINTS.GET_ALL, payload);
  }

  getMaterialRequestDetail(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.post<any>(`${MATERIAL_REQUEST_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  issueMaterial(payload: { materials: MaterialIssueItemPayload[] } | any): Observable<any> {
    const finalPayload = Array.isArray(payload?.materials) ? payload : { materials: [payload] };
    return this.apiClient.post<any>(MATERIAL_REQUEST_ENDPOINTS.ISSUE_MATERIAL, finalPayload);
  }

  consumeMaterial(payload: { materials: MaterialConsumeItemPayload[] } | any): Observable<any> {
    const finalPayload = Array.isArray(payload?.materials) ? payload : { materials: [payload] };
    return this.apiClient.post<any>(MATERIAL_REQUEST_ENDPOINTS.CONSUME_MATERIAL, finalPayload);
  }

  returnMaterial(payload: { materials: MaterialReturnItemPayload[] } | any): Observable<any> {
    const finalPayload = Array.isArray(payload?.materials) ? payload : { materials: [payload] };
    return this.apiClient.post<any>(MATERIAL_REQUEST_ENDPOINTS.RETURN_MATERIAL, finalPayload);
  }

  getOnHandQty(
    paramsOrLocationId: any,
    storeId?: string,
    itemId?: string,
    itemSubGroupId?: string,
    inventoryStatus?: any,
    stockStatus?: any
  ): Observable<any> {
    const filters: any = {};
    let locId = '';
    let stId = '';
    let itId = '';
    let subGrpId = '';
    let invStatus: any = null;
    let stkStatus: any = null;

    if (paramsOrLocationId && typeof paramsOrLocationId === 'object' && !Array.isArray(paramsOrLocationId)) {
      locId = paramsOrLocationId.locationId || '';
      stId = paramsOrLocationId.storeId || '';
      itId = paramsOrLocationId.itemId || '';
      subGrpId = paramsOrLocationId.itemSubGroupId || '';
      invStatus = paramsOrLocationId.inventoryStatusId || paramsOrLocationId.inventoryStatus || null;
      stkStatus = paramsOrLocationId.stockStatusId || paramsOrLocationId.stockStatus || null;
    } else {
      locId = paramsOrLocationId || '';
      stId = storeId || '';
      itId = itemId || '';
      subGrpId = itemSubGroupId || '';
      invStatus = inventoryStatus;
      stkStatus = stockStatus;
    }

    if (locId) filters.locationId = locId;
    if (stId) filters.storeId = stId;
    if (itId) filters.itemId = itId;
    if (subGrpId) filters.itemSubGroupId = subGrpId;

    if (stkStatus) {
      if (typeof stkStatus === 'object') {
        if (stkStatus.id) filters.stockStatusId = stkStatus.id;
        else if (stkStatus.nameCode) filters.stockStatus = { nameCode: stkStatus.nameCode };
      } else if (typeof stkStatus === 'string') {
        if (/^[0-9a-fA-F-]{36}$/.test(stkStatus)) {
          filters.stockStatusId = stkStatus;
        } else {
          filters.stockStatus = { nameCode: stkStatus };
        }
      }
    }

    if (invStatus) {
      if (typeof invStatus === 'object') {
        if (invStatus.id) filters.inventoryStatusId = invStatus.id;
        else if (invStatus.nameCode) filters.inventoryStatus = { nameCode: invStatus.nameCode };
      } else if (typeof invStatus === 'string') {
        if (/^[0-9a-fA-F-]{36}$/.test(invStatus)) {
          filters.inventoryStatusId = invStatus;
        } else {
          filters.inventoryStatus = { nameCode: invStatus };
        }
      }
    }

    return this.apiClient.post<any>(ON_HAND_INVENTORY_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 25,
      sortBy: 'locationId',
      sortOrder: 'desc',
      select: {
        id: true,
        itemId: true,
        stockStatusId: true,
        inventoryStatusId: true,
        item: {
          select: {
            nameCode: true,
            id: true,
            itemId: true,
            serialNumber: true
          }
        },
        stockQty: true,
        uom: true,
        stockStatus: {
          select: {
            id: true,
            nameCode: true
          }
        },
        inventoryStatus: {
          select: {
            id: true,
            nameCode: true
          }
        }
      },
      filters
    });
  }

  getCombinedOnHandQty(params: {
    locationId?: string | null;
    storeId?: string | null;
    items: Array<{
      itemId: string;
      stockStatusId?: string | null;
      inventoryStatusId?: string | null;
    }>;
  }): Observable<any> {
    const filters: any = {};
    if (params.locationId) filters.locationId = params.locationId;
    if (params.storeId) filters.storeId = params.storeId;

    const orConditions = params.items
      .filter(item => Boolean(item.itemId))
      .map(item => {
        const cond: any = { itemId: item.itemId };
        if (item.stockStatusId) cond.stockStatusId = item.stockStatusId;
        if (item.inventoryStatusId) cond.inventoryStatusId = item.inventoryStatusId;
        return cond;
      });

    if (orConditions.length > 0) {
      filters.OR = orConditions;
    }

    return this.apiClient.post<any>(ON_HAND_INVENTORY_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: Math.max(100, params.items.length * 25),
      sortBy: 'locationId',
      sortOrder: 'desc',
      select: {
        id: true,
        itemId: true,
        stockQty: true,
        uom: true,
        stockStatusId: true,
        inventoryStatusId: true,
        item: {
          select: {
            id: true,
            nameCode: true
          }
        },
        stockStatus: {
          select: {
            id: true,
            nameCode: true
          }
        },
        inventoryStatus: {
          select: {
            id: true,
            nameCode: true
          }
        }
      },
      filters
    });
  }
}
