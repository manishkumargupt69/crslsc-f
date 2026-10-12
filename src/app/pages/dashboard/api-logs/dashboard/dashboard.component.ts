import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { DatePickerModule } from 'primeng/datepicker';
import { DropdownModule } from 'primeng/dropdown';
import { SkeletonModule } from 'primeng/skeleton';
import { AuthService } from '@/pages/auth/auth.service';
import { TranslationService } from '@/core/i18n/translation.service';
import {
    ApiExecutionLogRow,
    ApiExecutionLogSearchPayload,
    ApiLogApiOption,
    ApiLogClientOption,
    ApiLogDashboardData,
    ApiLogFilterPayload,
    ApiLogService,
    ApiLogSummaryCard
} from '../api-log.service';

// Flat row for the API table list
export interface ApiTableRow {
    id: string;
    category: string;
    moduleCode: string;
    apiName: string;
    path: string;
    method: string;
    apiType: string;
    isActive: boolean;
}

@Component({
    selector: 'app-api-logs-dashboard',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, CardModule, ButtonModule, ChartModule, SkeletonModule, DropdownModule, DatePickerModule],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.scss',
    encapsulation: ViewEncapsulation.None
})
export class ApiLogsDashboardComponent implements OnInit {
    private readonly fb = inject(FormBuilder);
    private readonly apiLogService = inject(ApiLogService);
    private readonly authService = inject(AuthService);
    readonly translationService = inject(TranslationService);
    readonly t = this.translationService.translate.bind(this.translationService);

    readonly filterForm = this.fb.group({
        fromDate: this.fb.control<Date | null>(this.getDefaultFromDate()),
        toDate: this.fb.control<Date | null>(new Date()),
        apiId: this.fb.control<string | null>(null),
        statusCode: this.fb.control<number | null>(null),
        clientId: this.fb.control<number | null>(null)
    });

    dashboardData: ApiLogDashboardData | null = null;
    isLoading = true;
    showFilters = false;
    isSuperAdmin = false;
    currentClientId: number | null = null;

    clientOptions: ApiLogClientOption[] = [];
    apiOptions: ApiLogApiOption[] = [];
    statusOptions: { label: string; value: number }[] = [];

    // API list (flat rows for the table)
    flatApiList: ApiTableRow[] = [];
    totalApiCount = 0;
    showApiList = true; // shown by default

    // Execution log list (for Total Hits / Total Errors clicks)
    executionLogs: ApiExecutionLogRow[] = [];
    showExecutionLogList = false;
    executionLogMode: 'ALL' | 'FAILED' = 'ALL';
    isExecutionLogLoading = false;

    hitsTrendData: any;
    hitsTrendOptions: any;
    statusChartData: any;
    statusChartOptions: any;
    endpointChartData: any;
    endpointChartOptions: any;
    topClientChartData: any;
    topClientChartOptions: any;

    ngOnInit(): void {
        this.resolveUserMode();
        this.loadStaticOptions();
        this.loadFilterOptions();
        this.loadDashboard();
    }

    loadDashboard(): void {
        this.isLoading = true;

        this.apiLogService.getDashboardData(this.buildPayload()).subscribe({
            next: (response) => {
                this.dashboardData = response;
                this.initializeCharts(response);
                this.isLoading = false;
                if (this.showExecutionLogList) {
                    this.loadExecutionLogs();
                }
            },
            error: () => {
                this.dashboardData = null;
                this.isLoading = false;
            }
        });
    }

    applyFilters(): void {
        this.loadDashboard();
    }

    resetFilters(): void {
        this.filterForm.patchValue({
            fromDate: this.getDefaultFromDate(),
            toDate: new Date(),
            apiId: null,
            statusCode: null,
            clientId: this.isSuperAdmin ? null : this.currentClientId
        });
        this.loadDashboard();
    }

    toggleFilters(): void {
        this.showFilters = !this.showFilters;
    }

    toggleApiList(): void {
        this.showApiList = !this.showApiList;
    }

    onSummaryCardClick(metric: ApiLogSummaryCard): void {
        if (metric.key === 'TOTAL_HITS') {
            this.toggleExecutionLogList('ALL');
        } else if (metric.key === 'TOTAL_ERRORS') {
            this.toggleExecutionLogList('FAILED');
        }
    }

    isExecutionLogCard(metric: ApiLogSummaryCard): boolean {
        return metric.key === 'TOTAL_HITS' || metric.key === 'TOTAL_ERRORS';
    }

    isExecutionLogCardActive(metric: ApiLogSummaryCard): boolean {
        if (!this.showExecutionLogList) return false;
        if (metric.key === 'TOTAL_HITS') return this.executionLogMode === 'ALL';
        if (metric.key === 'TOTAL_ERRORS') return this.executionLogMode === 'FAILED';
        return false;
    }

    onTopClientSelect(item: { label: string }): void {
        if (!this.isSuperAdmin) return;

        const client = this.clientOptions.find((c) => c.clientName === item.label);
        if (!client) return;

        this.filterForm.patchValue({ clientId: client.clientId });
        this.loadDashboard();
    }

    private resolveUserMode(): void {
        const userData = this.authService.getUserData();

        const role = userData?.role || userData?.userRole;
        this.isSuperAdmin = role === 'SUPERADMIN';

        const clientId = Number(userData?.clientId ?? localStorage.getItem('selectCompanyId'));
        this.currentClientId = Number.isNaN(clientId) ? null : clientId;

        if (!this.isSuperAdmin && this.currentClientId) {
            this.filterForm.patchValue({ clientId: this.currentClientId });
        }
    }

