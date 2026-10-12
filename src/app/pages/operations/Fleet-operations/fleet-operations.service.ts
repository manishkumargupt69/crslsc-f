import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { FLEET_OPERATIONS_ENDPOINTS, TRIP_BUDGET_ASSIGNMENT_ENDPOINTS, TRIP_ENDPOINTS, BUDGET_ASSIGNMENT_ENDPOINTS, VEHICLE_WITHOUT_CHALLAN } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

@Injectable({
  providedIn: 'root'
})
export class FleetOperationsService {
  private readonly apiClient = inject(ApiClientService);

  getBudgetAssignment(vehicleId: string): Observable<any> {
    return this.apiClient.post(BUDGET_ASSIGNMENT_ENDPOINTS.GET_BY_VEHICLE, { vehicleId });
  }

  getTripDetailsByVehicle(vehicleId: string, customFilters: any = {}, include: any = {}): Observable<any> {
    const payload: any = {
      filters: { vehicleId: { equals: vehicleId }, ...customFilters },
      sortBy: 'createdAt',
      sortOrder: 'desc',
      limit: 1
    };
    if (include && Object.keys(include).length > 0) {
      payload.include = include;
    }
    return this.apiClient.post(TRIP_ENDPOINTS.GET_ALL, payload);
  }

  getFleetOperations(payload: any): Observable<any> {
    return this.apiClient.post(FLEET_OPERATIONS_ENDPOINTS['GET_ALL'], payload);
  }

  refreshBudget(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.apiClient.put<{ status: string; data: any }>(`${FLEET_OPERATIONS_ENDPOINTS['REFRESH_BUDGET']}/${id}`, data);
  }

  deleteFleetOperations(ids: string[]): Observable<{ status: string; data: any }> {
    return this.apiClient.delete<{ status: string; data: any }>(FLEET_OPERATIONS_ENDPOINTS['DELETE'], 'api', {
      body: { ids }
    });
  }

  updateFleetOperations(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.apiClient.put<{ status: string; data: any }>(`${FLEET_OPERATIONS_ENDPOINTS['UPDATE']}/${id}`, data);
  }

  addFleetOperations(data: any): Observable<{ status: string; data: any }> {
    return this.apiClient.post<{ status: string; data: any }>(FLEET_OPERATIONS_ENDPOINTS['ADD'], data);
  }

  getTripBudgetAssignment(payload: any): Observable<any> {
    return this.apiClient.post(`${TRIP_BUDGET_ASSIGNMENT_ENDPOINTS['GET_ALL']}`, payload);
  }

  getLatestVehicleWithoutChallan(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_WITHOUT_CHALLAN.LATEST_VEHICLE, payload);
  }

  getVehicleWithoutChallan(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_WITHOUT_CHALLAN.GET_VEHICLE, payload);
  }
}
