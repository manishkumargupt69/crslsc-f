import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { VISIBILITY_ENDPOINTS, TRIP_ENDPOINTS } from '@/apiEndPoint';
import { TripTrackingApiResponse, TripTrackingSearchPayload } from './trip-tracking.model';

@Injectable({
  providedIn: 'root'
})
export class TripTrackingService {
  private readonly apiClient = inject(ApiClientService);

  searchTripTracking(payload: TripTrackingSearchPayload): Observable<TripTrackingApiResponse> {
    return this.apiClient.post<TripTrackingApiResponse>(VISIBILITY_ENDPOINTS.TRIP_TRACKING, payload);
  }

  searchTrips(payload: Record<string, unknown>): Observable<any> {
    return this.apiClient.post(TRIP_ENDPOINTS.GET_ALL, payload);
  }
}

