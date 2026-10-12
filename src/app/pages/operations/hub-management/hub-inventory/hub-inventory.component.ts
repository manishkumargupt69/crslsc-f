
// ...existing code...
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ButtonModule } from 'primeng/button';

import { MasterDataService } from '@/pages/booking-request/services/master-data.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { HubManagementService } from '../hub.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';



@Component({
  selector: 'app-hub-inventory',
  standalone: true,
  imports: [
    CommonModule,
      MasterListComponent,
      ButtonModule,
      TooltipModule,
      ConfirmDialogModule,
  ],
    providers: [ConfirmationService], // <-- Add this line
  templateUrl: './hub-inventory.component.html',
  styleUrls: ['./hub-inventory.component.scss']
})
export class HubInventoryComponent implements OnInit {
selectedRow: any = null;
 
  private config_Service = inject(ConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showConfirmBr = true;
  showView = true;

  
  // Service Jobs Dialog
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
  constructor(private route: ActivatedRoute ,  private masterDataService: MasterDataService, private hubService: HubManagementService) { }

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
  }

  getData(payload: any) {
    const apiPayload = {
      page: payload.page,
      limit: payload.limit,
      include: {
        "transactions": {
        "select": {
            "packageNumber": true ,  "weight": true, "volume": true , "scan": true, "activityType": true, "remarks": true, "damage": true, "damageRemarks": true } },
        "branch": { 
        "select": { "nameCode": true } },
        "nextLocation": { 
        "select": { "nameCode": true } }
      },
      ...(payload.search ? { search: { name: payload.search } } : {}),
      ...(payload.sortBy ? { sortBy: payload.sortBy } : {}),
      ...(payload.sortOrder ? { sortOrder: payload.sortOrder } : {}),
      ...(payload.filters ? { filters: payload.filters } : {}),
    };
    this.hubService.geteligibleCnList(apiPayload).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }


  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
