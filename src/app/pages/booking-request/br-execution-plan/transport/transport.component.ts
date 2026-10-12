import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil, Observable, filter } from 'rxjs';
import { CommonModule } from '@angular/common';
import { MasterListComponent } from '@/shared/master-list.component';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import type { ColDef } from 'ag-grid-community';
import { UtilityService } from '@/layout/service/utility.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterDataService } from '../../services/master-data.service';
import { BookingService } from '../../services/booking.service';
import { ServiceJobsDialogComponent } from '@/shared/components/service-jobs-dialog/service-jobs-dialog.component';

@Component({
  selector: 'app-transport',
  imports: [
    CommonModule,
    MasterListComponent,
    ButtonModule,
    TooltipModule,
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './transport.component.html',
  styleUrl: './transport.component.scss'
})
export class TransportComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private config_Service = inject(ConfigService);
  private bookingService = inject(BookingService);
  private roleManagementService = inject(RoleManagementService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showInProgress = false;
  showComplete = false;
  // Service Jobs Dialog
  serviceJobsDialogVisible = false;
  moduleName = '';
  componentName = '';
  columnDefs = []
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => this.config_Service.getJob(payload);
  constructor(private route: ActivatedRoute, private masterDataService: MasterDataService,) { }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();

  }

  inpProgressJob(row: any) {
    if (!row || !row.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectValidJobInProgress', 'Please select a valid job to In Progress.'));
      return;
    }
    this.bookingService.inprogressBookingJob(row).subscribe(response => {
      this.utilityService.showSuccess( response?.message || 'Job marked as In Progress successfully.');
      this.onTablePayload({});
    });
  }

  completeJob(row: any) {
    if (!row || !row.id) {
      this.utilityService.showWarn(this.t('errorMessages.selectValidJobComplete', 'Please select a valid job to complete.'));
      return;
    }
    this.bookingService.completeBookingJob(row).subscribe(response => {
      this.utilityService.showSuccess( response?.message || 'Job completed successfully.');
      this.onTablePayload({});
    });
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }
  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
    this.showInProgress = permissions.includes('write');
    this.showComplete = permissions.includes('write');
  }

  getData(payload: any) {
    const apiPayload = {
      page: payload.page,
      limit: payload.limit,
      ...(payload.search ? { search: { name: payload.search } } : {}),
      ...(payload.sortBy ? { sortBy: payload.sortBy } : {}),
      ...(payload.sortOrder ? { sortOrder: payload.sortOrder } : {}),
      ...(payload.filters ? { filters: payload.filters } : {}),
      filters: { jobType: 'TRANSPORT' }
    };
    this.bookingService.getAllBookingExecutionPlan(apiPayload).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

}


