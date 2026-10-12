import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@/core/api/api-client.service';
import { Observable } from 'rxjs';
import { TRIP_EXPENSES_ENDPOINTS, VEHICLE_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class TripExpensesService {
    private apiClient = inject(ApiClientService);

    get dropdownEndpoints() {
        return {
            vehicle: `${VEHICLE_ENDPOINTS.GET_ALL}`,
            quickCode: `${QUICK_CODE_ENDPOINTS.GET_ALL}`
        };
    }

    getTripExpenses(payload: any): Observable<any> {
        return this.apiClient.post(TRIP_EXPENSES_ENDPOINTS.GET_ALL, payload);
    }

    addTripExpense(payload: any): Observable<any> {
        return this.apiClient.post(TRIP_EXPENSES_ENDPOINTS.ADD, payload);
    }

    updateTripExpense(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${TRIP_EXPENSES_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    getTripExpenseDetail(id: string, payload: any = {}): Observable<any> {
        return this.apiClient.post(`${TRIP_EXPENSES_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }
}
