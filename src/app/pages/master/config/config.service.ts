import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { Observable } from 'rxjs';
import { ACTIVITY_MASTER_ENDPOINTS, ROLE_BASED_DATA_SECURITY_ENDPOINTS, FACE_LOG_ENDPOINTS, CHANGE_AUDIT_LOG, CHARGE_HIERARCHY_ENDPOINTS, CONSIGNOR_CONSIGNEE_ENDPOINTS, EMPLOYEE_ENDPOINTS, FINANCIAL_YEAR, JOB_ENDPOINTS, LANGUAGE_ENDPOINTS, MATERIAL_ENDPOINTS, NOTIFICATION_ENDPOINTS, PROCESS_LEVEL_ENDPOINTS, SCHEDULE_ENDPOINTS, SERVICE_ENDPOINTS, SERVICE_JOB_MAPPING_ENDPOINTS, STATIONARY_ENDPOINTS, SYSTEM_LEVEL_ENDPOINTS, ODA_ENDPOINTS, TRANSPORT_ROUTE_ENDPOINTS, TRANSACTION_ENDPOINTS, JOB_MASTER_ENDPOINTS, AUTO_MAIL_CONFIG_ENDPOINTS, MASTER_ADMIN_SKILL, MASTER_MECHANIC, GET_TABLE_SETTINGS, CHANGE_LOG_CONFIG_ENDPOINTS } from '@/apiEndPoint';

export interface ColumnSettingDto {
  field: string;
  headerName: string;
  hide: boolean;
  filter: boolean;
  sortable: boolean;
  directValue: any;
  order?: number | null;
  width?: number | null;
  textAlign?: string | null;
  masked?: boolean | null;
}


