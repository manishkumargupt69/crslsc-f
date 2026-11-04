import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { DatePickerModule } from 'primeng/datepicker';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import { ProgressBarModule } from 'primeng/progressbar';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from '@/layout/service/utility.service';
import { environment } from 'src/environment/environment';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  SupportTicketAssigneeWorkload,
  SupportTicketDashboardData,
  SupportTicketDashboardRequest,
  SupportTicketDashboardService,
  SupportTicketRecentItem
} from './support-ticket-dashboard.service';
import { GlobalService } from '@/pages/masterData/global/global.service';
import { AdminService } from '@/pages/masterData/admin/admin.service';
import { OperationService } from '@/pages/masterData/operation/operation.service';
import { ProcessService } from '@/pages/masterData/operation/process-master/process.service';
import { SupportTicketService } from '@/pages/masterData/supportTicket/support-ticket.service';

interface DashboardMetricCard {
  label: string;
  value: number | string;
  helper: string;
  icon: string;
  accentClass: string;
}

interface SelectOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-support-ticket-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CardModule,
    ButtonModule,
    ChartModule,
    TableModule,
    TagModule,
    ProgressBarModule,
    SkeletonModule,
    TooltipModule,
    DropdownModule,
    MultiSelectModule,
    DatePickerModule,
    SelectButtonModule
  ],
  templateUrl: './support-ticket-dashboard.component.html',
  styleUrl: './support-ticket-dashboard.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class SupportTicketDashboardComponent implements OnInit {
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly dashboardService = inject(SupportTicketDashboardService);
  private readonly operationService = inject(OperationService);
  private readonly processService = inject(ProcessService);
  private readonly supportTicketService = inject(SupportTicketService);
  private readonly globalService = inject(GlobalService);
  private readonly adminService = inject(AdminService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly utilityService = inject(UtilityService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  readonly endpoints = {
    quickCode: 'quick/search-generalCode',
    user: 'user/search-user',
    application: 'applicationMaster/search-applicationMaster',
    subProcess: 'sub-Process/search-sub-Process',
    process: 'process/search-process',
    department: 'department/search-department'
  };

  get scopeOptions() {
    return [
      { label: this.t('label.self', 'Self'), value: 'SELF', icon: 'pi pi-user' },
      { label: this.t('label.team', 'Team'), value: 'TEAM', icon: 'pi pi-users' }
    ];
  }

  readonly filterForm = this.fb.group({
    scope: this.fb.nonNullable.control<'SELF' | 'TEAM'>('SELF'),
    applicationId: this.fb.control<string | null>(null),
    processId: this.fb.control<string | null>(null),
    subProcessId: this.fb.control<string | null>(null),
    departmentId: this.fb.control<string | null>(null),
    assignedToId: this.fb.control<string | null>(null),
    statusIds: this.fb.nonNullable.control<string[]>([]),
    priorityIds: this.fb.nonNullable.control<string[]>([]),
    dateFrom: this.fb.control<Date | null>(null),
    dateTo: this.fb.control<Date | null>(null)
  });

  dashboardData: SupportTicketDashboardData | null = null;
  metricCards: DashboardMetricCard[] = [];
  statusChartData: any;
  statusChartOptions: any;
  trendChartData: any;
  trendChartOptions: any;
  priorityChartData: any;
  priorityChartOptions: any;
  isLoading = true;
  showFilters = false;

  applicationOptions: SelectOption[] = [];
  processOptions: SelectOption[] = [];
  subProcessOptions: SelectOption[] = [];
  departmentOptions: SelectOption[] = [];
  userOptions: SelectOption[] = [];
  statusOptions: SelectOption[] = [];
  priorityOptions: SelectOption[] = [];

  ngOnInit(): void {
    this.loadFilterOptions();
    this.registerFilterDependencies();
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.isLoading = true;
    this.dashboardService.getDashboardSummary(this.buildRequestPayload()).subscribe({
      next: (data) => {
        this.dashboardData = data;
        this.filterForm.patchValue({ scope: data.scope?.selected || this.filterForm.controls.scope.value }, { emitEvent: false });
        this.metricCards = this.buildMetricCards(data);
        this.initializeCharts(data);
        this.isLoading = false;
      },
      error: (error) => {
        this.isLoading = false;
        this.utilityService.showError(error?.error?.message || this.t('errorMessages.failedToLoadDashboard', 'Failed to load ticket dashboard.'));
      }
    });
  }

  applyFilters(): void {
    this.loadDashboard();
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  resetFilters(): void {
    this.filterForm.reset({
      scope: 'SELF',
      applicationId: null,
      processId: null,
      subProcessId: null,
      departmentId: null,
      assignedToId: null,
      statusIds: [],
      priorityIds: [],
      dateFrom: null,
      dateTo: null
    });
    this.processOptions = [];
    this.subProcessOptions = [];
    this.loadDashboard();
  }

  onScopeChange(): void {
    this.loadDashboard();
  }

  openTicketList(): void {
    this.router.navigate(['/operations/ticket/support-ticket']);
  }

  getPrioritySeverity(priority: string): 'danger' | 'warn' | 'info' | 'success' | 'secondary' | 'contrast' {
    switch (priority) {
      case 'Critical':
        return 'danger';
      case 'High':
        return 'warn';
      case 'Medium':
        return 'info';
      case 'Low':
        return 'success';
      default:
        return 'secondary';
    }
  }

  getStatusSeverity(status: string): 'danger' | 'warn' | 'info' | 'success' | 'secondary' | 'contrast' {
    switch (status) {
      case 'Open':
        return 'warn';
      case 'In Progress':
        return 'info';
      case 'Resolved':
        return 'success';
      case 'Closed':
        return 'secondary';
      default:
        return 'contrast';
    }
  }

  getWorkloadStateClass(item: SupportTicketAssigneeWorkload): string {
    if (item.activeTickets >= 16) return 'overloaded';
    if (item.activeTickets >= 11) return 'balanced';
    return 'light';
  }

  trackTicket(_index: number, item: SupportTicketRecentItem): string {
    return item.ticketNumber;
  }

  onApplicationDropdownTypeahead(event: any): void {
    this.typeaheadOptions(this.endpoints.application, event?.filter, 'applicationName', { sortBy: 'applicationName', sortOrder: 'asc' }, (items) => {
      this.applicationOptions = items.map((s: any) => ({ value: s.id, label: s.applicationName }));
    });
  }

  onDepartmentDropdownTypeahead(event: any): void {
    this.typeaheadOptions(this.endpoints.department, event?.filter, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' }, (items) => {
      this.departmentOptions = items.map((s: any) => ({ value: s.id, label: s.nameCode }));
    });
  }

  onProcessDropdownTypeahead(event: any): void {
    const departmentId = this.filterForm.controls.departmentId.value;
    this.typeaheadOptions(
      this.endpoints.process,
      event?.filter,
      'nameCode',
      {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        ...(departmentId ? { filters: { departmentId: { equals: departmentId } } } : {})
      },
      (items) => {
        this.processOptions = items.map((s: any) => ({ value: s.id, label: s.nameCode }));
      }
    );
  }

  onSubProcessDropdownTypeahead(event: any): void {
    const processId = this.filterForm.controls.processId.value;
    this.typeaheadOptions(
      this.endpoints.subProcess,
      event?.filter,
      'nameCode',
      {
        sortBy: 'nameCode',
        sortOrder: 'asc',
        ...(processId ? { filters: { processId: { equals: processId } } } : {})
      },
      (items) => {
        this.subProcessOptions = items.map((s: any) => ({ value: s.id, label: s.nameCode }));
      }
    );
  }

  onUserDropdownTypeahead(event: any): void {
    this.typeaheadOptions(this.endpoints.user, event?.filter, 'nameCode', { sortBy: 'nameCode', sortOrder: 'asc' }, (items) => {
      this.userOptions = items.map((s: any) => ({ value: s.id, label: s.nameCode }));
    });
  }

  onStatusDropdownTypeahead(event: any): void {
    this.typeaheadOptions(
      this.endpoints.quickCode,
      event?.filter,
      'codeValue',
      { filters: { codeType: 'Status' }, sortBy: 'codeValue', sortOrder: 'asc' },
      (items) => {
        this.statusOptions = items.map((s: any) => ({ value: s.id, label: s.codeValue }));
      }
    );
  }

  onPriorityDropdownTypeahead(event: any): void {
    this.typeaheadOptions(
      this.endpoints.quickCode,
      event?.filter,
      'codeValue',
      { filters: { codeType: 'Priority' }, sortBy: 'codeValue', sortOrder: 'asc' },
      (items) => {
        this.priorityOptions = items.map((s: any) => ({ value: s.id, label: s.codeValue }));
      }
    );
  }

  private registerFilterDependencies(): void {
    this.filterForm.controls.departmentId.valueChanges.subscribe((departmentId) => {
      this.filterForm.patchValue({ processId: null, subProcessId: null }, { emitEvent: false });
      this.processOptions = [];
      this.subProcessOptions = [];
      if (departmentId) {
        this.loadProcessOptions(departmentId);
      }
    });

    this.filterForm.controls.processId.valueChanges.subscribe((processId) => {
      this.filterForm.patchValue({ subProcessId: null }, { emitEvent: false });
      this.subProcessOptions = [];
      if (processId) {
        this.loadSubProcessOptions(processId);
      }
    });
  }

  private buildRequestPayload(): SupportTicketDashboardRequest {
    const raw = this.filterForm.getRawValue();
    return {
      scope: raw.scope,
      filters: {
        applicationId: raw.applicationId || undefined,
        processId: raw.processId || undefined,
        subProcessId: raw.subProcessId || undefined,
        departmentId: raw.departmentId || undefined,
        assignedToId: raw.assignedToId || undefined,
        statusIds: raw.statusIds.length ? raw.statusIds : undefined,
        priorityIds: raw.priorityIds.length ? raw.priorityIds : undefined,
        dateFrom: raw.dateFrom ? raw.dateFrom.toISOString() : undefined,
        dateTo: raw.dateTo ? raw.dateTo.toISOString() : undefined
      }
    };
  }

  private loadFilterOptions(): void {
    this.supportTicketService.getApplication({ sortBy: 'applicationName', sortOrder: 'asc' }).subscribe((res: any) => {
      this.applicationOptions = (res?.data?.data || []).map((item: any) => ({ label: item.applicationName, value: item.id }));
    });

    this.globalService.getDepartment({ sortBy: 'nameCode', sortOrder: 'asc' }).subscribe((res: any) => {
      this.departmentOptions = (res?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id }));
    });

    this.adminService.getUser({ sortBy: 'nameCode', sortOrder: 'asc' }).subscribe((res: any) => {
      this.userOptions = (res?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id }));
    });

    this.globalService.getQuickCode({
      filters: { codeType: 'Status' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.statusOptions = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
    });

    this.globalService.getQuickCode({
      filters: { codeType: 'Priority' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.priorityOptions = (res?.data?.data || []).map((item: any) => ({ label: item.codeValue, value: item.id }));
    });
  }

  private loadProcessOptions(departmentId: string): void {
    this.operationService.getProcess({
      filters: { departmentId: { equals: departmentId } },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.processOptions = (res?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id }));
    });
  }

  private loadSubProcessOptions(processId: string): void {
    this.processService.getSubProcessForm({
      filters: { processId: { equals: processId } },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.subProcessOptions = (res?.data?.data || []).map((item: any) => ({ label: item.nameCode, value: item.id }));
    });
  }

  private typeaheadOptions(endpointPath: string, searchTerm: string, field: string, payload: any, assign: (items: any[]) => void): void {
    const endpoint = `${environment.baseUrls.api}${endpointPath}`;
    this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm ?? '', field, payload).subscribe((res: any) => {
      assign(res?.data?.data || []);
    });
  }

  private buildMetricCards(data: SupportTicketDashboardData): DashboardMetricCard[] {
    return [
      { label: this.t('label.totalTickets', 'Total Tickets'), value: data.summary.total, helper: `${data.summary.open + data.summary.inProgress} ${this.t('label.active', 'active')}`, icon: 'pi pi-ticket', accentClass: 'accent-total' },
      { label: this.t('label.withinSla', 'Within SLA'), value: `${data.summary.withinSlaRate}%`, helper: `${data.summary.breached} ${this.t('label.breached', 'breached')}`, icon: 'pi pi-shield', accentClass: 'accent-sla' },
      { label: this.t('label.avgResponse', 'Avg Response'), value: `${data.summary.avgFirstResponseMinutes} min`, helper: this.t('label.responseTime', 'Response time'), icon: 'pi pi-bolt', accentClass: 'accent-response' },
      { label: this.t('label.avgResolution', 'Avg Resolution'), value: `${data.summary.avgResolutionHours} hrs`, helper: `${data.summary.overdue} ${this.t('label.overdue', 'overdue')}`, icon: 'pi pi-check-circle', accentClass: 'accent-resolution' }
    ];
  }

  private initializeCharts(data: SupportTicketDashboardData): void {
    const documentStyle = getComputedStyle(document.documentElement);
    const textColor = documentStyle.getPropertyValue('--text-color');
    const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary');
    const surfaceBorder = documentStyle.getPropertyValue('--surface-border');

    this.statusChartData = {
      labels: data.statusBreakdown.map((item) => item.label),
      datasets: [
        {
          data: data.statusBreakdown.map((item) => item.count),
          backgroundColor: ['#f97316', '#3b82f6', '#22c55e', '#8b5cf6'],
          hoverBackgroundColor: ['#ea580c', '#2563eb', '#16a34a', '#7c3aed'],
          borderColor: '#ffffff',
          borderWidth: 2
        }
      ]
    };

    this.statusChartOptions = {
      cutout: '68%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: textColor,
            usePointStyle: true,
            boxWidth: 8,
            padding: 10
          }
        }
      }
    };

    this.priorityChartData = {
      labels: data.priorityBreakdown.map((item) => item.label),
      datasets: [
        {
          data: data.priorityBreakdown.map((item) => item.count),
          backgroundColor: ['#ef4444', '#f59e0b', '#0ea5e9', '#10b981'],
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 34
        }
      ]
    };

    this.priorityChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: { ticks: { color: textColorSecondary, font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: textColorSecondary, font: { size: 10 } }, grid: { color: surfaceBorder } }
      }
    };

    this.trendChartData = {
      labels: data.weeklyTrend.map((item) => item.label),
      datasets: [
        { label: this.t('label.created', 'Created'), data: data.weeklyTrend.map((item) => item.created), backgroundColor: '#06b6d4', borderRadius: 8, borderSkipped: false },
        { label: this.t('label.resolved', 'Resolved'), data: data.weeklyTrend.map((item) => item.resolved), backgroundColor: '#84cc16', borderRadius: 8, borderSkipped: false }
      ]
    };

    this.trendChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: textColor, usePointStyle: true, boxWidth: 8, padding: 10 }
        }
      },
      scales: {
        x: { ticks: { color: textColorSecondary, font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: textColorSecondary, font: { size: 10 } }, grid: { color: surfaceBorder } }
      }
    };
  }
}
