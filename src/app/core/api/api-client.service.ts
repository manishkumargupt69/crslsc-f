import { HttpClient, HttpHeaders, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment, BaseUrlKey } from 'src/environment/environment';

type HttpOptions = {
  headers?: HttpHeaders | Record<string, string | string[]>;
  params?: HttpParams | Record<string, string | string[]>;
  context?: HttpContext;
  reportProgress?: boolean;
  withCredentials?: boolean;
};

@Injectable({ providedIn: 'root' })
export class ApiClientService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, urlKey: BaseUrlKey = 'api', options?: Record<string, unknown>): Observable<T> {
    return this.http.get<T>(this.buildUrl(path, urlKey), options);
  }

  post<T>(path: string, body: unknown, urlKey: BaseUrlKey = 'api', options?: HttpOptions): Observable<T> {
    return this.http.post<T>(this.buildUrl(path, urlKey), body, options);
  }

  put<T>(path: string, body: unknown, urlKey: BaseUrlKey = 'api', options?: Record<string, unknown>): Observable<T> {
    return this.http.put<T>(this.buildUrl(path, urlKey), body, options);
  }

  patch<T>(path: string, body: unknown, urlKey: BaseUrlKey = 'api', options?: Record<string, unknown>): Observable<T> {
    return this.http.patch<T>(this.buildUrl(path, urlKey), body, options);
  }

  delete<T>(path: string, urlKey: BaseUrlKey = 'api', options?: Record<string, unknown>): Observable<T> {
    return this.http.delete<T>(this.buildUrl(path, urlKey), options);
  }

  private buildUrl(path: string, urlKey: BaseUrlKey): string {
    if (/^https?:\/\//i.test(path)) return path;
    return `${environment.baseUrls[urlKey]}${path}`;
  }
}