export interface TableSettingDto {
  tableName: string;
  userId?: string | null;
  roleId?: string | null;
  settings: ColumnSettingDto[];
}

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  constructor(private http: HttpClient) { }

  getLanguage(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${LANGUAGE_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteLanguage(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>('delete', `${environment.baseUrls.api}${LANGUAGE_ENDPOINTS['DELETE']}`, {
      body: { ids }
    });
  }

  updateLanguage(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${LANGUAGE_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addLanguage(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${LANGUAGE_ENDPOINTS['ADD']}`, data
    );
  }

  // table setting
  saveTableSetting(payload: {
    tableName: string;
    settings: any[];
    clientId?: number | null;
    targetUserId?: string;
    targetRoleId?: string | number;
  }): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}tableSetting/save-tableSetting`, payload);
  }

  searchTableSettings(payload: any) {
    return this.http.post<any>(`${environment.baseUrls.api}tableSetting/search-tableSetting`, payload);
  }

  getEffectiveSettingByTableName(payload: {
    tableName: string;
    clientId?: number | null;
    targetUserId?: string;
    targetRoleId?: string | number;
  }): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}tableSetting/get-effective-setting`,
      payload
    );
  }

  // financial year api
  getFinancialYear(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${FINANCIAL_YEAR['GET_ALL']}`, payload);
  }

  deleteFinancialYear(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${FINANCIAL_YEAR['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateFinancialYear(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${FINANCIAL_YEAR['UPDATE']}/${id}`, data
    );
  }

  addFinancialYear(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${FINANCIAL_YEAR['ADD']}`, data
    );
  }

  getOda(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${ODA_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteOda(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${ODA_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  // system level api
  getSystemLevel(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${SYSTEM_LEVEL_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteSystemLevel(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${SYSTEM_LEVEL_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateSystemLevel(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SYSTEM_LEVEL_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addSystemLevel(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SYSTEM_LEVEL_ENDPOINTS['ADD']}`, data
    );
  }

  // Role based data security
  getRoleBasedDataSecurity(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${ROLE_BASED_DATA_SECURITY_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteRoleBasedDataSecurity(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${ROLE_BASED_DATA_SECURITY_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  // process level api
  getProcessLevel(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${PROCESS_LEVEL_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteProcessLevel(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${PROCESS_LEVEL_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateProcessLevel(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PROCESS_LEVEL_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addProcessLevel(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PROCESS_LEVEL_ENDPOINTS['ADD']}`, data
    );
  }

  getProcessDetail(id: string): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${PROCESS_LEVEL_ENDPOINTS['GET_DETAIL']}/${id}`, {});
  }

  // job api
  getJob(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${JOB_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteJob(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${JOB_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateJob(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${JOB_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addJob(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${JOB_ENDPOINTS['ADD']}`, data
    );
  }

  //  Change Audit Log
  getChangeAuditLog(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${CHANGE_AUDIT_LOG['GET_ALL']}`, payload);
  }

  //  Notification
  getNotification(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${NOTIFICATION_ENDPOINTS['GET_ALL']}`, payload);
  }
  retryNotifications(payload: { ids: string[] }): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${NOTIFICATION_ENDPOINTS['RETRY']}`, payload);
  }
  deleteNotifications(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${NOTIFICATION_ENDPOINTS.DELETE}`,
      {
        body: { ids }
      }
    );
  }

  //  material 
  getMaterials(payload: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${MATERIAL_ENDPOINTS['GET_ALL']}`, payload
    );
  }

  addMaterial(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${MATERIAL_ENDPOINTS['ADD']}`, data
    );
  }

  updateMaterial(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${MATERIAL_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  deleteMaterials(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${MATERIAL_ENDPOINTS['DELETE']}`,
      { body: { ids } }
    );
  }

  getTransportRoutes(payload: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${TRANSPORT_ROUTE_ENDPOINTS['GET_ALL']}`, payload
    );
  }

  addTransportRoute(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${TRANSPORT_ROUTE_ENDPOINTS['ADD']}`, data
    );
  }

  updateTransportRoute(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${TRANSPORT_ROUTE_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  deleteTransportRoutes(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${TRANSPORT_ROUTE_ENDPOINTS['DELETE']}`,
      { body: { ids } }
    );
  }

  getTransportRouteDetail(id: string): Observable<{ status: string; data: any }> {
    return this.http.get<{ status: string; data: any }>(
      `${environment.baseUrls.api}${TRANSPORT_ROUTE_ENDPOINTS['GET_DETAIL']}/${id}`
    );
  }
  // STATIONARY

  getStationaries(payload: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['GET_ALL']}`, payload
    );
  }

  getUnusedStationaries(payload: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['SEARCH_UNUSED']}`, payload
    );
  }

  getStationaryDetail(id: string, payload?: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['GET_DETAIL']}/${id}`, payload || {}
    );
  }

  blockUnusedStationary(id: string, reason: string): Observable<{ status: string; data: any; message?: string }> {
    return this.http.put<{ status: string; data: any; message?: string }>(
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['BLOCK_UNUSED']}/${id}`,
      { reason }
    );
  }

  extendStationaryValidity(id: string, endDate: string): Observable<{ status: string; data: any; message?: string }> {
    return this.http.put<{ status: string; data: any; message?: string }>(
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['EXTEND_VALIDITY']}/${id}`,
      { endDate }
    );
  }

  addStationary(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['ADD']}`, data
    );
  }

  updateStationary(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  deleteStationaries(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${STATIONARY_ENDPOINTS['DELETE']}`,
      { body: { ids } }
    );
  }

  // service 
  // Inside config.service.ts

  getService(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${SERVICE_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteService(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${SERVICE_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateService(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SERVICE_ENDPOINTS['UPDATE']}/${id}`,
      data
    );
  }

  addService(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SERVICE_ENDPOINTS['ADD']}`,
      data
    );
  }

  getEmployee(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${EMPLOYEE_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteEmployee(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${EMPLOYEE_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateEmployee(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${EMPLOYEE_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addEmployee(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${EMPLOYEE_ENDPOINTS['ADD']}`, data
    );
  }

  detailEmployee(id: string, payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${EMPLOYEE_ENDPOINTS['GET_DETAIL']}/${id}`, payload);
  }

  activeInactiveEmployee(id: string, payload: any): Observable<any> {
    return this.http.put<any>(
      `${environment.baseUrls.api}${EMPLOYEE_ENDPOINTS['ACTIVE_INACTIVE_EMPLOYEE']}/${id}`,
      payload
    );
  }

  // Schedule API
  getSchedule(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${SCHEDULE_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteSchedule(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>('delete', `${environment.baseUrls.api}${SCHEDULE_ENDPOINTS['DELETE']}`, {
      body: { ids }
    });
  }

  updateSchedule(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SCHEDULE_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addSchedule(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SCHEDULE_ENDPOINTS['ADD']}`, data
    );
  }

  getScheduleDetail(id: string, payload: any = {}): Observable<any> {
    return this.http.post<any>(
      `${environment.baseUrls.api}${SCHEDULE_ENDPOINTS['GET_DETAIL']}/${id}`,
      payload
    );
  }

  // add hierarchy
  addHierarchy(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CHARGE_HIERARCHY_ENDPOINTS['ADD']}`, data
    );
  }

  getHierarchy(): Observable<any> {
    return this.http.get(`${environment.baseUrls.api}${CHARGE_HIERARCHY_ENDPOINTS['GET_ALL']}`);
  }

  // transaction api
  getTransaction(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${TRANSACTION_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteTransaction(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>('delete', `${environment.baseUrls.api}${TRANSACTION_ENDPOINTS['DELETE']}`, {
      body: { ids }
    });
  }

  updateTransaction(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${TRANSACTION_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addTransaction(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${TRANSACTION_ENDPOINTS['ADD']}`, data
    );
  }

  // face loh 
  getFaceLog(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${FACE_LOG_ENDPOINTS['GET_ALL']}`, payload);
  }

  getFaceLogDetail(id: string): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${FACE_LOG_ENDPOINTS['GET_DETAIL']}/${id}`, {});
  }

  // JOB MASTER API
  getJobMaster(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${JOB_MASTER_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteJobMaster(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${JOB_MASTER_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateJobMaster(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${JOB_MASTER_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addJobMaster(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${JOB_MASTER_ENDPOINTS['ADD']}`, data
    );
  }

  getJobMasterDetail(id: string): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${JOB_MASTER_ENDPOINTS['GET_DETAIL']}/${id}`, {});
  }

  // Auto Mail Config API
  getAutoMailConfig(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${AUTO_MAIL_CONFIG_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteAutoMailConfig(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>('delete', `${environment.baseUrls.api}${AUTO_MAIL_CONFIG_ENDPOINTS['DELETE']}`, {
      body: { ids }
    });
  }

  updateAutoMailConfig(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${AUTO_MAIL_CONFIG_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addAutoMailConfig(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${AUTO_MAIL_CONFIG_ENDPOINTS['ADD']}`, data
    );
  }

  autoMailStatus(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.patch<{ status: string; data: any }>(
      `${environment.baseUrls.api}${AUTO_MAIL_CONFIG_ENDPOINTS['STATUS']}/${id}`,
      data
    );
  }
  // skill master
  getAllSkills(payload: any = {}) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_ADMIN_SKILL.GET_ALL}`, payload);
  }
  getSkillDetails(id: string) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_ADMIN_SKILL.GET_DETAIL}/${id}`, {});
  }
  addSkill(data: any) {
    return this.http.post<any>(`${environment.baseUrls.api}${MASTER_ADMIN_SKILL.ADD}`, data);
  }
  updateSkill(id: string, data: any) {
    return this.http.put<any>(`${environment.baseUrls.api}${MASTER_ADMIN_SKILL.UPDATE}/${id}`, data);
  }
  deleteSkill(id: string) {
    return this.http.delete<any>(`${environment.baseUrls.api}${MASTER_ADMIN_SKILL.DELETE}/${id}`);
  }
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

  // change log config
  getEffectiveTableSettings(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${GET_TABLE_SETTINGS['GET_DETAIL']}`, payload);
  }

  getConfig(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${CHANGE_LOG_CONFIG_ENDPOINTS['GET_ALL']}`, payload);
  }

  addConfig(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CHANGE_LOG_CONFIG_ENDPOINTS['ADD']}`, data
    );
  }
}
