import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@/core/api/api-client.service';
import { TRIP_ENDPOINTS, VEHICLE_ENDPOINTS } from '@/apiEndPoint';
import { Observable } from 'rxjs';

export interface ShiftedGhuItem {
  cnNumber: string;
  ghuSl: string;
  ghuName: string;
}

export interface TripTranshipmentPayload {
  tripId: string;
  fromCity: string;
  toCity: string;
  km: number;
  vehicleId: string;
  driverId: string;
  reason: string;
  transhipmentDateTime: string;
  remarks?: string | null;
  remainingKm: number;
  shiftedGhus: ShiftedGhuItem[];
}

@Injectable({
  providedIn: 'root'
})
export class TripTranshipmentService {
  private apiClient = inject(ApiClientService);

  submitTranshipment(payload: TripTranshipmentPayload): Observable<any> {
    return this.apiClient.post<any>(TRIP_ENDPOINTS.TRANSHIPMENT, payload);
  }

  getVehicleDetails(vehicleId: string): Observable<any> {
    return this.apiClient.post<any>(VEHICLE_ENDPOINTS.GET_ALL, {
      filters: { id: vehicleId },
      include: {
        currentGPSStatus: true
      },
      page: 1,
      limit: 1
    });
  }
}
