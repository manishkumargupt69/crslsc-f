import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ApiClientService } from '@/core/api/api-client.service';
import { ORM_FLEET_MAINTENANCE, ORM_ENDPOINTS, JOBSHEET_MECHANIC_WORK, MASTER_MECHANIC, VEHICLE_DAILY_KILOMETER_ENDPOINTS, VEHICLE_STATUS_LOG_ENDPOINTS, TYRE_MASTER_ENDPOINTS, JOB_SHEET_MANAGMENT_ENDPOINTS, ON_HAND_INVENTORY_ENDPOINTS } from '@/apiEndPoint';
import { INTERCEPTOR_HEADERS } from 'src/auth-interceptor';

@Injectable({
  providedIn: 'root'
})
export class FleetMaintenanceService {
  private apiClient = inject(ApiClientService);

  getOrmList(payload: any): Observable<any> {
    return this.apiClient.post<any>(ORM_FLEET_MAINTENANCE.GET_ALL, payload);
  }

  getOrmDetail(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.post<any>(`${ORM_FLEET_MAINTENANCE.GET_DETAIL}/${id}`, payload);
  }

  addOrm(data: any): Observable<any> {
    return this.apiClient.post<any>(ORM_FLEET_MAINTENANCE.ADD, data);
  }

  updateOrm(id: string, data: any): Observable<any> {
    return this.apiClient.put<any>(`${ORM_FLEET_MAINTENANCE.UPDATE}/${id}`, data);
  }

  deleteOrm(id: string): Observable<any> {
    return this.apiClient.delete<any>(`${ORM_FLEET_MAINTENANCE.DELETE}/${id}`);
  }

  completeOrm(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.put<any>(`${ORM_ENDPOINTS.ORM_COMPLETE}/${id}`, payload);
  }

  updateOrmRemark(id: string, payload: FormData | { remark: string } | any): Observable<any> {
    const options = { headers: { [INTERCEPTOR_HEADERS.NO_LOADER]: '1' } };
    return this.apiClient.put<any>(`${ORM_ENDPOINTS.UPDATE_REMARK}/${id}`, payload, 'api', options).pipe(
      catchError((err) => {
        if (err?.status === 404 || err?.status === 405) {
          return this.apiClient.post<any>(`${ORM_ENDPOINTS.UPDATE_REMARK}/${id}`, payload, 'api', options);
        }
        return throwError(() => err);
      })
    );
  }

  getOrmRemarkHistory(id: string, payload: any = {}): Observable<any> {
    const options = { headers: { [INTERCEPTOR_HEADERS.NO_LOADER]: '1' } };
    return this.apiClient.post<any>(`${ORM_ENDPOINTS.REMARK_HISTORY}/${id}`, payload, 'api', options).pipe(
      catchError((err) => {
        if (err?.status === 404 || err?.status === 405) {
          return this.apiClient.get<any>(`${ORM_ENDPOINTS.REMARK_HISTORY}/${id}`, 'api', options);
        }
        return throwError(() => err);
      })
    );
  }

  searchJobSheets(payload: any): Observable<any> {
    return this.apiClient.post<any>(JOBSHEET_MECHANIC_WORK.GET_ALL, payload);
  }

  searchJobSheetForAudio(payload: any): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_MANAGMENT_ENDPOINTS.GET_ALL, payload);
  }

  getJobSheetDetail(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.post<any>(`${JOB_SHEET_MANAGMENT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  startWork(id: string, data: any): Observable<any> {
    return this.apiClient.put<any>(`${JOBSHEET_MECHANIC_WORK.START}/${id}`, data);
  }

  endWork(id: string, data: any): Observable<any> {
    return this.apiClient.put<any>(`${JOBSHEET_MECHANIC_WORK.END}/${id}`, data);
  }

  getWorkItemMaterials(id: string): Observable<any> {
    return this.apiClient.post<any>(`${JOBSHEET_MECHANIC_WORK.WORK_ITEM_MATERIALS}/${id}`, {});
  }

  holdWork(id: string, data: any): Observable<any> {
    return this.apiClient.put<any>(`${JOBSHEET_MECHANIC_WORK.HOLD}/${id}`, data);
  }

  resumeWork(id: string, data: any): Observable<any> {
    return this.apiClient.put<any>(`${JOBSHEET_MECHANIC_WORK.RESUME}/${id}`, data);
  }

  getAllMechanics(payload: any = {}): Observable<any> {
    return this.apiClient.post<any>(MASTER_MECHANIC.GET_ALL, payload);
  }

  getVehicleDailyKilometer(payload: any): Observable<any> {
    return this.apiClient.post<any>(VEHICLE_DAILY_KILOMETER_ENDPOINTS.GET_ALL, payload);
  }

  getVehicleStatusLog(payload: any): Observable<any> {
    return this.apiClient.post<any>(VEHICLE_STATUS_LOG_ENDPOINTS.GET_ALL, payload);
  }

  issuedTyre(payload: any): Observable<any> {
    return this.apiClient.post<any>(TYRE_MASTER_ENDPOINTS.ISSUED, payload);
  }
  receiptTyre(payload: any): Observable<any> {
    return this.apiClient.post<any>(TYRE_MASTER_ENDPOINTS.RECEIPT, payload);
  }

  detailTyre(id: string, payload?: any): Observable<any> {
    return this.apiClient.post(`${TYRE_MASTER_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  getOnHandInventory(payload: any): Observable<any> {
    return this.apiClient.post<any>(ON_HAND_INVENTORY_ENDPOINTS.GET_ALL, payload);
  }
}
