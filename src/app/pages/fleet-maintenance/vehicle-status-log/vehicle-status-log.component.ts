import { Component, ViewEncapsulation, inject, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../app/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Subject, takeUntil } from 'rxjs';
import { FleetMaintenanceService } from '../fleet-maintenance.service';

@Component({
  selector: 'app-vehicle-status-log',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './vehicle-status-log.component.html',
  styleUrl: './vehicle-status-log.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class VehicleStatusLogComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private fleetMaintenanceService = inject(FleetMaintenanceService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  moduleName = '';
  componentName = '';
  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow' as const,
      checkboxes: true,
      headerCheckbox: true
    }
  };

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.fleetMaintenanceService.getVehicleStatusLog(finalPayload);
  };

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
      include: { vehicle: { select: { vehicleNumber: true, id: true } }, newStatus: { select: { codeValue: true, id: true } }, oldStatus: { select: { codeValue: true, id: true } }, trip: { select: { tripNumber: true, id: true } } }
    };
  }

  constructor(private route: ActivatedRoute) { }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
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
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  getData(payload: any) {
    this.fleetMaintenanceService.getVehicleStatusLog(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
