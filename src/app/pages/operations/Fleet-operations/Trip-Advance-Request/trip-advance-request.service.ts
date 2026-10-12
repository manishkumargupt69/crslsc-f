import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@/core/api/api-client.service';
import { environment } from 'src/environment/environment';
import { Observable } from 'rxjs';
import { TRIP_ENDPOINTS, VEHICLE_ENDPOINTS, QUICK_CODE_ENDPOINTS, VENDOR_ENDPOINTS, TRIP_ADVANCE_REQUEST_ENDPOINTS, TRIP_ADVANCE_DISBURSE_ENDPOINTS, BUDGET_ASSIGNMENT_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class TripAdvanceRequestService {
  private apiClient = inject(ApiClientService);
  private baseUrl = environment.baseUrls.api;

  get dropdownEndpoints() {
    return {
      vehicle: `${VEHICLE_ENDPOINTS.GET_ALL}`,
      quickCode: `${QUICK_CODE_ENDPOINTS.GET_ALL}`,
      vendor: `${VENDOR_ENDPOINTS.GET_ALL}`,
      advanceTypeMaster: `advanceType/search-advanceType`
    };
  }


  getBudgetAssignment(vehicleNumber: string, tripNumber: string): Observable<any> {
    const payload = {
      filters: {
        vehicleNumber: { equals: vehicleNumber },
        tripNumber: { equals: tripNumber }
      },
      select: {
        id: true,
        vehicleNumber: true,
        tripNumber: true,
        budgetAmount: true,
        budgetedCash: true,
        budgetedHSDAmount: true,
        budgetedDiesel: true,
        budgetedHSD: true,
        budgetedDieselLtr: true,
        budgetedHSDLtr: true,
        otherCashAdvance: true,
        otherBudgetedCash: true,
        other: true,
        advDisbursedAmount: true,
        alreadyGivenAdvance: true,
        advanceGivenCash: true,
        advHSDDisbursedAmount: true,
        alreadyGivenFuel: true,
        fuelGiven: true,
        advHSDDisbursed: true,
        alreadyGivenFuelLtr: true,
        alreadyGivenOther: true,
        advOtherDisbursedAmount: true,
        otherGivenCash: true,
        otherCashGiven: true,
        advReqAmount: true,
        advReqHSD: true,
        advReqHSDAmount: true,
        advReqOther: true,
        advReqOtherAmount: true
      }
    };
    return this.apiClient.post(BUDGET_ASSIGNMENT_ENDPOINTS.SEARCH, payload);
  }

  getUnsettledAdvance(vehicleNumber: string): Observable<any> {
    const loginInfoStr = localStorage.getItem('loginInfo');
    const loginInfo = loginInfoStr ? JSON.parse(loginInfoStr) : null;
    const clientId = loginInfo?.userData?.clientId || loginInfo?.clientId || null;
    const companyId = localStorage.getItem('selectCompanyId') || loginInfo?.userData?.companyId || null;

    const payload = {
      vehicleNumber,
      clientId: clientId ? Number(clientId) : null,
      companyId
    };
    return this.apiClient.post(TRIP_ADVANCE_REQUEST_ENDPOINTS.UNSETTLED_ADVANCE, payload);
  }

  // Replace with the exact endpoint created by the backend team for fetching Trip Details by Vehicle
  getTripDetailsByVehicle(vehicleId: string): Observable<any> {
    const payload = {
      filters: { vehicleId: { equals: vehicleId } },
      sortBy: 'createdAt',
      sortOrder: 'desc',
      limit: 1
    };
    return this.apiClient.post(TRIP_ENDPOINTS.GET_ALL, payload);
  }

  getAdvanceTypes(payload: any): Observable<any> {
    return this.apiClient.post(this.dropdownEndpoints.advanceTypeMaster, payload);
  }

  getQuickCodes(payload: any): Observable<any> {
    return this.apiClient.post(this.dropdownEndpoints.quickCode, payload);
  }

  addTripAdvanceRequest(payload: any): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_REQUEST_ENDPOINTS.ADD, payload);
  }

  updateTripAdvanceRequest(id: string, payload: any): Observable<any> {
    return this.apiClient.put(`${TRIP_ADVANCE_REQUEST_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  getTripAdvanceRequests(payload: any): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_REQUEST_ENDPOINTS.GET_ALL, payload);
  }

  getAdvanceDisbursements(payload: any): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_DISBURSE_ENDPOINTS.GET_ALL, payload);
  }

  deleteTripAdvanceRequest(ids: any[]): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_REQUEST_ENDPOINTS.DELETE, ids);
  }

  detailTripAdvance(id: string, payload: any): Observable<any> {
    return this.apiClient.post(`${TRIP_ADVANCE_REQUEST_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  updateAdvanceRequestStatus(payload: { ids: string[], status: string }): Observable<any> {
    return this.apiClient.put(TRIP_ADVANCE_REQUEST_ENDPOINTS.UPDATE_STATUS, payload);
  }

  processDisbursement(payload: { id: string, type: string }): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_REQUEST_ENDPOINTS.PROCESS_DISBURSEMENT, payload);
  }

  searchDisbursements(advanceRequestId: string, payload: any = {}): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_DISBURSE_ENDPOINTS.GET_ALL, payload);
  }

  addDisbursement(payload: any): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_DISBURSE_ENDPOINTS.ADD, payload);
  }

  downloadHappayExcel(ids: string[]): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_DISBURSE_ENDPOINTS.HAPPAY_DOWNLOAD, { advanceRequestIds: ids });
  }

  downloadHsdExcel(ids: string[]): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_DISBURSE_ENDPOINTS.HSD_DOWNLOAD, { advanceRequestIds: ids });
  }

  uploadHappayExcel(formData: FormData): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_DISBURSE_ENDPOINTS.HAPPAY_UPLOAD, formData);
  }

  uploadHsdExcel(formData: FormData): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_DISBURSE_ENDPOINTS.HSD_UPLOAD, formData);
  }

  cancelTripAdvanceRequest(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.put(`${TRIP_ADVANCE_REQUEST_ENDPOINTS.CANCEL}/${id}`, payload);
  }

  triggerFileDownload(relativeUrl: string): void {
    if (!relativeUrl) return;
    const baseUrl = this.baseUrl.replace(/\/$/, '');
    const fileUrl = baseUrl + (relativeUrl.startsWith('/') ? relativeUrl : '/' + relativeUrl);
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = '';
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}