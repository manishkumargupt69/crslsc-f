import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CITY_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  LOCATION_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  REGION_ENDPOINTS,
  STATE_ENDPOINTS,
  SUB_ZONE_ENDPOINTS,
  SUBURB_ENDPOINTS,
  ZONE_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

export type GeoMasterType =
  | 'country'
  | 'state'
  | 'city'
  | 'postal-code'
  | 'suburb'
  | 'region'
  | 'zone'
  | 'sub-zone'
  | 'port'
  | 'terminal';

/**
 * Enterprise Feature Service for Geo Masters.
 * Routes API calls strictly through ApiClientService without hardcoded mock data.
 * Adheres to AGENTS.md Rule 1 and Rule 4.
 */
@Injectable({
  providedIn: 'root',
})
export class GeoMastersService {
  private readonly apiClient = inject(ApiClientService);

  private readonly endpointMap: Record<GeoMasterType, any> = {
    'country': COUNTRY_ENDPOINTS,
    'state': STATE_ENDPOINTS,
    'city': CITY_ENDPOINTS,
    'postal-code': POSTALCODE_ENDPOINTS,
    'suburb': SUBURB_ENDPOINTS,
    'region': REGION_ENDPOINTS,
    'zone': ZONE_ENDPOINTS,
    'sub-zone': SUB_ZONE_ENDPOINTS,
    'port': LOCATION_ENDPOINTS,
    'terminal': LOCATION_ENDPOINTS,
  };

  getEndpoints(master: GeoMasterType): any {
    return this.endpointMap[master];
  }

  search(master: GeoMasterType, payload: any): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.post(ep.GET_ALL, payload);
  }

  getById(master: GeoMasterType, id: string, payload: any = {}): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.post(`${ep.GET_DETAIL}/${id}`, payload);
  }

  add(master: GeoMasterType, data: any): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.post(ep.ADD, data);
  }

  update(master: GeoMasterType, id: string, data: any): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.put(`${ep.UPDATE}/${id}`, data);
  }

  delete(master: GeoMasterType, ids: string[]): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.delete(ep.DELETE, 'api', { body: { ids } });
  }

  facility(master: 'city' | 'postal-code' | 'suburb', payload: any): Observable<any> {
    const ep = this.getEndpoints(master);
    return this.apiClient.post(ep.FACILITY, payload);
  }
}
