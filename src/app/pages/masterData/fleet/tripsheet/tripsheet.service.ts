
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
    TRIPSHEET_ENDPOINTS,
    TRIP_BUDGET_ASSIGNMENT_ENDPOINTS,
    TRIP_EXPENSES_ENDPOINTS,
    DRIVER_COUNSELLING_ENDPOINTS
} from '@/apiEndPoint';

@Injectable({
    providedIn: 'root'
})
export class TripsheetService {
    private readonly apiClient = inject(ApiClientService);

    updateTripsheet(id: string, payload: any): Observable<any> {
        return this.apiClient.put(`${TRIPSHEET_ENDPOINTS.UPDATE}/${id}`, payload);
    }

    addTripsheet(payload: any): Observable<any> {
        return this.apiClient.post(TRIPSHEET_ENDPOINTS.ADD, payload);
    }

    detailTripsheet(id: string, payload: any): Observable<any> {
        return this.apiClient.post(`${TRIPSHEET_ENDPOINTS.GET_DETAIL}/${id}`, payload);
    }

    getTripBudgetAssignments(tripIds: string[]): Observable<any> {
        const payload = {
            page: 1,
            limit: 1000,
            sortBy: 'createdAt',
            sortOrder: 'desc',
            select: {
                tripId: true,
                budgetAmount: true,
                budgetedHSD: true,
                budgetedHSDAmount: true,
                tripSheetNo: true,
                tripNumber: true,
                disburses: true
            },
            filters: {
                tripId: {
                    in: tripIds
                }
            }
        };
        return this.apiClient.post(TRIP_BUDGET_ASSIGNMENT_ENDPOINTS.GET_ALL, payload);
    }

    getTripExpenses(tripIds: string[]): Observable<any> {
        const payload = {
            filters: {
                tripId: {
                    in: tripIds
                }
            },
            select: {
                expenseDate: true,
                vehicleNumber: true,
                expenseAmount: true,
                approvedAmount: true,
                expenseStatus: true,
                tripAdvanceRequestId: true,
                remarks: true,
                expenseType: {
                    select: {
                        codeValue: true
                    }
                },
                status: {
                    select: {
                        codeValue: true
                    }
                },
                trip: {
                    select: {
                        id: true,
                        tripNumber: true,
                        source: true
                    }
                },
                tripAdvanceRequest: {
                    select: {
                        advanceAmount: true,
                        approvedAmount: true,
                        disburseAmount: true,
                        balanceAmount: true,
                        hsdRatePerLitere: true,
                        hsdLtr: true
                    }
                }
            },
            limit: 1000
        };
        return this.apiClient.post(TRIP_EXPENSES_ENDPOINTS.GET_ALL, payload);
    }

    getDriverCounselling(vehicleId?: string, driverId?: string): Observable<any> {
        const filters: any = {};
        if (vehicleId) {
            filters.vehicleId = { equals: vehicleId };
        } else if (driverId) {
            filters.driverId = { equals: driverId };
        }
        const payload = {
            filters,
            include: {
                vehicle: { select: { vehicleNumber: true } },
                docType: { select: { codeValue: true } },
                driver: { select: { nameCode: true, code: true } },
                incidentCategory: { select: { codeValue: true } }
            },
            limit: 1000,
            sortBy: 'createdAt',
            sortOrder: 'desc'
        };
        return this.apiClient.post(DRIVER_COUNSELLING_ENDPOINTS.GET_ALL, payload);
    }
}


