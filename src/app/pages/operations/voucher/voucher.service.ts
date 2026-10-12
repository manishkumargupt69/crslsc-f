import { ACCOUNT_VOUCHER_ENDPOINTS } from '@/apiEndPoint';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})

export class VoucherService {
  constructor(private http: HttpClient) { }

  getVoucher(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${ACCOUNT_VOUCHER_ENDPOINTS['GET']}`, payload);
  }

  detailGetVoucher(id: string): Observable<any> {
    return this.http.get(`${environment.baseUrls.api}${ACCOUNT_VOUCHER_ENDPOINTS['GET_DETAIL']}${id}`);
  }

}
