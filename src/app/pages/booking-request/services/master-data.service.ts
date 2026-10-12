import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';
import { 
  CUSTOMER_ENDPOINTS, 
  CUSTOMER_CONTRACT_ENDPOINTS,
  CONSIGNOR_CONSIGNEE_ENDPOINTS,
  GHU_ENDPOINTS,
  ARTICLE_ENDPOINTS,
  SERVICE_NETWORK_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  SERVICE_TYPE_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  LOCATION_ENDPOINTS,
  GN,
  DYNAMIC_FORM_CONFIG_ENDPOINTS
} from '../../../apiEndPoint';

export interface Customer {
  id: string;
  code: string;
  name: string;
  mobile: string;
  email: string;
  address: string;
}

export interface CustomerContract {
  id: string;
  contractNumber: string;
  customerId: string;
  startDate: string;
  endDate: string;
}

export interface ConsignorConsignee {
  id: string;
  type: 'CONSIGNOR' | 'CONSIGNEE';
  consignorCode?: string;
  consigneeCode?: string;
  customerId: string;
  locationName: string;
  address: string;
  cityId: string;
  stateId: string;
  postalCodeId: string;
  contactPerson: string;
  phone: string;
  email: string;
  latitude: number;
  longitude: number;
  Geofencing: string;
  googleLocation: string;
  clientId: number;
  createdByRole: string;
  createdById: string;
  createdBy: string;
  createdAt: string;
  updateBy: string;
  updateAt: string;
}

export interface GHU {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface Article {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface PackingMaterial {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface ServiceNetwork {
  id: string;
  code: string;
  name: string;
  description: string;
}

@Injectable({
  providedIn: 'root'
})
export class MasterDataService {

  constructor(private http: HttpClient) { }

  // Customer related APIs
  getCustomers(searchParams?: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}/${CUSTOMER_ENDPOINTS.GET_ALL}`, searchParams || {});
  }

  getCustomerById(id: string): Observable<any> {
    return this.http.get(`${environment.baseUrls.api}/${CUSTOMER_ENDPOINTS.GET_DETAIL}/${id}`);
  }

  // Customer Contract APIs
  getCustomerContracts(customerId: string): Observable<any> {
    const searchParams = { customerId };
    return this.http.post(`${environment.baseUrls.api}/${CUSTOMER_CONTRACT_ENDPOINTS.GET_ALL}`, searchParams);
  }

  // Consignor/Consignee APIs
  getConsignorConsignees(searchParams?: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}/${CONSIGNOR_CONSIGNEE_ENDPOINTS.GET_ALL}`, searchParams || {});
  }
  confirmCn(id: string): Observable<any> {
    return this.http.put<any>(`${environment.baseUrls.api}${GN.CONFIRM}/${id}`, {});
  }


  // GHU APIs
  getGHUs(searchParams?: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${GHU_ENDPOINTS.GET_ALL}`, searchParams || {});
  }

  // article api 
  getArticle(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${ARTICLE_ENDPOINTS['GET_ALL']}`, payload);
  }

  // Service Network APIs
  getServiceNetworks(searchParams?: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}/${SERVICE_NETWORK_ENDPOINTS.GET_ALL}`, searchParams || {});
  }
  getQuickCode(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${QUICK_CODE_ENDPOINTS['GET_ALL']}`, payload);
  }
  getServiceType(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${SERVICE_TYPE_ENDPOINTS['GET_ALL']}`, payload);
  }
  getContract(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${CUSTOMER_CONTRACT_ENDPOINTS['GET_ALL']}`, payload);
  }
  getLocationBranch(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${LOCATION_ENDPOINTS['GET_ALL']}`, payload);
  }
  getAllConsignmentNotes(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${GN['GET_ALL']}`, payload);
  }

  // e-Waybill API
  getEwayBillDetails(payload: any): Observable<any> {
    return this.http.post(`https://api2.apml.in/api/CargoExchange/GetEwayBillDetails`, payload);
  }
  // Dynamic form config API 
  getDynamicFormConfig(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${DYNAMIC_FORM_CONFIG_ENDPOINTS['ADD']}`, payload);
  }
  // Dynamic form config API 
  getConfigFormList(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${DYNAMIC_FORM_CONFIG_ENDPOINTS['GET_ALL']}`, payload);
  }
  updateConfigFormList(payload: any ,id:string): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${DYNAMIC_FORM_CONFIG_ENDPOINTS['UPDATE']}/${id}`, payload);
  }
  deleteConfigFormList(id: string): Observable<any> {
    return this.http.delete(`${environment.baseUrls.api}${DYNAMIC_FORM_CONFIG_ENDPOINTS['DELETE']}/${id}`, { body: {} });
  }

}
