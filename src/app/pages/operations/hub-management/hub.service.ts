import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { of } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { environment } from 'src/environment/environment';
import { BAY_TRANSFER_ENDPOINTS, HUB_FREIGHT_CONSOLIDATE_ENDPOINTS, HUB_INVENTORY_ENDPOINTS, HUB_LOADING_ENDPOINTS, HUB_RECEIPT_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class HubManagementService {
  constructor(private http: HttpClient) { }

  getQuickCodes(codeType: string): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${QUICK_CODE_ENDPOINTS.GET_ALL}`, {
      filters: { codeType },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    });
  }

  // bay transfer
  getBaytransfer(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${BAY_TRANSFER_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteBaytransfer(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${BAY_TRANSFER_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  addBaytransfer(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${BAY_TRANSFER_ENDPOINTS['ADD']}`, data
    );
  }

  getBaytransferDetail(id: string, payload: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${BAY_TRANSFER_ENDPOINTS['GET_DETAIL']}/${id}`, payload
    );
  }
  updateBaytransfer(data: any, id: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${BAY_TRANSFER_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }


  //  hub-Loading inventory 
  geteligibleCnList(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${HUB_INVENTORY_ENDPOINTS['GET_ALL']}`, payload);
  }
  scanEligibleList(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${HUB_INVENTORY_ENDPOINTS['SCAN']}`, payload);
  }

  markDamage(id: string, payload: FormData): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${HUB_INVENTORY_ENDPOINTS['DAMAGE']}/${id}`, payload);
  }

  getGhuDepsHistory(cnId: string, payload: any = {}): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${HUB_INVENTORY_ENDPOINTS['DEPS_HISTORY']}/${cnId}`, payload);
  }

  markGhuDeps(payload: any): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${HUB_INVENTORY_ENDPOINTS['DAMAGE']}`, payload);
  }

  markGhuPilferage(payload: any): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${HUB_INVENTORY_ENDPOINTS['PILFERAGE']}`, payload);
  }

  // hub receipt 
  hubReceiptDetail(id: string, payload: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${HUB_RECEIPT_ENDPOINTS['GET_DETAIL']}/${id}`, payload
    );
  }

  getHubReceipt(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${HUB_RECEIPT_ENDPOINTS['GET']}`, payload);
  }

  getTripGcs(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${HUB_RECEIPT_ENDPOINTS['GET_TRIP_GCS']}`, payload);
  }

  addHubReceipt(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${HUB_RECEIPT_ENDPOINTS['ADD']}`, data
    );
  }

  scanHubReceipt(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${HUB_RECEIPT_ENDPOINTS['SCAN']}`, data
    );
  }

  hubReceiptDamage(payload: any): Observable<any> {
    return this.http.post(
      `${environment.baseUrls.api}${HUB_RECEIPT_ENDPOINTS['DAMAGE']}`,
      payload
    );
  }

  getFreightConsolidateBranchGcs(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${HUB_FREIGHT_CONSOLIDATE_ENDPOINTS['BRANCH_GCS']}`, payload);
  }

  hubLoading(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${HUB_LOADING_ENDPOINTS['LOADING']}`, payload);
  }

  // Freight Consolidation / Deconsolidation (FCA) — dummy wiring for now
  // NOTE: Backend endpoints are not finalized yet; these methods allow UI integration without breaking builds.

  createFcaConsolidation(payload: any): Observable<any> {
    return this.http.post(
      `${environment.baseUrls.api}${HUB_FREIGHT_CONSOLIDATE_ENDPOINTS['CONSOLIDATE']}`,
      payload
    );
  }

  searchFcNumbers(payload?: { search?: string; branchId?: string }): Observable<any[]> {
    const search = (payload?.search || '').toString().trim();
    const branchId = (payload?.branchId || '').toString().trim();
    const body: Record<string, string> = {
      ...(branchId ? { branchId } : {}),
      ...(search ? { search } : {})
    };

    return this.http
      .post(
        `${environment.baseUrls.api}${HUB_FREIGHT_CONSOLIDATE_ENDPOINTS['SEARCH_FC']}`,
        body
      )
      .pipe(
        map((res: any) => {
          const list = (res?.data?.data || res?.data || res || []) as any;
          if (!Array.isArray(list)) return [];

          return list
            .map((item: any) => {
              if (typeof item === 'string') return { fcNumber: item };
              if (item && typeof item === 'object') return item;
              return null;
            })
            .filter((i: any) => i && (i.fcNumber || i.fcaNumber || i.number))
            .map((i: any) => ({
              ...i,
              id: (i.id || i._id || i.fcId || i.fcaId || '').toString() || i.id,
              fcNumber: (i.fcNumber || i.fcaNumber || i.number || '').toString()
            }));
        })
      );
  }

  getFcaDetails(fcId: string): Observable<any> {
    const id = (fcId || '').toString().trim();
    return this.http.post(
      `${environment.baseUrls.api}${HUB_FREIGHT_CONSOLIDATE_ENDPOINTS['DETAILS_FC']}/${id}`,
      ''
    );
  }

  deconsolidateFca(payload: any): Observable<any> {
    return this.http.post(
      `${environment.baseUrls.api}${HUB_FREIGHT_CONSOLIDATE_ENDPOINTS['DECONSOLIDATE']}`,
      payload
    );
  }

}
