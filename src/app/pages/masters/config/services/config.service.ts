import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import {
  AUTO_MAIL_CONFIG_ENDPOINTS,
  CHANGE_LOG_CONFIG_ENDPOINTS,
  CHARGE_HIERARCHY_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  DOCTYPE_STATUS_ENDPOINTS,
  DYNAMIC_FORM_CONFIG_ENDPOINTS,
  FINANCIAL_YEAR_ENDPOINTS,
  FORMULA_MASTER_ENDPOINTS,
  LANGUAGE_ENDPOINTS,
  PROCESS_LEVEL_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ROLE_BASED_DATA_SECURITY_ENDPOINTS,
  SLA_MASTER_ENDPOINTS,
  STATE_ENDPOINTS,
  STATUS_MANAGEMENT_ENDPOINTS,
  SYSTEM_LEVEL_ENDPOINTS,
  TABLE_SETTING_ENDPOINTS,
  TRANSACTION_ENDPOINTS,
  WORK_ENGINE_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

export interface ApiResponse<T = any> {
  status: string;
  statusCode?: number;
  message?: string;
  data?: T;
}

export interface ConfigDropdownOption {
  label: string;
  value: any;
  codeValue?: string;
}



@Injectable({
  providedIn: 'root',
})
export class ConfigService {
  private readonly apiClient = inject(ApiClientService);

  private readonly quickCodeCache = new Map<string, Observable<ConfigDropdownOption[]>>();
  private countriesCache$?: Observable<ConfigDropdownOption[]>;
  private readonly statesCache = new Map<string, Observable<ConfigDropdownOption[]>>();

  // ── Tab 1: System Parameters (System Level) ─────────────────────────────────
  getSystemLevel(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(SYSTEM_LEVEL_ENDPOINTS.GET_ALL, payload);
  }

  addSystemLevel(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(SYSTEM_LEVEL_ENDPOINTS.ADD, data);
  }

  updateSystemLevel(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${SYSTEM_LEVEL_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteSystemLevel(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(SYSTEM_LEVEL_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 2: Form Visibility Rules (Form Config) ──────────────────────────────
  getConfigFormList(payload: any = {}): Observable<ApiResponse<any>> {
    return this.apiClient.post(DYNAMIC_FORM_CONFIG_ENDPOINTS.GET_ALL, payload);
  }

  addConfigFormList(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(DYNAMIC_FORM_CONFIG_ENDPOINTS.ADD, payload);
  }

  updateConfigFormList(id: string, payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${DYNAMIC_FORM_CONFIG_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  deleteConfigFormList(id: string): Observable<ApiResponse<any>> {
    return this.apiClient.delete(`${DYNAMIC_FORM_CONFIG_ENDPOINTS.DELETE}/${id}`, 'api', { body: {} });
  }

  // ── Tab 3: Language ─────────────────────────────────────────────────────────
  getLanguage(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(LANGUAGE_ENDPOINTS.GET_ALL, payload);
  }

  addLanguage(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(LANGUAGE_ENDPOINTS.ADD, data);
  }

  updateLanguage(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${LANGUAGE_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteLanguage(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(LANGUAGE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 4: Module Parameters (Process Level) ────────────────────────────────
  getProcessLevel(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(PROCESS_LEVEL_ENDPOINTS.GET_ALL, payload);
  }

  addProcessLevel(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(PROCESS_LEVEL_ENDPOINTS.ADD, data);
  }

  updateProcessLevel(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${PROCESS_LEVEL_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteProcessLevel(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(PROCESS_LEVEL_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  getProcessDetail(id: string): Observable<ApiResponse<any>> {
    return this.apiClient.get(`${PROCESS_LEVEL_ENDPOINTS.GET_DETAIL}/${id}`);
  }

  getQuickCodeOptions(codeType: string): Observable<ConfigDropdownOption[]> {
    if (this.quickCodeCache.has(codeType)) {
      return this.quickCodeCache.get(codeType)!;
    }

    const payload = {
      page: 1,
      limit: 1000,
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType },
    };

    const request$ = this.apiClient
      .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const rawItems = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.rows)
              ? body.rows
              : Array.isArray(body)
                ? body
                : [];

          return rawItems.map((item: any) => ({
            label: item.codeValue || item.name || item.code || String(item.id || ''),
            value: item.id != null ? item.id : (item.codeValue || item.code || String(item)),
            codeValue: item.codeValue || item.name || item.code,
          }));
        }),
        catchError(() => of([])),
        shareReplay(1),
      );

    this.quickCodeCache.set(codeType, request$);
    return request$;
  }

  getCountries(): Observable<ConfigDropdownOption[]> {
    if (this.countriesCache$) {
      return this.countriesCache$;
    }

    this.countriesCache$ = this.apiClient
      .post<any>(COUNTRY_ENDPOINTS.GET_ALL, { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' })
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.rows)
              ? body.rows
              : Array.isArray(body)
                ? body
                : [];
          return items.map((c: any) => ({
            label: c.nameCode || c.name || String(c.id),
            value: c.nameCode || c.id,
          }));
        }),
        catchError(() => of([])),
        shareReplay(1),
      );

    return this.countriesCache$;
  }

  getStates(countryId?: string | number): Observable<ConfigDropdownOption[]> {
    const key = countryId ? String(countryId) : 'all';
    if (this.statesCache.has(key)) {
      return this.statesCache.get(key)!;
    }

    const payload: any = { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' };
    if (countryId) {
      payload.countryId = countryId;
    }

    const request$ = this.apiClient
      .post<any>(STATE_ENDPOINTS.GET_ALL, payload)
      .pipe(
        map((res) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body?.rows)
              ? body.rows
              : Array.isArray(body)
                ? body
                : [];
          const list: ConfigDropdownOption[] = [{ label: 'All', value: 'All' }];
          items.forEach((s: any) => {
            list.push({
              label: s.nameCode || s.name || String(s.id),
              value: s.nameCode || s.id,
            });
          });
          return list;
        }),
        catchError(() => of([{ label: 'All', value: 'All' }])),
        shareReplay(1),
      );

    this.statesCache.set(key, request$);
    return request$;
  }

  // ── Tab 5: Financial Year ───────────────────────────────────────────────────
  getFinancialYear(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(FINANCIAL_YEAR_ENDPOINTS.GET_ALL, payload);
  }

  addFinancialYear(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(FINANCIAL_YEAR_ENDPOINTS.ADD, data);
  }

  updateFinancialYear(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${FINANCIAL_YEAR_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteFinancialYear(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(FINANCIAL_YEAR_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 6: Charge Hierarchy ─────────────────────────────────────────────────
  getHierarchy(): Observable<ApiResponse<any>> {
    return this.apiClient.get(CHARGE_HIERARCHY_ENDPOINTS.GET_ALL);
  }

  addHierarchy(data: { hierarchy: Array<{ sequence: number; geoTypeId: any }> }): Observable<ApiResponse<any>> {
    return this.apiClient.post(CHARGE_HIERARCHY_ENDPOINTS.ADD, data);
  }

  // ── Tab 7: Status Management ────────────────────────────────────────────────
  getStatus(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(STATUS_MANAGEMENT_ENDPOINTS.GET_ALL, payload);
  }

  addStatus(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(STATUS_MANAGEMENT_ENDPOINTS.ADD, data);
  }

  updateStatus(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${STATUS_MANAGEMENT_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteStatus(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(STATUS_MANAGEMENT_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  addDocStatus(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(DOCTYPE_STATUS_ENDPOINTS.ADD, data);
  }

  getDocStatus(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(DOCTYPE_STATUS_ENDPOINTS.GET_ALL, payload);
  }

  // ── Tab 8: Role Based Data Security ─────────────────────────────────────────
  getRoleBasedDataSecurity(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(ROLE_BASED_DATA_SECURITY_ENDPOINTS.GET_ALL, payload);
  }

  addRoleBasedDataSecurity(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(ROLE_BASED_DATA_SECURITY_ENDPOINTS.ADD, data);
  }

  updateRoleBasedDataSecurity(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${ROLE_BASED_DATA_SECURITY_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteRoleBasedDataSecurity(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(ROLE_BASED_DATA_SECURITY_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 9: Transaction ──────────────────────────────────────────────────────
  getTransaction(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(TRANSACTION_ENDPOINTS.GET_ALL, payload);
  }

  addTransaction(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(TRANSACTION_ENDPOINTS.ADD, data);
  }

  updateTransaction(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${TRANSACTION_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteTransaction(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(TRANSACTION_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 10: Work Engine ─────────────────────────────────────────────────────
  getWorkEngine(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(WORK_ENGINE_ENDPOINTS.GET_ALL, payload);
  }

  addWorkEngine(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(WORK_ENGINE_ENDPOINTS.ADD, data);
  }

  updateWorkEngine(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${WORK_ENGINE_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteWorkEngine(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(WORK_ENGINE_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 11: Change Log Configuration ────────────────────────────────────────
  getEffectiveTableSettings(payload: { tableName: string }): Observable<ApiResponse<any>> {
    return this.apiClient.post(TABLE_SETTING_ENDPOINTS.GET_EFFECTIVE_SETTING, payload);
  }

  getConfig(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(CHANGE_LOG_CONFIG_ENDPOINTS.GET_ALL, payload);
  }

  addConfig(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(CHANGE_LOG_CONFIG_ENDPOINTS.ADD, data);
  }

  // ── Tab 12: Access Management Table & Form ──────────────────────────────────
  searchTableSettings(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(TABLE_SETTING_ENDPOINTS.SEARCH, payload);
  }

  getEffectiveSettingByTableName(payload: {
    tableName: string;
    clientId?: number | null;
    targetRoleId?: string | number | null;
  }): Observable<ApiResponse<any>> {
    return this.apiClient.post(TABLE_SETTING_ENDPOINTS.GET_EFFECTIVE_SETTING, payload);
  }

  saveTableSetting(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(TABLE_SETTING_ENDPOINTS.SAVE, payload);
  }

  // ── Tab 13: Formula Master ──────────────────────────────────────────────────
  getFormulaMaster(payload: any): Observable<any> {
    return this.apiClient.post(FORMULA_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  addFormulaMaster(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(FORMULA_MASTER_ENDPOINTS.ADD, data);
  }

  updateFormulaMaster(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${FORMULA_MASTER_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteFormulaMaster(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(FORMULA_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 14: Auto Mail Config ────────────────────────────────────────────────
  getAutoMailConfig(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(AUTO_MAIL_CONFIG_ENDPOINTS.GET_ALL, payload);
  }

  addAutoMailConfig(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(AUTO_MAIL_CONFIG_ENDPOINTS.ADD, data);
  }

  updateAutoMailConfig(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${AUTO_MAIL_CONFIG_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteAutoMailConfig(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(AUTO_MAIL_CONFIG_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }

  // ── Tab 15: SLA Master ──────────────────────────────────────────────────────
  getSlaMaster(payload: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(SLA_MASTER_ENDPOINTS.GET_ALL, payload);
  }

  addSlaMaster(data: any): Observable<ApiResponse<any>> {
    return this.apiClient.post(SLA_MASTER_ENDPOINTS.ADD, data);
  }

  updateSlaMaster(id: string, data: any): Observable<ApiResponse<any>> {
    return this.apiClient.put(`${SLA_MASTER_ENDPOINTS.UPDATE}/${id}`, data);
  }

  deleteSlaMaster(ids: string[]): Observable<ApiResponse<any>> {
    return this.apiClient.delete(SLA_MASTER_ENDPOINTS.DELETE, 'api', { body: { ids } });
  }
}
