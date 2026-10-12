import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
@Injectable({
  providedIn: 'root'
})
export class MasterService {
  constructor(private http: HttpClient) { }

  getOptions(apiEndPoint: string, payload: any): Observable<any> {
    return this.http.post<{ status: string; data: any }>(`${environment.baseUrls.api}${apiEndPoint}`, payload ? payload : {});
  }
}
