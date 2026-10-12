import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { TYRE_JOBSHEET_ENDPOINTS, VEHICLE_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class TyreJobsheetService {
  private readonly apiClient = inject(ApiClientService);

  getWheelPositions(): Observable<any> {
    return this.apiClient.post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
      filters: {
        codeType: 'TyreWheelPosition'
      },
      select: {
        id: true,
        codeValue: true,
        codeDescription: true
      },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    });
  }

  searchTyreJobSheet(payload: any): Observable<any> {
    return this.apiClient.post<any>(TYRE_JOBSHEET_ENDPOINTS.GET_ALL, payload);
  }

  getTyreJobSheetDetail(id: string, payload: any = {}): Observable<any> {
    const defaultPayload = {
      include: {
        tyreSupervisor: {
          select: {
            id: true,
            name: true,
            nameCode: true
          }
        },
        tyreJobSheetDetails: {
          include: {
            lastWheelPosition: {
              select: {
                id: true,
                codeValue: true
              }
            }
          }
        }
      },
      ...payload
    };
    return this.apiClient.post<any>(`${TYRE_JOBSHEET_ENDPOINTS.GET_DETAIL}/${id}`, defaultPayload);
  }

  addTyreJobSheet(payload: any): Observable<any> {
    return this.apiClient.post<any>(TYRE_JOBSHEET_ENDPOINTS.ADD, payload);
  }

  updateTyreJobSheet(id: string, payload: any): Observable<any> {
    return this.apiClient.put<any>(`${TYRE_JOBSHEET_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  updateTyreReading(payload: any): Observable<any> {
    return this.apiClient.post<any>(TYRE_JOBSHEET_ENDPOINTS.UPDATE_READING, payload);
  }

  deleteTyreJobSheet(id: string): Observable<any> {
    return this.apiClient.delete<any>(`${TYRE_JOBSHEET_ENDPOINTS.DELETE}/${id}`);
  }

  getVehicleDetail(id: string, payload: any = {}): Observable<any> {
    const defaultPayload = {
      include: {
        model: true,
        make: true,
        currentDriver: true
      },
      ...payload
    };
    return this.apiClient.post<any>(`${VEHICLE_ENDPOINTS.GET_DETAIL}/${id}`, defaultPayload);
  }
}
