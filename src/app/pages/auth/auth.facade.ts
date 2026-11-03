import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LOGIN_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

export interface LogoutSessionByTokenPayload {
  sessionId: string;
  sessionActionToken: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthFacade {
  private readonly apiClient = inject(ApiClientService);

  login(payload: unknown): Observable<{ status: string; data: any; message: string }> {
    return this.apiClient.post(LOGIN_ENDPOINTS.LOGIN, payload);
  }

  sendOtp(payload: unknown): Observable<{ status: string; data: any; message: string }> {
    return this.apiClient.post(LOGIN_ENDPOINTS.OTP_LOGIN_GENERATE_OTP, payload);
  }

  logoutSessionByToken(payload: LogoutSessionByTokenPayload): Observable<{ status: string; data?: any; message: string }> {
    return this.apiClient.post(LOGIN_ENDPOINTS.LOGOUT_SESSION_BY_TOKEN, payload);
  }
}

