import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Widget } from '../models/dashboard.model';
import { ApiClientService } from 'src/app/core/api/api-client.service';
import { CALL_ANALYTICS_ENDPOINTS } from 'src/app/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class DashboardDataService {
  private apiClient = inject(ApiClientService);
  
  getDashboardConfig(payload?: any): Observable<Widget[]> {
    return this.apiClient.post(CALL_ANALYTICS_ENDPOINTS.GET_SUMMARY, payload || {}).pipe(
      map((res: any) => {
        // Handle response mapping based on backend structure
        return res?.data || res || [];
      })
    );
  }
}
