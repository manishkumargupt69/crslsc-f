import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { CITY_ENDPOINTS, COUNTRY_ENDPOINTS, INSTRUCTION_ENDPOINTS, POSTALCODE_ENDPOINTS, QUICK_CODE_ENDPOINTS, REGION_ENDPOINTS, SERVICE_NETWORK_ENDPOINTS, SHIP_POINT_ENDPOINTS, STATE_ENDPOINTS, SUB_ZONE_ENDPOINTS, SUBURB_ENDPOINTS, TRANSPORT_ROUTE_ENDPOINTS, ZONE_ENDPOINTS } from '@/apiEndPoint';
import { PostalCodeComponent } from './postal-code/postal-code.component';

@Injectable({
    providedIn: 'root'
})
export class GeoService {
    private readonly apiClient = inject(ApiClientService);
    readonly countryEndpoint = COUNTRY_ENDPOINTS.GET_ALL;
    readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
    readonly cityEndpoint = CITY_ENDPOINTS.GET_ALL;
    readonly postalCodeEndpoint = POSTALCODE_ENDPOINTS.GET_ALL;
    readonly quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
    readonly shipPointEndpoint = SHIP_POINT_ENDPOINTS.GET_ALL;

    getPostalCode(payload: any): Observable<any> {
        return this.apiClient.post(POSTALCODE_ENDPOINTS.GET_ALL, payload);
    }

    facilityPostalCode(payload: any): Observable<any> {
        return this.apiClient.post(POSTALCODE_ENDPOINTS.FACILITY, payload);
    }

    deletePostalCode(ids: string[]): Observable<any> {
        return this.apiClient.delete(POSTALCODE_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

    getRegion(payload: any): Observable<any> {
        return this.apiClient.post(REGION_ENDPOINTS.GET_ALL, payload);
    }

    deleteRegion(ids: string[]): Observable<any> {
        return this.apiClient.delete(REGION_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

    getRegionDetail(id: string, payload: any = {}): Observable<any> {
        return this.apiClient.post(`${REGION_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    addRegion(payload: any): Observable<any> {
        return this.apiClient.post(REGION_ENDPOINTS.ADD, payload);
    }

    updateRegion(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${REGION_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    getSubZone(payload: any): Observable<any> {
        return this.apiClient.post(SUB_ZONE_ENDPOINTS.GET_ALL, payload);
    }

    deleteSubZone(ids: string[]): Observable<any> {
        return this.apiClient.delete(SUB_ZONE_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

    getSubZoneDetail(id: string, payload: any = {}): Observable<any> {
        return this.apiClient.post(`${SUB_ZONE_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    addSubZone(payload: any): Observable<any> {
        return this.apiClient.post(SUB_ZONE_ENDPOINTS.ADD, payload);
    }

    updateSubZone(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${SUB_ZONE_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    getSuburb(payload: any): Observable<any> {
        return this.apiClient.post(SUBURB_ENDPOINTS.GET_ALL, payload);
    }

    facilitySuburb(payload: any): Observable<any> {
        return this.apiClient.post(SUBURB_ENDPOINTS.FACILITY, payload);
    }

    deleteSuburb(ids: string[]): Observable<any> {
        return this.apiClient.delete(SUBURB_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

    getZone(payload: any): Observable<any> {
        return this.apiClient.post(ZONE_ENDPOINTS.GET_ALL, payload);
    }

    deleteZone(ids: string[]): Observable<any> {
        return this.apiClient.delete(ZONE_ENDPOINTS.DELETE, 'api', { body: { ids } });
    }

    getZoneDetail(id: string, payload: any = {}): Observable<any> {
        return this.apiClient.post(`${ZONE_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    addZone(payload: any): Observable<any> {
        return this.apiClient.post(ZONE_ENDPOINTS.ADD, payload);
    }

    updateZone(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${ZONE_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    getSuburbDetail(id: string, payload: any = {}): Observable<any> {
        return this.apiClient.post(`${SUBURB_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }
    addSuburb(payload: any): Observable<any> {
        return this.apiClient.post(SUBURB_ENDPOINTS.ADD, payload);
    }
    updateSuburb(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${SUBURB_ENDPOINTS.UPDATE}/${id}`, payload);
    }
}
