import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { TRANSPORT_ROUTE_LEG_ENDPOINTS, LONGITUDE_LATITUDE_ENDPOINTS, KILOMETER_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

export interface GeoLocation {
  latitude: number | null;
  longitude: number | null;
}

export interface ViaEntry {
  from: string;
  to: string;
  kilometers: number;
}

export interface TransportRoutePayload {
  name: string;
  fromGeoName: string;
  fromGoogleLoc: GeoLocation;
  toGeoName: string;
  toGoogleLoc: GeoLocation;
  transportModeId: string | null;
  googleKm: number | null;
  routeKm: number | null;
  t_hrs: number | null;
  t_days: number | null;
  geoTypeId: string | null;
  user_days: number | null;
  user_hrs: number | null;
  via?: ViaEntry[];
}

@Injectable({ providedIn: 'root' })
export class TransportRouteService {
  private readonly apiClient = inject(ApiClientService);

  searchTransportRoutes<T>(payload: unknown): Observable<T> {
    return this.apiClient.post<T>(TRANSPORT_ROUTE_LEG_ENDPOINTS.GET_ALL, payload);
  }

  getTransportRoute<T>(id: string): Observable<T> {
    return this.apiClient.get<T>(`${TRANSPORT_ROUTE_LEG_ENDPOINTS.GET_DETAIL}/${id}`);
  }

  addTransportRoute<T>(payload: TransportRoutePayload): Observable<T> {
    return this.apiClient.post<T>(TRANSPORT_ROUTE_LEG_ENDPOINTS.ADD, payload);
  }

  detailTransportRoute<T>(id: string, payload: any): Observable<T> {
    return this.apiClient.post<T>(`${TRANSPORT_ROUTE_LEG_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  updateTransportRoute<T>(id: string, payload: TransportRoutePayload): Observable<T> {
    return this.apiClient.put<T>(`${TRANSPORT_ROUTE_LEG_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  deleteTransportRoute<T>(id: string): Observable<T> {
    return this.apiClient.delete<T>(`${TRANSPORT_ROUTE_LEG_ENDPOINTS.DELETE}/${id}`);
  }

  searchQuickCode<T>(codeType: string): Observable<T> {
    return this.apiClient.post<T>(QUICK_CODE_ENDPOINTS.GET_ALL, {
      filters: { codeType },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    });
  }

  /** Generic geo-name search — endpoint varies by geo type (State/City/District/...) */
  searchGeo<T>(endpoint: string, payload: unknown): Observable<T> {
    return this.apiClient.post<T>(endpoint, payload);
  }

  /** Resolves lat/lng for a free-text address when the dropdown option has none. */
  getLocation<T>(address: string): Observable<T> {
    return this.apiClient.post<T>(LONGITUDE_LATITUDE_ENDPOINTS.LOCATION, { address });
  }

  /** Google-distance/duration lookup between two lat/lng pairs for a given transport mode. */
  getKilometer<T>(origins: string, destinations: string, mode: string): Observable<T> {
    return this.apiClient.post<T>(KILOMETER_ENDPOINTS.GET_KILOMETERS, { origins, destinations, mode });
  }
}