import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterListComponent } from '@/shared/master-list.component';
import { UtilityService } from '@/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ProcurementService } from '../procurement.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-vendor-team',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './vendor-team.component.html',
  styleUrl: './vendor-team.component.scss'
})
export class VendorTeamComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  // ─── Table State ──────────────────────────────────────────────────────────────
  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = {
    page: 1,
    limit: 25,
    search: '',
    sortBy: '',
    sortOrder: ''
  };

  // ─── Module / Component ───────────────────────────────────────────────────────
  moduleName = '';
  componentName = '';

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;

  // ─── Grid Config ──────────────────────────────────────────────────────────────
  columnDefs: any[] = [];
  defaultColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true,
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    },
  };

  exportFn = (payload: any) => {
    return this.procurementService.getTeam(this.buildPayload(payload));
  };

  constructor(
    private route: ActivatedRoute,
    private utilityService: UtilityService,
    private commonFunctionService: CommonFunctionService,
    private procurementService: ProcurementService,
    private roleManagementService: RoleManagementService,
    private router: Router,
    private confirmationService: ConfirmationService
  ) { }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });

    this.setToolbarPermissions();
    this.getData(this.lastPayload);
  }

  setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(
      this.moduleName,
      this.componentName
    );
    this.showView = permissions.includes('read');
    this.showAdd = permissions.includes('write');
    this.showEdit = permissions.includes('write');
    this.showDelete = permissions.includes('delete');
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  getData(payload: any): void {
    this.procurementService.getTeam(this.buildPayload()).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      },
      error: (err) => {
        console.error('Error fetching team data:', err);
        this.utilityService.showError('Error fetching team data.');
      },
    });
  }

  buildPayload(extra = {}): any {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        attachments: true,
        role: { select: { nameCode: true } },
        vendor: { select: { id: true, nameCode: true } }
      },
      ...extra,
    };
  }

  addData(): void {
    this.router.navigate(['/procurement/vendor-team-form'], {
      queryParams: {
        mode: 'add',
        returnUrl: this.router.url
      }
    });
  }

  editData(row: any): void {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }

    const selected = Array.isArray(row) ? row[0] : row;

    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }

    this.router.navigate(['/procurement/vendor-team-form'], {
      state: { row: selected }
    });
  }

  viewData(row: any): void {
    if (!row) {
      this.procurementService.getTeam(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      }); return;
    }

    const selected = Array.isArray(row) ? row[0] : row;

    this.router.navigate(['/procurement/vendor-team-form'], {
      state: {
        row: selected,
        viewOnly: true
      }
    });
  }

  confirmDelete(ids: string | string[]): void {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.')
      );
      return;
    }

    this.confirmationService.confirm({
      message: this.t(
        'dialogs.confirmDeleteRecords',
        'Are you sure you want to delete {count} record(s)?',
        { count: idArray.length }
      ),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.procurementService.deleteTeam(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }
}
