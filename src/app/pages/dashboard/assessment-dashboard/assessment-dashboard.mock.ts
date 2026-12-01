import { AssessmentDashboardData, AssessmentDashboardFilterPayload } from './assessment-dashboard.model';

/**
 * Temporary mock response matching the backend Assessment Dashboard API contract.
 * Replace with the live API call in OperationService.getAssessmentDashboard once ready.
 */
export const MOCK_ASSESSMENT_DASHBOARD_DATA: AssessmentDashboardData = {
  kpis: {
    totalAssessments: 124,
    pendingCount: 28,
    inProgressCount: 34,
    completedCount: 62,
    overdueCount: 9,
    avgCompletionPercent: 74.5,
    avgRating: 7.8,
    totalAuditorsAssigned: 18,
    totalDocuments: 312
  },
  statusBreakdown: [
    { status: 'Pending', count: 28 },
    { status: 'In Progress', count: 34 },
    { status: 'Completed', count: 62 }
  ],
  monthlyTrend: [
    { month: '2026-06', created: 14, completed: 10 },
    { month: '2026-07', created: 18, completed: 12 },
    { month: '2026-08', created: 22, completed: 16 },
    { month: '2026-09', created: 20, completed: 18 },
    { month: '2026-10', created: 26, completed: 21 },
    { month: '2026-11', created: 24, completed: 19 }
  ],
  byDomain: [
    { domain: 'Safety', count: 40, avgRating: 8.1, completionPercent: 82 },
    { domain: 'Compliance', count: 35, avgRating: 7.4, completionPercent: 68 },
    { domain: 'Operations', count: 29, avgRating: 7.9, completionPercent: 76 },
    { domain: 'Quality', count: 20, avgRating: 7.6, completionPercent: 70 }
  ],
  byService: [
    { service: 'Warehousing', count: 48, avgRating: 7.9 },
    { service: 'Transportation', count: 52, avgRating: 7.6 },
    { service: 'Cold Chain', count: 24, avgRating: 8.2 }
  ],
  ratingDistribution: [
    { bucket: '0-4 (Low)', count: 14 },
    { bucket: '5-7 (Mid)', count: 58 },
    { bucket: '8-10 (High)', count: 148 }
  ],
  auditorWorkload: [
    {
      auditorId: 'aud-1',
      name: 'Rahul Sharma',
      assignedCount: 18,
      completedCount: 13,
      pendingCount: 5,
      avgRatingGiven: 8.1
    },
    {
      auditorId: 'aud-2',
      name: 'Priya Nair',
      assignedCount: 15,
      completedCount: 11,
      pendingCount: 4,
      avgRatingGiven: 7.6
    },
    {
      auditorId: 'aud-3',
      name: 'Amit Verma',
      assignedCount: 14,
      completedCount: 8,
      pendingCount: 6,
      avgRatingGiven: 7.4
    },
    {
      auditorId: 'aud-4',
      name: 'Sneha Patel',
      assignedCount: 12,
      completedCount: 10,
      pendingCount: 2,
      avgRatingGiven: 8.3
    },
    {
      auditorId: 'aud-5',
      name: 'Vikram Singh',
      assignedCount: 11,
      completedCount: 6,
      pendingCount: 5,
      avgRatingGiven: 7.2
    }
  ],
  upcomingOrOverdue: [
    {
      id: 'mock-asm-1',
      assessmentNo: 'ASM-2026-0142',
      assesmentOf: 'ABC Logistics Pvt Ltd',
      service: 'Warehousing',
      status: 'In Progress',
      toBeCompletedBy: '2026-11-26T00:00:00Z',
      isOverdue: true,
      completionPercent: 60
    },
    {
      id: 'mock-asm-2',
      assessmentNo: 'ASM-2026-0145',
      assesmentOf: 'Apex Freight Carriers',
      service: 'Transportation',
      status: 'Pending',
      toBeCompletedBy: '2026-11-28T00:00:00Z',
      isOverdue: true,
      completionPercent: 20
    },
    {
      id: 'mock-asm-3',
      assessmentNo: 'ASM-2026-0149',
      assesmentOf: 'ColdWave Supply Chain',
      service: 'Cold Chain',
      status: 'In Progress',
      toBeCompletedBy: '2026-12-03T00:00:00Z',
      isOverdue: false,
      completionPercent: 75
    },
    {
      id: 'mock-asm-4',
      assessmentNo: 'ASM-2026-0151',
      assesmentOf: 'Metro Cargo Hub',
      service: 'Warehousing',
      status: 'Pending',
      toBeCompletedBy: '2026-12-06T00:00:00Z',
      isOverdue: false,
      completionPercent: 10
    }
  ]
};

/** Applies basic local filtering to the mock dataset so filter controls are testable offline. */
export function filterMockAssessmentDashboard(
  filters: AssessmentDashboardFilterPayload
): AssessmentDashboardData {
  const base = MOCK_ASSESSMENT_DASHBOARD_DATA;
  const statusFilter = filters.status?.trim() || null;
  const serviceFilter = filters.serviceId?.trim() || null;
  const domainFilter = filters.domainId?.trim() || null;

  const statusBreakdown = statusFilter
    ? base.statusBreakdown.filter((s) => s.status === statusFilter)
    : base.statusBreakdown;

  const byService = serviceFilter
    ? base.byService.filter((s) => s.service === serviceFilter)
    : base.byService;

  const byDomain = domainFilter
    ? base.byDomain.filter((d) => d.domain === domainFilter)
    : base.byDomain;

  const upcomingOrOverdue = base.upcomingOrOverdue.filter(
    (item) =>
      (!statusFilter || item.status === statusFilter) &&
      (!serviceFilter || item.service === serviceFilter)
  );

  if (!statusFilter && !serviceFilter && !domainFilter) {
    return base;
  }

  const totalAssessments = statusFilter
    ? statusBreakdown.reduce((acc, s) => acc + s.count, 0)
    : serviceFilter
      ? byService.reduce((acc, s) => acc + s.count, 0)
      : byDomain.reduce((acc, d) => acc + d.count, 0);

  return {
    ...base,
    kpis: {
      ...base.kpis,
      totalAssessments,
      pendingCount: statusBreakdown.find((s) => s.status === 'Pending')?.count ?? 0,
      inProgressCount: statusBreakdown.find((s) => s.status === 'In Progress')?.count ?? 0,
      completedCount: statusBreakdown.find((s) => s.status === 'Completed')?.count ?? 0,
      overdueCount: upcomingOrOverdue.filter((x) => x.isOverdue).length
    },
    statusBreakdown,
    byDomain,
    byService,
    upcomingOrOverdue
  };
}
