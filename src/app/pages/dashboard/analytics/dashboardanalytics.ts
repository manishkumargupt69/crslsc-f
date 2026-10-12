import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectionStrategy,
  signal,
  computed,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

// PrimeNG 19 Modules
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { DividerModule } from 'primeng/divider';

import { TranslationService } from '@/core/i18n/translation.service';
import {
  DashboardAnalyticsService,
  DashboardFilterState,
  DashboardAnalyticsState,
  ExceptionRow
} from './services/dashboard-analytics.service';

interface DropdownOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-dashboard-analytics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    ButtonModule,
    CardModule,
    ChartModule,
    TableModule,
    TagModule,
    TooltipModule,
    SelectModule,
    SkeletonModule,
    DividerModule
  ],
  templateUrl: './dashboardanalytics.component.html',
  styleUrl: './dashboardanalytics.component.scss'
})
export class DashboardAnalytics implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly dashboardService = inject(DashboardAnalyticsService);
  private readonly translationService = inject(TranslationService);
  private readonly destroy$ = new Subject<void>();

  // Translation helper
  readonly t = this.translationService.translate.bind(this.translationService);

  // Reactive State Signals
  readonly isLoading = signal<boolean>(true);
  readonly activeTab = signal<'delayed' | 'challan' | 'jobsheet' | 'procurement' | 'unsettled'>('delayed');
  readonly selectedHub = signal<string>('ALL');
  readonly selectedFleetType = signal<string>('ALL');
  readonly selectedTimeRange = signal<'today' | '7days' | 'month' | 'year'>('today');
  readonly dashboardData = signal<DashboardAnalyticsState | null>(null);

  // Today formatted date
  readonly todayDisplay = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  // Filter Dropdown Options
  readonly hubOptions: DropdownOption[] = [
    { label: 'All Hubs & Branches', value: 'ALL' },
    { label: 'Delhi Central Hub', value: 'DELHI' },
    { label: 'Mumbai Logistics Park', value: 'MUMBAI' },
    { label: 'Bengaluru Distribution Yard', value: 'BLR' },
    { label: 'Kolkata Regional Bay', value: 'KOLKATA' },
    { label: 'Ahmedabad Transshipment Hub', value: 'AHMEDABAD' }
  ];

  readonly fleetTypeOptions: DropdownOption[] = [
    { label: 'All Fleet Types', value: 'ALL' },
    { label: 'Company Owned Fleet', value: 'OWNED' },
    { label: 'Dedicated Attached', value: 'ATTACHED' },
    { label: 'Market / 3PL Hired', value: 'MARKET' }
  ];

  readonly timeRangeOptions = [
    { label: 'Today', value: 'today' as const },
    { label: 'Last 7 Days', value: '7days' as const },
    { label: 'This Month', value: 'month' as const }
  ];

  // Chart Configurations
  barChartOptions: any;
  lineBarChartOptions: any;
  doughnutOptions: any;

  // Active Exception List Computed
  readonly activeExceptions = computed<ExceptionRow[]>(() => {
    const data = this.dashboardData();
    if (!data) return [];
    switch (this.activeTab()) {
      case 'delayed':
        return data.exceptions.delayedTrips;
      case 'challan':
        return data.exceptions.vehiclesWithoutChallan;
      case 'jobsheet':
        return data.exceptions.breakdownJobSheets;
      case 'procurement':
        return data.exceptions.pendingProcurement;
      case 'unsettled':
        return data.exceptions.unsettledTrips;
      default:
        return [];
    }
  });

  ngOnInit(): void {
    this.initChartTheme();
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onFilterChange(): void {
    this.loadData();
  }

  setTimeRange(range: 'today' | '7days' | 'month' | 'year'): void {
    this.selectedTimeRange.set(range);
    this.loadData();
  }

  setActiveTab(tab: 'delayed' | 'challan' | 'jobsheet' | 'procurement' | 'unsettled'): void {
    this.activeTab.set(tab);
  }

  loadData(): void {
    this.isLoading.set(true);

    const filter: DashboardFilterState = {
      hub: this.selectedHub(),
      fleetType: this.selectedFleetType(),
      timeRange: this.selectedTimeRange()
    };

    this.dashboardService
      .getDashboardData(filter)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.dashboardData.set(res);
          this.isLoading.set(false);
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoading.set(false);
          this.cdr.markForCheck();
        }
      });
  }

  navigate(route: string | undefined, queryParams?: Record<string, any>): void {
    if (route) {
      this.router.navigate([route], { queryParams: queryParams || {} });
    }
  }

  private initChartTheme(): void {
    const textColor = '#475569';
    const gridColor = '#f1f5f9';

    this.barChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          backgroundColor: '#0c3155',
          titleFont: { size: 13, weight: 'bold' },
          bodyFont: { size: 12 },
          padding: 10,
          cornerRadius: 6
        }
      },
      scales: {
        x: {
          ticks: { color: textColor, font: { size: 11 } },
          grid: { display: false }
        },
        y: {
          ticks: { color: textColor, font: { size: 11 } },
          grid: { color: gridColor }
        }
      }
    };

    this.lineBarChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: { color: textColor, font: { size: 12 } }
        },
        tooltip: {
          backgroundColor: '#0c3155',
          padding: 10,
          cornerRadius: 6
        }
      },
      scales: {
        x: {
          ticks: { color: textColor, font: { size: 11 } },
          grid: { display: false }
        },
        y: {
          ticks: { color: textColor, font: { size: 11 } },
          grid: { color: gridColor }
        }
      }
    };

    this.doughnutOptions = {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: textColor,
            usePointStyle: true,
            font: { size: 11, weight: '500' }
          }
        },
        tooltip: {
          backgroundColor: '#0c3155',
          padding: 10,
          cornerRadius: 6
        }
      }
    };
  }
}
