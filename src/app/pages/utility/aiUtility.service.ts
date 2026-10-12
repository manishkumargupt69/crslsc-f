import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { Observable } from 'rxjs';
import { UTILITIES_ENDPOINTS } from '@/apiEndPoint';

export interface ApiDocsPayload {
  fileName: string;
  contentType: string;
  content: string;
}

export interface ApiDocsResponse {
  status: string;
  message: string;
  data: ApiDocsPayload;
}

export interface UserGuidePayload {
  fileName: string;
  contentType: string;
  url: string;
}

export interface UserGuideResponse {
  status: string;
  message: string;
  data: UserGuidePayload;
}

@Injectable({
  providedIn: 'root'
})
export class AiUtilityService {
  constructor(private http: HttpClient) { }

  getAiApiLog(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${UTILITIES_ENDPOINTS['AI_API_LOGS']}`, payload);
  }

  getDetailAiApiLog(id: any): Observable<any> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${UTILITIES_ENDPOINTS['AI_API_LOGS_DETAILS']}/${id}`, {});
  }

  getApiDocs(): Observable<ApiDocsResponse> {
    return this.http.get<ApiDocsResponse>(
      `${environment.baseUrls.api}${UTILITIES_ENDPOINTS.API_DOCS}`,
      {
        headers: new HttpHeaders({
          accept: 'application/json'
        })
      }
    );
  }

  // downloadApiDocs(): Observable<HttpResponse<Blob>> {
  //   return this.http.get(`${environment.baseUrls.api}${UTILITIES_ENDPOINTS.API_DOCS_DOWNLOAD}`, {
  //     headers: new HttpHeaders({
  //       accept: 'text/markdown'
  //     }),
  //     observe: 'response',
  //     responseType: 'blob'
  //   });
  // }
  
  getUserGuide(): Observable<UserGuideResponse> {
    return this.http.get<UserGuideResponse>(
      `${environment.baseUrls.api}${UTILITIES_ENDPOINTS.USER_GUIDE}`,
      {
        headers: new HttpHeaders({
          accept: 'application/json'
        })
      }
    );
  }

  downloadUserGuide(url: string): Observable<HttpResponse<Blob>> {
    return this.http.get(url, {
      observe: 'response',
      responseType: 'blob'
    });
  }


}
