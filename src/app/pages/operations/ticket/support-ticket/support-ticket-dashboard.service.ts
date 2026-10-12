import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'src/environment/environment';
import { SUPPORT_TICKET_ENDPOINTS } from '@/apiEndPoint';

export interface SupportTicketStatusBreakdown {
  label: string;
  count: number;
  colorToken: string;
}

export interface SupportTicketPriorityBreakdown {
  label: string;
  count: number;
  colorToken: string;
}

export interface SupportTicketAssigneeWorkload {
  assignee: string;
  role: string;
  activeTickets: number;
  resolvedToday: number;
  slaHealth: number;
}

export interface SupportTicketRecentItem {
  ticketNumber: string;
  summary: string;
  module: string;
  priority: string;
  status: string;
  assignee: string;
  updatedAt: string;
}

export interface SupportTicketTrendPoint {
  label: string;
  created: number;
  resolved: number;
}

export interface SupportTicketAgingBucket {
  label: string;
  count: number;
}

export interface SupportTicketDashboardSummary {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
  overdue: number;
  unassigned: number;
  breached: number;
  avgFirstResponseMinutes: number;
  avgResolutionHours: number;
  withinSlaRate: number;
}

export interface SupportTicketDashboardScope {
  selected: 'SELF' | 'TEAM';
  available: Array<'SELF' | 'TEAM'>;
}

export interface SupportTicketDashboardData {
  scope: SupportTicketDashboardScope;
  summary: SupportTicketDashboardSummary;
  statusBreakdown: SupportTicketStatusBreakdown[];
  priorityBreakdown: SupportTicketPriorityBreakdown[];
  assigneeWorkload: SupportTicketAssigneeWorkload[];
  recentTickets: SupportTicketRecentItem[];
  weeklyTrend: SupportTicketTrendPoint[];
  agingBuckets: SupportTicketAgingBucket[];
  generatedAt: string;
}

export interface SupportTicketDashboardFilters {
  applicationId?: string | null;
  processId?: string | null;
  subProcessId?: string | null;
  departmentId?: string | null;
  assignedToId?: string | null;
  statusIds?: string[];
  priorityIds?: string[];
  dateFrom?: string | null;
  dateTo?: string | null;
}

export interface SupportTicketDashboardRequest {
  scope: 'SELF' | 'TEAM';
  filters: SupportTicketDashboardFilters;
}

interface SupportTicketDashboardApiResponse {
  status: string;
  message: string;
  data: SupportTicketDashboardData;
}

@Injectable({
  providedIn: 'root'
})
export class SupportTicketDashboardService {
  constructor(private http: HttpClient) {}

  getDashboardSummary(payload: SupportTicketDashboardRequest): Observable<SupportTicketDashboardData> {
    return this.http
      .post<SupportTicketDashboardApiResponse>(
        `${environment.baseUrls.api}${SUPPORT_TICKET_ENDPOINTS.DASHBOARD}`,
        payload
      )
      .pipe(map((response) => response.data));
  }
}
