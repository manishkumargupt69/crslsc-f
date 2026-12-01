export interface AssessmentDashboardFilterPayload {
  fromDate?: string | null;
  toDate?: string | null;
  status?: string | null;
  serviceId?: string | null;
  domainId?: string | null;
  assesmentOfId?: string | null;
  demandedById?: string | null;
  auditorId?: string | null;
}

export interface AssessmentDashboardKpis {
  totalAssessments: number;
  pendingCount: number;
  inProgressCount: number;
  completedCount: number;
  overdueCount: number;
  avgCompletionPercent: number;
  avgRating: number;
  totalAuditorsAssigned: number;
  totalDocuments: number;
}

export interface StatusBreakdownItem {
  status: string;
  count: number;
}

export interface MonthlyTrendItem {
  month: string;
  created: number;
  completed: number;
}

export interface DomainPerformanceItem {
  domain: string;
  count: number;
  avgRating: number;
  completionPercent: number;
}

export interface ServicePerformanceItem {
  service: string;
  count: number;
  avgRating: number;
}

export interface RatingBucketItem {
  bucket: string;
  count: number;
}

export interface AuditorWorkloadItem {
  auditorId: string;
  name: string;
  assignedCount: number;
  completedCount: number;
  pendingCount: number;
  avgRatingGiven: number;
}

export interface UpcomingAssessmentItem {
  id: string;
  assessmentNo: string;
  assesmentOf: string;
  service: string;
  status: string;
  toBeCompletedBy: string;
  isOverdue: boolean;
  completionPercent: number;
}

export interface AssessmentDashboardData {
  kpis: AssessmentDashboardKpis;
  statusBreakdown: StatusBreakdownItem[];
  monthlyTrend: MonthlyTrendItem[];
  byDomain: DomainPerformanceItem[];
  byService: ServicePerformanceItem[];
  ratingDistribution: RatingBucketItem[];
  auditorWorkload: AuditorWorkloadItem[];
  upcomingOrOverdue: UpcomingAssessmentItem[];
}
