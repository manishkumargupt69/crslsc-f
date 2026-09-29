import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseUrlKey, environment } from 'src/environment/environment';

export interface HttpOptions {
  headers?: HttpHeaders | Record<string, string | string[]>;
  params?: HttpParams | Record<string, string | number | boolean | ReadonlyArray<string | number | boolean>>;
  context?: HttpContext;
  reportProgress?: boolean;
  withCredentials?: boolean;
  body?: any;
}

@Injectable({
  providedIn: 'root',
})
export class ApiClientService {
  private readonly http = inject(HttpClient);

  /**
   * Performs an HTTP GET request.
   */
  get<T>(path: string, urlKey: BaseUrlKey = 'api', options?: HttpOptions): Observable<T> {
    return this.http.get<T>(this.buildUrl(path, urlKey), options as object);
  }

  /**
   * Performs an HTTP POST request.
   */
  post<T>(path: string, body: unknown = {}, urlKey: BaseUrlKey = 'api', options?: HttpOptions): Observable<T> {
    return this.http.post<T>(this.buildUrl(path, urlKey), body, options as object);
  }

  /**
   * Performs an HTTP PUT request.
   */
  put<T>(path: string, body: unknown = {}, urlKey: BaseUrlKey = 'api', options?: HttpOptions): Observable<T> {
    return this.http.put<T>(this.buildUrl(path, urlKey), body, options as object);
  }

  /**
   * Performs an HTTP PATCH request.
   */
  patch<T>(path: string, body: unknown = {}, urlKey: BaseUrlKey = 'api', options?: HttpOptions): Observable<T> {
    return this.http.patch<T>(this.buildUrl(path, urlKey), body, options as object);
  }

  /**
   * Performs an HTTP DELETE request.
   */
  delete<T>(path: string, urlKey: BaseUrlKey = 'api', options?: HttpOptions): Observable<T> {
    return this.http.delete<T>(this.buildUrl(path, urlKey), options as object);
  }

  /**
   * Resolves the full URL based on the specified base URL key.
   */
  private buildUrl(path: string, urlKey: BaseUrlKey): string {
    if (/^https?:\/\//i.test(path)) {
      return path;
    }
    const cleanPath = path.startsWith('/') ? path.substring(1) : path;
    const baseUrl = environment.baseUrls[urlKey];
    const normalizedBaseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    return `${normalizedBaseUrl}${cleanPath}`;
  }
}
