import { Component, OnInit, OnDestroy, inject, ViewChild } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '@/pages/auth/auth.service';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { ChartModule, UIChart } from 'primeng/chart';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { DividerModule } from 'primeng/divider';
import { Ripple } from 'primeng/ripple';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { TranslationService } from '@/core/i18n/translation.service';


interface BidStatusData {
  total: number;
  pending: number;
  completed: number;
  interested: number;
  responded: number;
  selected: number;
  notInterested: number;
  byType: {
    VEHICLE: { total: number; pending: number; completed: number };
    HANDLER: { total: number; pending: number; completed: number };
    EQUIPMENT: { total: number; pending: number; completed: number };
    GOODS_AND_SERVICES: { total: number; pending: number; completed: number };
  };
}

@Component({
  selector: 'app-vendor-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    CardModule,
    ButtonModule,
    ChartModule,
    TableModule,
    TagModule,
    DividerModule
  ],
  templateUrl: './vendor-dashboard.component.html',
  styleUrl: './vendor-dashboard.component.scss'
})
export class VendorDashboardComponent implements OnInit, OnDestroy {
  @ViewChild('bidTypeChart') bidTypeChart!: UIChart;

  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  bidData: BidStatusData | null = null;
  vendorId: string | null = null;
  vendorName: string = '';
  isLoading = false;
  error: string | null = null;
  todayDate: string = new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });

  chartData: any;
  chartOptions: any;
  isChartFullView = true; // true = 360°, false = 180°

  ngOnInit() {
    this.vendorId = this.authService.getVendorId();

    const userData = this.authService.getUserData();
    this.vendorName = userData?.name || 'Vendor';

    if (!this.vendorId) {
      this.error = 'Vendor ID not found. Please login again.';
      return;
    }

    this.loadBidStatus();
  }

  loadBidStatus() {
    if (!this.vendorId) return;

    this.isLoading = true;
    this.error = null;

    this.authService.getVendorBidStatus({})
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.isLoading = false;
          if (response?.data) {
            this.bidData = response.data;
            this.initializeChart();
          } else {
            this.error = 'No bid data available';
          }
        },
        error: (err) => {
          this.isLoading = false;
          this.error = err?.error?.message || 'Failed to load bid status';
          console.error('Bid Status Error:', err);
        }
      });
  }

  initializeChart() {
    if (!this.bidData) return;

    const documentStyle = getComputedStyle(document.documentElement);
    const textColor = documentStyle.getPropertyValue('--text-color');

    this.chartData = {
      labels: [
        this.t('label.vehicle', 'Vehicle'),
        this.t('label.handler', 'Handler'),
        this.t('label.equipment', 'Equipment'),
        this.t('label.goodsAndServices', 'Goods & Services')
      ],
      datasets: [
        {
          data: [
            this.bidData.byType.VEHICLE.total,
            this.bidData.byType.HANDLER.total,
            this.bidData.byType.EQUIPMENT.total,
            this.bidData.byType.GOODS_AND_SERVICES.total
          ],
          backgroundColor: [
            '#fb923c', // Orange for Vehicle
            '#3b82f6', // Blue for Handler
            '#06b6d4', // Cyan for Equipment
            '#ef4444'  // Red for Goods & Services
          ],
          borderColor: [
            '#ea580c',
            '#1d4ed8',
            '#0891b2',
            '#dc2626'
          ],
          borderWidth: 2
        }
      ]
    };

    this.chartOptions = {
      cutout: '60%',
      responsive: true,
      maintainAspectRatio: false,
      circumference: 360,
      rotation: 0,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: textColor,
            padding: 10,
            font: {
              size: 12,
              weight: '500'
            }
          }
        },
        tooltip: {
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          titleColor: '#fff',
          bodyColor: '#fff',
          padding: 10,
          displayColors: true,
          callbacks: {
            label: (context: any) => {
              const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
              const percentage = ((context.parsed / total) * 100).toFixed(1);
              return `${context.label}: ${context.parsed} (${percentage}%)`;
            }
          }
        }
      }
    };
  }

  // Toggle between Semi (180°) and Full (360°) view
  toggleChartView() {
    if (!this.bidTypeChart) return;

    if (this.bidTypeChart.chart.options.circumference === 360) {
      this.bidTypeChart.chart.options.circumference = 180;
      this.bidTypeChart.chart.options.rotation = -90;
      this.isChartFullView = false;
    } else {
      this.bidTypeChart.chart.options.circumference = 360;
      this.bidTypeChart.chart.options.rotation = 0;
      this.isChartFullView = true;
    }

    this.bidTypeChart.chart.update();
  }

  // Navigation Methods
  goToBidPending() {
    this.router.navigate(['/procurement/bidPending']);
  }

  goToBidCompleted() {
    this.router.navigate(['/procurement/bidCompleted']);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}