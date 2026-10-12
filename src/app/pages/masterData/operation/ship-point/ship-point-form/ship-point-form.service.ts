import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@/core/api/api-client.service';
import { LONGITUDE_LATITUDE_ENDPOINTS, CUSTOMER_ENDPOINTS } from '@/apiEndPoint';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class ShipPointFormService {
  private apiClient = inject(ApiClientService);

  getGeoFromLocationName(address: string): Observable<any> {
    return this.apiClient.post<any>(LONGITUDE_LATITUDE_ENDPOINTS.LOCATION, { address });
  }

  getCustomerById(id: string): Observable<any> {
    return this.apiClient.post<any>('customer/search-customer', {
      filters: { id },
      select: { nameCode: true, id: true, name: true }
    }).pipe(
      map(res => {
        // Handle paginated search response or direct array
        const data = res?.data?.data || res?.data || res || [];
        return Array.isArray(data) && data.length > 0 ? data[0] : null;
      })
    );
  }
}
