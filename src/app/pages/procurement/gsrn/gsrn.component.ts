import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ProcurementService } from '../procurement.service';
import { GSRN_ENDPOINTS } from '@/apiEndPoint';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-gsrn',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './gsrn.component.html',
  styleUrl: './gsrn.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class GsrnComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private process_Service = inject(ProcurementService);
  private formEvents = inject(MasterFormEventsService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  selectedRows: any[] = [];
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showAddRfq = true;
  enableAddRfq = false;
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
  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${GSRN_ENDPOINTS.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.process_Service.getGsrn(finalPayload);
  };
  constructor(private route: ActivatedRoute) { }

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
    this.showAddRfq = permissions.includes('write');
  }

  getData(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    const apiPayload = this.buildPayload();
    this.process_Service.getGsrn(apiPayload).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }
  buildPayload(extra: any = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : {}),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : {}),
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        gsrnLot: {
          include: {
            item: { select: { nameCode: true } },
          }
        },
        status: { select: { codeValue: true } },
        gsrnSerial: {
          include: {
            item: { select: { nameCode: true } }
          }
        },
        gsrnDetails: {
          include: {
            item: { select: { nameCode: true } },
            itemStatus: { select: { status: true, id: true, code: true } },
            itemSubGroup: { select: { nameCode: true } },
            invStatus: { select: { nameCode: true } },
          }
        },
        vendor: { select: { nameCode: true } },
        itemNature: { select: { codeValue: true } },
        branch: { select: { nameCode: true } },
        store: { select: { storeName: true } },
        gsrnBasis: { select: { codeValue: true } },
        po: { select: { poNumber: true } },
        itemGroup: { select: { nameCode: true } },
      },
      ...extra
    };
  }

  viewData(row: any) {
    if (!row) {
      this.process_Service.getGsrn(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/procurement/gsrn/gsrn-form'], {
      state: {
        info: {
          master: 'gsrn',
          initialValue: selected,
          returnUrl: this.router.url,
          viewOnly: true
        }
      }
    });
  }
  async addData() {
    this.router.navigate(['/procurement/gsrn/gsrn-form'], {
      state: {
        info: {
          master: 'gsrn',
          initialValue: null,
          returnUrl: this.router.url
        }
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    // Before navigating, resolve your options:
    const selected = Array.isArray(row) ? row[0] : row;
    const statusCode = selected?.status?.codeValue || selected?.codeValue || (typeof selected?.status === 'string' ? selected?.status : '');
    if (statusCode === 'Approved') {
      this.utilityService.showWarn(this.t('errorMessages.cannotEditApprovedGsrn', 'You cannot edit this GSRN because it is already approved.'));
      return;
    }
    if (statusCode === 'Submitted' || selected?.submit === true) {
      this.utilityService.showWarn(this.t('errorMessages.cannotEditAlreadySubmitted', "You can't edit this form because it has already been submitted."));
      return;
    }
    this.router.navigate(['/procurement/gsrn/gsrn-form'], {
      state: {
        info: {
          master: 'gsrn',
          initialValue: selected,
          returnUrl: this.router.url
        }
      }
    });
  }

  confirmDelete(ids: string | string[]) {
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
        this.process_Service.deleteGsrn(idArray).subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
