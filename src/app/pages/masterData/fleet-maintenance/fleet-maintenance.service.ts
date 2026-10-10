import {
  MASTER_MAINTENANCE, MASTER_PREVENTIVE, MASTER_MECHANIC, ITEM_WORK_GROUP,
  ITEM_WORK_SUB_GROUP,
  TYRE_MASTER_ENDPOINTS
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';


@Injectable({
  providedIn: 'root'
})
export class FleetMaintenanceService {
  constructor(private http: HttpClient,
    private apiClient: ApiClientService
  ) { }

  // mechanic master
  getAllMechanic(payload: any = {}) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_MECHANIC.GET_ALL}`, payload);
  }
  getMechanicDetails(id: string) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_MECHANIC.GET_DETAIL}/${id}`, {});
  }
  addMechanic(data: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_MECHANIC.ADD}`, data);
  }
  updateMechanic(id: string, data: any) {
    return this.http.put<any>(`${environment.baseUrls.api}${MASTER_MECHANIC.UPDATE}/${id}`, data);
  }
  deleteMechanic(id: string) {
    return this.http.delete<any>(`${environment.baseUrls.api}${MASTER_MECHANIC.DELETE}/${id}`);
  }
  // maintenance work item
  getAllMaintenanceWorkItem(payload: any = {}) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_MAINTENANCE.GET_ALL}`, payload);
  }
  getMaintenanceWorkItemDetails(id: string) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_MAINTENANCE.GET_DETAIL}/${id}`, {});
  }
  addMaintenanceWorkItem(data: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_MAINTENANCE.ADD}`, data);
  }
  updateMaintenanceWorkItem(id: string, data: any) {
    return this.http.put<any>(`${environment.baseUrls.api}${MASTER_MAINTENANCE.UPDATE}/${id}`, data);
  }
  deleteMaintenanceWorkItem(id: string) {
    return this.http.delete<any>(`${environment.baseUrls.api}${MASTER_MAINTENANCE.DELETE}/${id}`);
  }
  // preventive task
  getAllPreventiveTask(payload: any = {}) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.GET_ALL}`, payload);
  }
  getPreventiveTaskDetails(id: string) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.GET_DETAIL}/${id}`, {});
  }
  addPreventiveTask(data: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.ADD}`, data);
  }
  updatePreventiveTask(id: string, data: any) {
    return this.http.put<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.UPDATE}/${id}`, data);
  }
  deletePreventiveTask(id: string) {
    return this.http.delete<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.DELETE}/${id}`);
  }
  // preventive schedule
  getAllPreventiveSchedule(payload: any = {}) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.GET_ALL}`, payload);
  }
  getPreventiveScheduleDetails(id: string) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.GET_DETAIL}/${id}`, {});
  }
  addPreventiveSchedule(data: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.ADD}`, data);
  }
  updatePreventiveSchedule(id: string, data: any) {
    return this.http.put<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.UPDATE}/${id}`, data);
  }
  deletePreventiveSchedule(id: string) {
    return this.http.delete<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.DELETE}/${id}`);
  }
  copyPreventiveSchedule(id: string, data: { makeId: string; modelId: string }): Observable<any> {
    return this.http.put<any>(`${environment.baseUrls.api}${MASTER_PREVENTIVE.COPY}/${id}`, data);
  }
  // item work group 
  getAllItemWorkGroup(payload: any = {}) {
    return this.http.post<any>(`${environment.baseUrls.api}${ITEM_WORK_GROUP.GET_ALL}`, payload);
  }
  getItemWorkGroupDetails(id: string, payload: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${ITEM_WORK_GROUP.GET_DETAIL}/${id}`, payload);
  }
  addItemWorkGroup(data: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${ITEM_WORK_GROUP.ADD}`, data);
  }
  updateItemWorkGroup(id: string, data: any) {
    return this.http.put<any>(`${environment.baseUrls.api}${ITEM_WORK_GROUP.UPDATE}/${id}`, data);
  }
  deleteItemWorkGroup(id: string) {
    return this.http.delete<any>(`${environment.baseUrls.api}${ITEM_WORK_GROUP.DELETE}/${id}`);
  }
  // work item sub group 
  getAllItemWorkSubGroup(payload: any = {}) {
    return this.http.post<any>(`${environment.baseUrls.api}${ITEM_WORK_SUB_GROUP.GET_ALL}`, payload);
  }
  getItemWorkSubGroupDetails(id: string) {
    return this.http.post<any>(`${environment.baseUrls.api}${ITEM_WORK_SUB_GROUP.GET_DETAIL}/${id}`, {});
  }
  addItemWorkSubGroup(data: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${ITEM_WORK_SUB_GROUP.ADD}`, data);
  }
  updateItemWorkSubGroup(id: string, data: any) {
    return this.http.put<any>(`${environment.baseUrls.api}${ITEM_WORK_SUB_GROUP.UPDATE}/${id}`, data);
  }
  deleteItemWorkSubGroup(id: string) {
    return this.http.delete<any>(`${environment.baseUrls.api}${ITEM_WORK_SUB_GROUP.DELETE}/${id}`);
  }

  // get tyre master
  getTyreMaster(payload: any): Observable<any> {
    return this.apiClient.post(TYRE_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  // update tyre stock status
  updateTyreStockStatus(id: string, payload: any): Observable<any> {
    return this.apiClient.put(`${TYRE_MASTER_ENDPOINTS.STATUS}/${id}`, payload);
  }

}
