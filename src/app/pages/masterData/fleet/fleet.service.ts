import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  VEHICLE_ENDPOINTS,
  DRIVER_MASTER_ENDPOINTS,
  SERVICE_NETWORK_ENDPOINTS,
  VEHICLE_TYPE_ENDPOINTS,
  TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS,
  TRIP_ADVANCE_MASTER_ENDPOINTS,
  SUB_ADVANCE_TYPE_ENDPOINTS,
  PRODUCT_MODEL_ENDPOINTS,
  Fleet_TRAFFIC_ENDPOINTS,
  DAILY_FUEL_RATE_ENDPOINTS,
  DRIVER_COUNSELLING_ENDPOINTS,
  VEHICLE_EVENT_ENDPOINTS,
  EVENT_ENDPOINTS,
  SUB_EVENT_ENDPOINTS,
  VEHICLE_MAPPING_ENDPOINTS,
  TRIP_ENDPOINTS,
  TRIPSHEET_ENDPOINTS,
  HAPPAY_MASTER_ENDPOINTS,
  VEHICLE_WITHOUT_CHALLAN,
  TYRE_MODEL_CONFIGURE_ENDPOINTS,
} from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class FleetService {
  private readonly apiClient = inject(ApiClientService);

  // Vehicle
  getVehicle(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_ENDPOINTS.GET_ALL, payload);
  }

  addVehicle(payload: unknown): Observable<unknown> {
    return this.apiClient.post(VEHICLE_ENDPOINTS.ADD, payload);
  }

  updateVehicle(id: string, payload: unknown): Observable<unknown> {
    return this.apiClient.put(`${VEHICLE_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  deleteVehicle(ids: string[]): Observable<any> {
    return this.apiClient.delete(VEHICLE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  detailVehicle(id: string, payload?: any): Observable<any> {
    return this.apiClient.post(`${VEHICLE_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  // Driver
  getDriver(payload: any): Observable<any> {
    return this.apiClient.post(DRIVER_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  deleteDriver(ids: string[]): Observable<any> {
    return this.apiClient.delete(DRIVER_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  attachTrailerVehicle(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_ENDPOINTS.ATTACH_VEHICLE, payload);
  }

  detachTrailerVehicle(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_ENDPOINTS.DETACH_VEHICLE, payload);
  }

  // Service Network
  getServiceNetworks(payload: any): Observable<any> {
    return this.apiClient.post(SERVICE_NETWORK_ENDPOINTS.GET_ALL, payload);
  }

  // trip advance budget matrix
  getTripAdvanceBudgetMatrix(payload: any): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS.GET_ALL, payload);
  }

  deleteTripAdvanceBudgetMatrix(ids: string[]): Observable<any> {
    return this.apiClient.delete(TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // trip advance master 
  getTripAdvanceMaster(payload: any): Observable<any> {
    return this.apiClient.post(TRIP_ADVANCE_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  deleteTripAdvanceMaster(ids: string[]): Observable<any> {
    return this.apiClient.delete(TRIP_ADVANCE_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // trip advance sub type
  deleteTripAdvanceSubType(ids: string[]): Observable<any> {
    return this.apiClient.delete(SUB_ADVANCE_TYPE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getTripAdvanceSubType(payload: any): Observable<any> {
    return this.apiClient.post(SUB_ADVANCE_TYPE_ENDPOINTS.GET_ALL, payload);
  }

  // vehicle type
  getVehicleType(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_TYPE_ENDPOINTS.GET_ALL, payload);
  }

  deleteVehicleType(ids: string[]): Observable<any> {
    return this.apiClient.delete(VEHICLE_TYPE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // vehicle type model
  getProductModel(payload: any): Observable<any> {
    return this.apiClient.post(PRODUCT_MODEL_ENDPOINTS.GET_ALL, payload);
  }

  deleteProductModel(ids: string[]): Observable<any> {
    return this.apiClient.delete(PRODUCT_MODEL_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // FleetTraffic
  getFleetTraffic(payload: any): Observable<any> {
    return this.apiClient.post(Fleet_TRAFFIC_ENDPOINTS.GET_ALL, payload);
  }

  deleteFleetTraffic(ids: string[]): Observable<any> {
    return this.apiClient.delete(Fleet_TRAFFIC_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // DailyFuelRate
  getDailyFuelRate(payload: any): Observable<any> {
    return this.apiClient.post(DAILY_FUEL_RATE_ENDPOINTS.GET_ALL, payload);
  }

  deleteDailyFuelRate(ids: string[]): Observable<any> {
    return this.apiClient.delete(DAILY_FUEL_RATE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // driver counselling
  getDriverCounselling(payload: any): Observable<any> {
    return this.apiClient.post(DRIVER_COUNSELLING_ENDPOINTS.GET_ALL, payload);
  }

  deleteDriverCounselling(ids: string[]): Observable<any> {
    return this.apiClient.delete(DRIVER_COUNSELLING_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // vehicle event
  getVehicleEvent(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_EVENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteVehicleEvent(ids: string[]): Observable<any> {
    return this.apiClient.delete(VEHICLE_EVENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // event 
  getEvent(payload: any): Observable<any> {
    return this.apiClient.post(EVENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteEvent(ids: string[]): Observable<any> {
    return this.apiClient.delete(EVENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getSubEvent(payload: any): Observable<any> {
    return this.apiClient.post(SUB_EVENT_ENDPOINTS.GET_ALL, payload);
  }

  deleteSubEvent(ids: string[]): Observable<any> {
    return this.apiClient.delete(SUB_EVENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // vehicle mapping
  getVehicleMapping(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_MAPPING_ENDPOINTS.GET_ALL, payload);
  }

  deleteVehicleMapping(ids: string[]): Observable<any> {
    return this.apiClient.delete(VEHICLE_MAPPING_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // trip 
  getTrip(payload: any): Observable<any> {
    return this.apiClient.post(TRIP_ENDPOINTS.GET_ALL, payload);
  }

  deleteTrip(ids: string[]): Observable<any> {
    return this.apiClient.delete(TRIP_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // vehicle status logs
  getVehicleStatusLogs(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.post(`${VEHICLE_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  // tripsheet
  getTripsheet(payload: any): Observable<any> {
    return this.apiClient.post(TRIPSHEET_ENDPOINTS.GET_ALL, payload);
  }

  deleteTripsheet(ids: string[]): Observable<any> {
    return this.apiClient.delete(TRIPSHEET_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  operationalClose(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.put<any>(`${TRIPSHEET_ENDPOINTS.OPERATIONAL_CLOSE}/${id}`, payload);
  }

  financialClose(id: string, payload: any = {}): Observable<any> {
    return this.apiClient.put<any>(`${TRIPSHEET_ENDPOINTS.FINANCIAL_CLOSE}/${id}`, payload);
  }
  // Happay Master
  searchHappayMaster(payload: any): Observable<any> {
    return this.apiClient.post(HAPPAY_MASTER_ENDPOINTS.SEARCH, payload);
  }

  getHappayMasterById(id: string): Observable<any> {
    return this.apiClient.post(`${HAPPAY_MASTER_ENDPOINTS.DETAILS}/${id}`, {});
  }

  deleteHappayMaster(id: string): Observable<any> {
    return this.apiClient.delete(`${HAPPAY_MASTER_ENDPOINTS.DELETE}/${id}`);
  }

  getLatestVehicleWithoutChallan(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_WITHOUT_CHALLAN.LATEST_VEHICLE, payload);
  }

  getVehicleWithoutChallan(payload: any): Observable<any> {
    return this.apiClient.post(VEHICLE_WITHOUT_CHALLAN.GET_VEHICLE, payload);
  }

  // Tyre Model Configure
  getTyreModelConfigure(payload: any): Observable<any> {
    return this.apiClient.post(TYRE_MODEL_CONFIGURE_ENDPOINTS.GET_ALL, payload);
  }

  addTyreModelConfigure(payload: unknown): Observable<unknown> {
    return this.apiClient.post(TYRE_MODEL_CONFIGURE_ENDPOINTS.ADD, payload);
  }

  updateTyreModelConfigure(id: string, payload: unknown): Observable<unknown> {
    return this.apiClient.put(`${TYRE_MODEL_CONFIGURE_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  deleteTyreModelConfigure(id: string): Observable<any> {
    return this.apiClient.delete(`${TYRE_MODEL_CONFIGURE_ENDPOINTS.DELETE}/${id}`);
  }

  detailTyreModelConfigure(id: string, payload?: any): Observable<any> {
    return this.apiClient.post(`${TYRE_MODEL_CONFIGURE_ENDPOINTS.GET_DETAIL}/${id}`, payload || {});
  }

}
