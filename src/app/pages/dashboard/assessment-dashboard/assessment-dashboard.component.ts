import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { DatePickerModule } from 'primeng/datepicker';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { finalize } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { OperationService } from '@/pages/masterData/operation/operation.service';
import { DashboardKpiCardComponent } from '@/pages/dashboard/analytics/components/dashboard-kpi-card.component';
import { MetricCardData } from '@/pages/dashboard/analytics/dashboardanalytics.service';
import { AssessmentDashboardData, AssessmentDashboardFilterPayload } from './assessment-dashboard.model';

interface FilterOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-assessment-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    ChartModule,
    DatePickerModule,
    ProgressSpinnerModule,
    SelectModule,
    TooltipModule,
    DashboardKpiCardComponent
  ],
  templateUrl: './assessment-dashboard.component.html',
  styleUrl: './assessment-dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AssessmentDashboardComponent {
  private readonly operationService = inject(OperationService);
  private readonly utilityService = inject(UtilityService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  readonly dashboard = signal<AssessmentDashboardData | null>(null);

  readonly dateRange = signal<Date[] | null>(null);
  readonly selectedStatus = signal<string | null>(null);
  readonly selectedDomain = signal<string | null>(null);
  readonly selectedService = signal<string | null>(null);

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (this.dateRange()?.length) count++;
    if (this.selectedStatus()) count++;
    if (this.selectedDomain()) count++;
    if (this.selectedService()) count++;
    return count;
  });

  readonly statusOptions = computed<FilterOption[]>(() => [
    { label: this.t('label.pendingParameters', 'Pending'), value: 'Pending' },
    { label: this.t('label.inProgress', 'In Progress'), value: 'In Progress' },
    { label: this.t('label.completed', 'Completed'), value: 'Completed' }
  ]);

  readonly domainOptions = computed<FilterOption[]>(() =>
    (this.dashboard()?.byDomain ?? []).map((d) => ({ label: d.domain, value: d.domain }))
  );

  readonly serviceOptions = computed<FilterOption[]>(() =>
    (this.dashboard()?.byService ?? []).map((s) => ({ label: s.service, value: s.service }))
  );

  readonly maxServiceCount = computed(() => {
    const counts = (this.dashboard()?.byService ?? []).map((s) => s.count);
    return counts.length ? Math.max(...counts) : 1;
  });

  readonly kpiCards = computed<MetricCardData[]>(() => {
    const data = this.dashboard();
    if (!data) {
      return [];
    }
    const { kpis, ratingDistribution, byDomain, byService } = data;
    const highRatingCount = ratingDistribution.find((r) => r.bucket.startsWith('8-10'))?.count ?? 0;
    const lowRatingCount = ratingDistribution.find((r) => r.bucket.startsWith('0-4'))?.count ?? 0;

    return [
      {
        title: this.t('label.totalAssessments', 'Total Assessments'),
        subtitle: this.t('label.statusBreakdown', 'Status Breakdown'),
        mainValue: kpis.totalAssessments,
        mainLabel: this.t('label.all', 'All'),
        highlightBadge: `${kpis.avgCompletionPercent}% ${this.t('label.completionRate', 'Completion')}`,
        badgeType: 'info',
        icon: 'pi pi-list-check',
        iconBoxClass: 'bg-blue-50 text-blue-700',
        accentColor: '#3b82f6',
        stats: [
          { label: this.t('label.pendingParameters', 'Pending'), value: kpis.pendingCount, badgeClass: 'warn' },
          { label: this.t('label.inProgress', 'In Progress'), value: kpis.inProgressCount, badgeClass: 'info' },
          { label: this.t('label.completed', 'Completed'), value: kpis.completedCount, badgeClass: 'success' }
        ]
      },
      {
        title: this.t('label.upcomingOrOverdue', 'Pending & Overdue'),
        subtitle: this.t('label.overdue', 'Overdue'),
        mainValue: kpis.pendingCount + kpis.inProgressCount,
        mainLabel: this.t('label.inProgress', 'Active'),
        highlightBadge: `${kpis.overdueCount} ${this.t('label.overdue', 'Overdue')}`,
        badgeType: kpis.overdueCount > 0 ? 'danger' : 'success',
        icon: 'pi pi-clock',
        iconBoxClass: 'bg-amber-50 text-amber-700',
        accentColor: '#f59e0b',
        stats: [
          { label: this.t('label.overdue', 'Overdue'), value: kpis.overdueCount, badgeClass: 'danger' },
          { label: this.t('label.pendingParameters', 'Pending'), value: kpis.pendingCount, badgeClass: 'warn' }
        ]
      },
      {
        title: this.t('label.averageRating', 'Quality & Ratings'),
        subtitle: this.t('label.ratingDistribution', 'Rating Distribution'),
        mainValue: `${kpis.avgRating} / 10`,
        mainLabel: this.t('label.avgRating', 'Avg Rating'),
        highlightBadge: `${highRatingCount} High`,
        badgeType: 'success',
        icon: 'pi pi-star-fill',
        iconBoxClass: 'bg-emerald-50 text-emerald-700',
        accentColor: '#10b981',
        stats: [
          { label: '8-10', value: highRatingCount, badgeClass: 'success' },
          { label: '0-4', value: lowRatingCount, badgeClass: 'danger' }
        ]
      },
      {
        title: this.t('label.assignedAuditors', 'Auditors & Docs'),
        subtitle: this.t('label.documents', 'Documents'),
        mainValue: kpis.totalAuditorsAssigned,
        mainLabel: this.t('label.assignedAuditors', 'Auditors'),
        highlightBadge: `${kpis.totalDocuments} ${this.t('label.documents', 'Docs')}`,
        badgeType: 'primary',
        icon: 'pi pi-users',
        iconBoxClass: 'bg-teal-50 text-teal-700',
        accentColor: '#0f8f8e',
        stats: [
          { label: this.t('label.domain', 'Domains'), value: byDomain.length, badgeClass: 'info' },
          { label: this.t('label.service', 'Services'), value: byService.length, badgeClass: 'info' }
        ]
      }
    ];
  });

  readonly statusChartData = computed(() => {
    const items = this.dashboard()?.statusBreakdown ?? [];
    return {
      labels: items.map((i) => i.status),
      datasets: [
        {
          data: items.map((i) => i.count),
          backgroundColor: ['#f59e0b', '#3b82f6', '#22c55e'],
          hoverBackgroundColor: ['#d97706', '#2563eb', '#16a34a'],
          borderWidth: 2,
          borderColor: '#ffffff'
        }
      ]
    };
  });

  readonly doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: { display: false }
    }
  };

  readonly monthlyTrendChartData = computed(() => {
    const items = this.dashboard()?.monthlyTrend ?? [];
    return {
      labels: items.map((i) => i.month),
      datasets: [
        {
          label: this.t('label.totalAssessments', 'Created'),
          data: items.map((i) => i.created),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.12)',
          pointBackgroundColor: '#3b82f6',
          pointRadius: 4,
          pointHoverRadius: 6,
          tension: 0.35,
          fill: true
        },
        {
          label: this.t('label.completed', 'Completed'),
          data: items.map((i) => i.completed),
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34, 197, 94, 0.10)',
          pointBackgroundColor: '#22c55e',
          pointRadius: 4,
          pointHoverRadius: 6,
          tension: 0.35,
          fill: true
        }
      ]
    };
  });

  readonly lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'end' as const,
        labels: { boxWidth: 10, usePointStyle: true, pointStyle: 'circle', padding: 14 }
      }
    },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(148, 163, 184, 0.15)' } }
    }
  };

  readonly domainChartData = computed(() => {
    const items = this.dashboard()?.byDomain ?? [];
    return {
      labels: items.map((i) => i.domain),
      datasets: [
        {
          label: this.t('label.count', 'Count'),
          data: items.map((i) => i.count),
          backgroundColor: '#6366f1',
          borderRadius: 6,
          barPercentage: 0.65
        },
        {
          label: this.t('label.completionRate', 'Completion %'),
          data: items.map((i) => i.completionPercent),
          backgroundColor: '#14b8a6',
          borderRadius: 6,
          barPercentage: 0.65
        }
      ]
    };
  });

  readonly ratingChartData = computed(() => {
    const items = this.dashboard()?.ratingDistribution ?? [];
    return {
      labels: items.map((i) => i.bucket),
      datasets: [
        {
          label: this.t('label.count', 'Count'),
          data: items.map((i) => i.count),
          backgroundColor: ['#ef4444', '#f59e0b', '#22c55e'],
          borderRadius: 6,
          barPercentage: 0.55
        }
      ]
    };
  });

  readonly barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'end' as const,
        labels: { boxWidth: 10, usePointStyle: true, pointStyle: 'circle', padding: 12 }
      }
    },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(148, 163, 184, 0.15)' } }
    }
  };

  readonly ratingBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(148, 163, 184, 0.15)' } }
    }
  };

  constructor() {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.loadFailed.set(false);

    this.operationService
      .getAssessmentDashboard(this.buildFilterPayload())
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (res) => {
          this.dashboard.set(res?.data ?? null);
          this.loadFailed.set(!res?.data);
        },
        error: () => {
          this.dashboard.set(null);
          this.loadFailed.set(true);
          this.utilityService.showError(
            this.t('errorMessages.failedToLoadDetails', 'Failed to load details.')
          );
        }
      });
  }

  resetFilters(): void {
    this.dateRange.set(null);
    this.selectedStatus.set(null);
    this.selectedDomain.set(null);
    this.selectedService.set(null);
    this.loadDashboard();
  }

  getStatusDotClass(status?: string): string {
    switch ((status || '').toLowerCase()) {
      case 'completed':
        return 'status-dot--green';
      case 'in progress':
        return 'status-dot--blue';
      case 'pending':
        return 'status-dot--amber';
      default:
        return 'status-dot--slate';
    }
  }

  getSharePercent(part: number, total: number): number {
    return total ? Math.round((part / total) * 100) : 0;
  }

  private buildFilterPayload(): AssessmentDashboardFilterPayload {
    const range = this.dateRange();
    return {
      fromDate: range?.[0] ? this.toIsoDate(range[0]) : null,
      toDate: range?.[1] ? this.toIsoDate(range[1]) : null,
      status: this.selectedStatus(),
      domainId: this.selectedDomain(),
      serviceId: this.selectedService()
    };
  }

  private toIsoDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
