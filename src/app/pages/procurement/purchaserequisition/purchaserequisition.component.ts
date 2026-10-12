import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ProcurementService } from '../procurement.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { ApprovalHistoryConfig } from '@/shared/services/approval-history.service';
import { PR_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-purchaserequisition',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './purchaserequisition.component.html',
  styleUrl: './purchaserequisition.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class PurchaserequisitionComponent {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private process_Service = inject(ProcurementService);
  private formEvents = inject(MasterFormEventsService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly approvalHistoryConfig: ApprovalHistoryConfig = {
    endpoint: `${PR_ENDPOINTS.GET_DETAIL}/:id`,
    payload: { select: { approvals: true } },
    idResolver: (row: any) => row?.id,
  };

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  selectedRows: any[] = [];
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showAddRfq = true;
  enableAddRfq = true;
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
  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.process_Service.getPurchaseRequisition(finalPayload);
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

  buildPayload(extra: any = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      include: {
        department: { select: { nameCode: true } },
        priority: { select: { codeValue: true } },
        status: { select: { codeValue: true } },
        itemGroup: { select: { nameCode: true } },
        requiredBranch: {
          select: {
            nameCode: true
          }
        },
        prRfqLinks: {
          include: {
            rfq: { select: { rfqNumber: true } }
          }
        },
        prDetails: {
          include: {
            itemSubGroup: { select: { nameCode: true } },
            item: { select: { nameCode: true } },
            preferredVendor: { select: { nameCode: true } }
          }
        }
      },
      ...extra
    };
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
    this.process_Service.getPurchaseRequisition(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  viewData(row: any) {
    if (!row) {
      this.process_Service.getPurchaseRequisition(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/procurement/purchaserequisition/purchaserequisition-form'], {
      state: {
        info: {
          master: 'PR',
          initialValue: selected,
          returnUrl: this.router.url,
          viewOnly: true
        }
      }
    });
  }
  async addData() {
    this.router.navigate(['/procurement/purchaserequisition/purchaserequisition-form'], {
      state: {
        info: {
          master: 'PR',
          initialValue: {},
          returnUrl: this.router.url,
          options: { showSubmitButton: true }
        }
      }
    });
  }

  private isEditableStatus(row: any): { canEdit: boolean; status?: string } {
    const statusVal =
      row?.status?.codeValue ||
      (typeof row?.status === 'string' ? row.status : '') ||
      row?.statusName ||
      row?.statusCodeValue ||
      row?.status?.name ||
      '';
    const normalized = String(statusVal).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
    if (['submitted', 'approved', 'partially approved', 'rfq created'].includes(normalized)) {
      return { canEdit: false, status: String(statusVal).trim() };
    }
    return { canEdit: true };
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;

    const statusCheck = this.isEditableStatus(selected);
    if (!statusCheck.canEdit) {
      const displayStatus = statusCheck.status || 'This';
      const message = this.t(
        'errorMessages.cannotEditPRStatus',
        `${displayStatus} PR cannot be edited.`,
        { status: displayStatus }
      );
      this.utilityService.showWarn(message);
      return;
    }
    if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
      this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
      return;
    }
    this.router.navigate(['/procurement/purchaserequisition/purchaserequisition-form'], {
      state: {
        info: {
          master: 'PR',
          initialValue: selected,
          returnUrl: this.router.url,
          options: { showSubmitButton: true }
        }
      }
    });
  }

  confirmDelete(ids: string | string[]) {
    const idArray = Array.isArray(ids) ? ids : [ids];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.process_Service.deletePurchaseRequisition(idArray).subscribe({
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
  onAddRfq() {
    // if (!this.selectedRows || this.selectedRows.length !== 1) {
    //   this.utilityService.showSuccess('Please select exactly one row to create RFQ.');
    //   return;
    // }
    // const selected = this.selectedRows[0]||{};
    // if (selected?.status?.codeValue && !(selected?.status?.codeValue === 'Approved')) {
    //   this.utilityService.showSuccess('Only Approved PR can be used to create RFQ.');
    //   return;
    // } 
    this.router.navigate(['/procurement/prTable'], {
      state: {
        prRow: {},
        returnUrl: this.router.url
      }
    });
  }
  onSelectionChange(selectedRow: any) {
    this.selectedRows = selectedRow ? [selectedRow] : [];
    this.enableAddRfq = true || this.selectedRows.length === 1;
  }

}
