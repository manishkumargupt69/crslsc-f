import { Injectable, inject } from '@angular/core';
import { Observable, of, catchError, map } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { CALL_ANALYTICS_ENDPOINTS } from '@/apiEndPoint';

export interface CallSummaryItem {
  totalCalls: number;
  totalDurationSeconds: number;
  totalDurationFormatted: string;
  averageCallDurationSeconds: number;
  averageCallDurationFormatted: string;
}

export interface CallTypeItem {
  type: 'INBOUND' | 'OUTBOUND' | 'MANUAL' | string;
  callCount: number;
  percentage: number;
  totalDurationSeconds: number;
  totalDurationFormatted: string;
  averageCallDurationSeconds: number;
}

export interface ServiceWiseItem {
  serviceName: string;
  callCount: number;
  totalDurationSeconds: number;
  totalDurationFormatted: string;
  percentageOfCalls: number;
}

export interface PeakHourItem {
  hourRange: string;
  callCount: number;
  percentage: number;
}

export interface SentimentItem {
  sentiment: string;
  callCount: number;
  percentage: number;
  color?: string;
}

export interface TopCallPersonItem {
  agentName: string;
  agentLoginId: string;
  callCount: number;
  totalDurationSeconds: number;
  totalDurationFormatted: string;
  averageCallDurationSeconds: number;
  averageRating: number;
}

export interface CallAnalyticsData {
  summary: CallSummaryItem;
  callType: CallTypeItem[];
  serviceWise: ServiceWiseItem[];
  peakHours: PeakHourItem[];
  sentiments: SentimentItem[];
  topCallPersons: TopCallPersonItem[];
}

export interface CallAnalyticsFilterPayload {
  startDate: string;
  endDate: string;
}

export const EMPTY_CALL_ANALYTICS_DATA: CallAnalyticsData = {
  summary: {
    totalCalls: 0,
    totalDurationSeconds: 0,
    totalDurationFormatted: '0s',
    averageCallDurationSeconds: 0,
    averageCallDurationFormatted: '0s'
  },
  callType: [],
  serviceWise: [],
  peakHours: [],
  sentiments: [],
  topCallPersons: []
};

@Injectable({
  providedIn: 'root'
})
export class CallAnalyticsService {
  private readonly apiClient = inject(ApiClientService);

  // getCallAnalytics(payload: CallAnalyticsFilterPayload): Observable<CallAnalyticsData> {
  //   return this.apiClient.post<any>(CALL_ANALYTICS_ENDPOINTS.GET_SUMMARY, payload).pipe(
  //     map((res: any) => {
  //       const data = res?.data || res;
  //       if (data) {
  //         return this.mapBackendResponse(data);
  //       }
  //       return EMPTY_CALL_ANALYTICS_DATA;
  //     }),
  //     catchError(() => {
  //       return of(EMPTY_CALL_ANALYTICS_DATA);
  //     })
  //   );
  // }

  getCallAnalytics(callId?: string): Observable<any> {
    const url = CALL_ANALYTICS_ENDPOINTS.GET_SUMMARY;
    return this.apiClient.post(url, {});
  }

  private mapBackendResponse(data: any): CallAnalyticsData {
    return {
      summary: {
        totalCalls: data.summary?.totalCalls ?? data.totalCalls ?? 0,
        totalDurationSeconds: data.summary?.totalDurationSeconds ?? data.totalDurationSeconds ?? 0,
        totalDurationFormatted: data.summary?.totalDurationFormatted ?? data.totalDurationFormatted ?? '0s',
        averageCallDurationSeconds: data.summary?.averageCallDurationSeconds ?? data.averageCallDurationSeconds ?? 0,
        averageCallDurationFormatted: data.summary?.averageCallDurationFormatted ?? data.averageCallDurationFormatted ?? '0s'
      },
      callType: Array.isArray(data.callType) ? data.callType : [],
      serviceWise: Array.isArray(data.serviceWise) ? data.serviceWise : [],
      peakHours: Array.isArray(data.peakHours) ? data.peakHours : [],
      sentiments: Array.isArray(data.sentiments) ? data.sentiments : [],
      topCallPersons: Array.isArray(data.topCallPersons) ? data.topCallPersons : []
    };
  }
}