    private loadFilterOptions(): void {
        forkJoin({
            clients: this.apiLogService.getClientsList(),
            apis: this.apiLogService.getApiOptions()
        }).subscribe(({ clients, apis }) => {
            this.clientOptions = clients;
            this.apiOptions = apis;

            // Build flat API list from the raw modules returned by getApiModules()
            this.loadApiList();
        });
    }

    /**
     * Load the full module list (same endpoint as dropdown) and flatten all
     * nested apis into table rows.
     */
    private loadApiList(): void {
        this.apiLogService.getApiModules().subscribe({
            next: (modules) => {
                const rows: ApiTableRow[] = [];

                modules.forEach((mod) => {
                    const category = mod.category || mod.moduleCode || '';
                    (mod.apis ?? []).forEach((api: any) => {
                        if (!api?.id) return;
                        rows.push({
                            id:         api.id,
                            category,
                            moduleCode: mod.moduleCode || '',
                            apiName:    api.apiName || api.apiCode || api.id,
                            path:       api.path || api.fullUrl || '',
                            method:     api.method || 'POST',
                            apiType:    api.apiType || '',
                            isActive:   api.isActive ?? true
                        });
                    });
                });

                this.flatApiList = rows;
                this.totalApiCount = rows.length;
            },
            error: () => {
                this.flatApiList = [];
                this.totalApiCount = this.apiOptions.length; // fallback to dropdown count
            }
        });
    }

    private loadStaticOptions(): void {
        this.statusOptions = this.apiLogService.getStatusOptions().map((item) => ({
            label: String(item),
            value: item
        }));
    }

    private buildPayload(): ApiLogFilterPayload {
        const raw = this.filterForm.getRawValue();
        const clientId = raw.clientId ?? (!this.isSuperAdmin ? this.currentClientId : null);
        const payload: ApiLogFilterPayload = {
            mode: this.isSuperAdmin ? 'GLOBAL' : 'CLIENT',
            fromDate: this.formatDate(raw.fromDate ?? this.getDefaultFromDate(), false),
            toDate: this.formatDate(raw.toDate ?? new Date(), true)
        };

        if (raw.apiId) payload.apiId = raw.apiId;
        if (raw.statusCode) payload.statusCode = raw.statusCode;
        if (clientId) payload.clientId = clientId;

        return payload;
    }

    private initializeCharts(data: ApiLogDashboardData): void {
        const style = getComputedStyle(document.documentElement);
        const textColor = style.getPropertyValue('--text-color');
        const textColorSecondary = style.getPropertyValue('--text-color-secondary');
        const surfaceBorder = style.getPropertyValue('--surface-border');

        const sharedAxisOptions = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { ticks: { color: textColorSecondary }, grid: { display: false } },
                y: { ticks: { color: textColorSecondary }, grid: { color: surfaceBorder } }
            }
        };

        this.hitsTrendData = {
            labels: data.hitsTrend.map((d) => d.label),
            datasets: [{ label: this.t('label.hits', 'Hits'), data: data.hitsTrend.map((d) => d.value), backgroundColor: '#2563eb', borderRadius: 8 }]
        };

        this.statusChartData = {
            labels: data.statusChart.map((d) => d.label),
            datasets: [{ data: data.statusChart.map((d) => d.value), backgroundColor: ['#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#f97316'] }]
        };

        this.endpointChartData = {
            labels: data.endpointChart.map((d) => d.label),
            datasets: [{ label: this.t('label.hits', 'Hits'), data: data.endpointChart.map((d) => d.value), backgroundColor: '#0f766e', borderRadius: 8 }]
        };

        this.topClientChartData = {
            labels: data.topClients.map((d) => d.label),
            datasets: [{ label: this.t('label.hits', 'Hits'), data: data.topClients.map((d) => d.value), backgroundColor: '#7c3aed', borderRadius: 8 }]
        };

        this.hitsTrendOptions = sharedAxisOptions;
        this.endpointChartOptions = sharedAxisOptions;
        this.topClientChartOptions = sharedAxisOptions;

        // Donut: aspectRatio keeps the chart from overflowing its container
        this.statusChartOptions = {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: 1.4,
            cutout: '68%',
            layout: {
                padding: { top: 2, bottom: 2, left: 2, right: 2 }
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: textColor,
                        usePointStyle: true,
                        pointStyleWidth: 6,
                        boxWidth: 6,
                        padding: 5,
                        font: { size: 9 }
                    }
                }
            }
        };
    }

    private getDefaultFromDate(): Date {
        const date = new Date();
        date.setDate(date.getDate() - 6);
        return date;
    }

    private formatDate(date: Date, endOfDay: boolean): string {
        const d = new Date(date);
        if (endOfDay) {
            d.setHours(23, 59, 59, 999);
        } else {
            d.setHours(0, 0, 0, 0);
        }
        return d.toISOString();
    }

    private toggleExecutionLogList(mode: 'ALL' | 'FAILED'): void {
        const isSame = this.showExecutionLogList && this.executionLogMode === mode;
        if (isSame) {
            this.showExecutionLogList = false;
            return;
        }

        this.executionLogMode = mode;
        this.showExecutionLogList = true;
        this.loadExecutionLogs();
    }

    private loadExecutionLogs(): void {
        this.isExecutionLogLoading = true;

        const payload = this.buildExecutionLogPayload();
        if (this.executionLogMode === 'FAILED') {
            payload.filters = payload.filters || {};
            payload.filters.status = 'FAILED';
        }

        this.apiLogService.searchApiExecutionLogs(payload).subscribe({
            next: (rows) => {
                this.executionLogs = rows;
                this.isExecutionLogLoading = false;
            },
            error: () => {
                this.executionLogs = [];
                this.isExecutionLogLoading = false;
            }
        });
    }

    private buildExecutionLogPayload(): ApiExecutionLogSearchPayload {
        return {};
    }
}
