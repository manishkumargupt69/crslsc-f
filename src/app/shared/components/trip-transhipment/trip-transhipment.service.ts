import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@/core/api/api-client.service';
import { TRIP_ENDPOINTS } from '@/apiEndPoint';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class TripTranshipmentService {
  private apiClient = inject(ApiClientService);

  submitTranshipment(payload: any): Observable<any> {
    return this.apiClient.post<any>(TRIP_ENDPOINTS.TRANSHIPMENT, payload);
  }
}
