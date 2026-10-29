import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';
import {
  ZONE_ENDPOINTS,
  SUB_ZONE_ENDPOINTS,
  CITY_ENDPOINTS,
  STATE_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  REGION_ENDPOINTS,
  DISTRICT_ENDPOINTS,
  SUBURB_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  ROLE_ENDPOINTS,
  ROLE_COMPONENT_ENDPOINTS,
  COMPONENT_ENDPOINTS,
  DEFAULT_COMPONENT_ENDPOINTS,
  SYSTEM_LEVEL_ENDPOINTS,
  PROCESS_LEVEL_ENDPOINTS,
  LANGUAGE_ENDPOINTS,
  FINANCIAL_YEAR,
  JOB_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  MAIN_PARAMETER_ENDPOINTS,
  ROLE_BASED_DATA_SECURITY_ENDPOINTS,
  CLIENT_ENDPOINTS,
  COMPANY_ENDPOINTS,
  USER_ENDPOINTS,
  TRANSPORT_ROUTE_ENDPOINTS,
  SERVICE_NETWORK_ENDPOINTS,
  LOCATION_ENDPOINTS,
  SHIP_POINT_ENDPOINTS,
  CUSTOMER_ENDPOINTS,
  VENDOR_ENDPOINTS,
  BILLING_PARTY_ENDPOINTS,
  CUSTOMER_CONTRACT_ENDPOINTS,
  PAYMENT_TERMS_ENDPOINTS,
  GHU_ENDPOINTS,
  CUS_GHU_MAP_ENDPOINTS,
  ITEM_ENDPOINTS,
  ARTICLE_ENDPOINTS,
  OEM_ENDPOINTS,
  SERVICE_JOB_MAPPING_ENDPOINTS,
  CONSIGNOR_CONSIGNEE_ENDPOINTS,
  MATERIAL_ENDPOINTS,
  STATIONARY_ENDPOINTS,
  SERVICE_ENDPOINTS,
  PREFIX_ENDPOINTS,
  VEHICLE_TYPE_ENDPOINTS,
  VEHICLE_ENDPOINTS,
  DRIVER_MASTER_ENDPOINTS,
  INSTRUCTION_ENDPOINTS,
  ITEM_GROUP_ENDPOINTS,
  ITEM_SUB_GROUP_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  PR_ENDPOINTS,
  INTERNAL_STOCK_TRANSFER_ENDPOINTS,
  RFQ_ENDPOINTS,
  ACCOUNT_HEAD_ENDPOINTS,
  ACCOUNT_GROUP_ENDPOINTS,
  ACCOUNT_SUB_GROUP_ENDPOINTS,
  ACCOUNT_MASTER_ENDPOINTS,
  ISTN_DISPATCH_ENDPOINTS,
  ISTN_RECEIVE_ENDPOINTS,
  STORE_ENDPOINTS,
  WORK_ENGINE_ENDPOINTS,
  BAY_TRANSFER_ENDPOINTS,
  ON_HAND_INVENTORY_ENDPOINTS,
  PO_ENDPOINTS,
  GSRN_ENDPOINTS,
  TRIP_ENDPOINTS,
  CODETYPE_ENDPOINTS,
  Fleet_TRAFFIC_ENDPOINTS,
  ACCESS_MANAGEMENT_ENDPOINTS,
  ACCESS_MANAGEMENT_TABLE_ENDPOINTS,
  HSN_CODE_ENDPOINTS,
  EMPLOYEE_ENDPOINTS,
  DAILY_FUEL_RATE_ENDPOINTS,
  TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS,
  TRIP_EXPENSES_ENDPOINTS,
  SCHEDULE_ENDPOINTS,
  ACTIVITY_MASTER_ENDPOINTS,
  APPLICATION_ENDPOINTS,
  SUB_PROCESS_ENDPOINTS,
  STATUS_MANAGEMENT_ENDPOINTS,
  API_MODULE_ENDPOINTS,
  PROBLEM_TYPE_ENDPOINTS,
  VEHICLE_EVENT_ENDPOINTS,
  TRANSACTION_ENDPOINTS,
  VEHICLE_MAPPING_ENDPOINTS,
  ODA_ENDPOINTS,
  DRIVER_COUNSELLING_ENDPOINTS,
  AUTO_MAIL_CONFIG_ENDPOINTS,
  MASTER_ADMIN_SKILL,
  MASTER_MECHANIC,
  MASTER_MAINTENANCE,
  MASTER_PREVENTIVE,
  ORM_ENDPOINTS,
  ORM_FLEET_MAINTENANCE,
  ITEM_WORK_GROUP,
  LEDGER_CONFIG_ENDPOINTS,
  HAPPAY_MASTER_ENDPOINTS,
  CUSTOMER_GROUP_ENDPOINTS,
  PRODUCT_MODEL_ENDPOINTS,
  SLA_MASTER_ENDPOINTS,
  TYRE_MASTER_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
  AI_DOCUMENT_TYPE,
  AI_SUB_DOCUMENT_TYPE,
  VEHICLE_DAILY_KILOMETER_ENDPOINTS,
  CARRIER_ENDPOINTS,
  PRODUCT_ENDPOINTS
} from '../../apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class MasterApiService {
  constructor(private http: HttpClient) { }

  // Generic method to get endpoints for any master
  private getEndpoints(master: string): any {
    const endpointMap: { [key: string]: any } = {
      'city': CITY_ENDPOINTS,
      'state': STATE_ENDPOINTS,
      'country': COUNTRY_ENDPOINTS,
      'district': DISTRICT_ENDPOINTS,
      'postalCode': POSTALCODE_ENDPOINTS,
      'role': ROLE_ENDPOINTS,
      'roleComponent': ROLE_COMPONENT_ENDPOINTS,
      'component': COMPONENT_ENDPOINTS,
      'defaultComponent': DEFAULT_COMPONENT_ENDPOINTS,
      'systemLevel': SYSTEM_LEVEL_ENDPOINTS,
      'oda': ODA_ENDPOINTS,
      'processLevel': PROCESS_LEVEL_ENDPOINTS,
      'language': LANGUAGE_ENDPOINTS,
      'financialYear': FINANCIAL_YEAR,
      'activityMaster': ACTIVITY_MASTER_ENDPOINTS,
      'job': JOB_ENDPOINTS,
      'access-management': ACCESS_MANAGEMENT_ENDPOINTS,
      'accessManagement': ACCESS_MANAGEMENT_TABLE_ENDPOINTS,
      'stationary': STATIONARY_ENDPOINTS,
      'consignor-consignee': CONSIGNOR_CONSIGNEE_ENDPOINTS,
      'material': MATERIAL_ENDPOINTS,
      'service': SERVICE_ENDPOINTS,
      'quickCode': QUICK_CODE_ENDPOINTS,
      'product': PRODUCT_ENDPOINTS,
      'mainParameter': MAIN_PARAMETER_ENDPOINTS,
      'roleBasedDataSecurity': ROLE_BASED_DATA_SECURITY_ENDPOINTS,
      'client': CLIENT_ENDPOINTS,
      'company': COMPANY_ENDPOINTS,
      'user': USER_ENDPOINTS,
      'transport-route': TRANSPORT_ROUTE_ENDPOINTS,
      'service-network': SERVICE_NETWORK_ENDPOINTS,
      'branch': LOCATION_ENDPOINTS,
      'ship-point': SHIP_POINT_ENDPOINTS,
      'customer': CUSTOMER_ENDPOINTS,
      'vendor': VENDOR_ENDPOINTS,
      'billing-party': BILLING_PARTY_ENDPOINTS,
      'customerContract': CUSTOMER_CONTRACT_ENDPOINTS,
      'payment-terms': PAYMENT_TERMS_ENDPOINTS,
      'ghu': GHU_ENDPOINTS,
      'cusGhuMap': CUS_GHU_MAP_ENDPOINTS,
      'item': ITEM_ENDPOINTS,
      'article': ARTICLE_ENDPOINTS,
      'oem': OEM_ENDPOINTS,
      'service-job-map': SERVICE_JOB_MAPPING_ENDPOINTS,
      'prefix': PREFIX_ENDPOINTS,
      'vehicle-type': VEHICLE_TYPE_ENDPOINTS,
      'vehicle': VEHICLE_ENDPOINTS,
      'driver': DRIVER_MASTER_ENDPOINTS,
      'instruction': INSTRUCTION_ENDPOINTS,
      'itemGroup': ITEM_GROUP_ENDPOINTS,
      'itemSubGroup': ITEM_SUB_GROUP_ENDPOINTS,
      'department': DEPARTMENT_ENDPOINTS,
      'PR': PR_ENDPOINTS,
      'stock transfer': INTERNAL_STOCK_TRANSFER_ENDPOINTS,
      'rfq': RFQ_ENDPOINTS,
      'account-head': ACCOUNT_HEAD_ENDPOINTS,
      'account-group': ACCOUNT_GROUP_ENDPOINTS,
      'account-sub-group': ACCOUNT_SUB_GROUP_ENDPOINTS,
      'account': ACCOUNT_MASTER_ENDPOINTS,
      'istnReceive': ISTN_RECEIVE_ENDPOINTS,
      'store': STORE_ENDPOINTS,
      'workEngine': WORK_ENGINE_ENDPOINTS,
      'baytransfer': BAY_TRANSFER_ENDPOINTS,
      'onHand': ON_HAND_INVENTORY_ENDPOINTS,
      'po': PO_ENDPOINTS,
      'gsrn': GSRN_ENDPOINTS,
      'trip': TRIP_ENDPOINTS,
      'codeType': CODETYPE_ENDPOINTS,
      'fleetTraffic': Fleet_TRAFFIC_ENDPOINTS,
      'HSN Code': HSN_CODE_ENDPOINTS,
      'employee': EMPLOYEE_ENDPOINTS,
      'dailyFuelRate': DAILY_FUEL_RATE_ENDPOINTS,
      'tripAdvanceBudgetMatrix': TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS,
      'tripExpense': TRIP_EXPENSES_ENDPOINTS,
      'schedule': SCHEDULE_ENDPOINTS,
      'application': APPLICATION_ENDPOINTS,
      'sub-process': SUB_PROCESS_ENDPOINTS,
      'status': STATUS_MANAGEMENT_ENDPOINTS,
      'api': API_MODULE_ENDPOINTS,
      'problem-type': PROBLEM_TYPE_ENDPOINTS,
      'vehicle-event': VEHICLE_EVENT_ENDPOINTS,
      'transaction': TRANSACTION_ENDPOINTS,
      'mapping': VEHICLE_MAPPING_ENDPOINTS,
      'driverCounselling': DRIVER_COUNSELLING_ENDPOINTS,
      'autoMailConfig': AUTO_MAIL_CONFIG_ENDPOINTS,
      'orm': ORM_FLEET_MAINTENANCE,
      'item-work-group': ITEM_WORK_GROUP,
      'happay-master': HAPPAY_MASTER_ENDPOINTS,
      'skill': {
        ADD: MASTER_ADMIN_SKILL.ADD,
        UPDATE: MASTER_ADMIN_SKILL.UPDATE,
        DELETE: MASTER_ADMIN_SKILL.DELETE
      },
      'mechanic': MASTER_MECHANIC,
      'maintenance-work-item': MASTER_MAINTENANCE,
      'work-item-skill-mapping': MASTER_MAINTENANCE,
      'preventive-schedule': MASTER_PREVENTIVE,
      'product-model': PRODUCT_MODEL_ENDPOINTS,
      'ledgerConfig': LEDGER_CONFIG_ENDPOINTS,
      'customerGroup': CUSTOMER_GROUP_ENDPOINTS,
      'tyre-item': ITEM_ENDPOINTS,
      'slaMaster': SLA_MASTER_ENDPOINTS,
      'tyre': TYRE_MASTER_ENDPOINTS,
      'inventory-status': INVENTORY_STATUS_ENDPOINTS,
      'stock-status': STOCK_STATUS_ENDPOINTS,
      'ai-document-type': AI_DOCUMENT_TYPE,
      'vehicleDailyKilometer': VEHICLE_DAILY_KILOMETER_ENDPOINTS,
      'carrier': CARRIER_ENDPOINTS
    };

    return endpointMap[master] || null;
  }

  getMasterDetail(master: string, id: string, payload: any = {}): Observable<any> {
    const endpoints = this.getEndpoints(master);
    if (!endpoints || !endpoints.GET_DETAIL) {
      throw new Error(`No GET_DETAIL endpoint found for master: ${master}`);
    }
    return this.http.post(`${environment.baseUrls.api}${endpoints.GET_DETAIL}/${id}`, payload);
  }

  addMaster(master: string, data: any): Observable<any> {
    const endpoints = this.getEndpoints(master);
    if (!endpoints) {
      throw new Error(`No endpoints found for master: ${master}`);
    }
    return this.http.post(`${environment.baseUrls.api}${endpoints.ADD}`, data);
  }

  updateMaster(master: string, id: string, data: any): Observable<any> {
    const endpoints = this.getEndpoints(master);
    if (!endpoints) {
      throw new Error(`No endpoints found for master: ${master}`);
    }
    return this.http.put(`${environment.baseUrls.api}${endpoints.UPDATE}/${id}`, data);
  }

  deleteMaster(master: string, ids: string[]): Observable<any> {
    const endpoints = this.getEndpoints(master);
    if (!endpoints) {
      throw new Error(`No endpoints found for master: ${master}`);
    }
    return this.http.request('delete', `${environment.baseUrls.api}${endpoints.DELETE}`, {
      body: { ids }
    });
  }
}
