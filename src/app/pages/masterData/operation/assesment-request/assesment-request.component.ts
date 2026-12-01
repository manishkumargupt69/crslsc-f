import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { MultiSelectModule } from 'primeng/multiselect';
import { ConfirmationService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { OperationService } from '../operation.service';
import { AssessmentAuditComponent } from './assessment-audit/assessment-audit.component';
import { AssignAuditorComponent } from './assign-auditor/assign-auditor.component';
import { AssessmentSummaryComponent } from './assessment-summary/assessment-summary.component';

@Component({
  selector: 'app-assesment-request',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    ButtonModule,
    MultiSelectModule,
    AssessmentAuditComponent,
    AssignAuditorComponent,
    AssessmentSummaryComponent
  ],
  templateUrl: './assesment-request.component.html',
  styleUrl: './assesment-request.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class AssesmentRequestComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private operationService = inject(OperationService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  auditDialogVisible = false;
  selectedAssessment: any = null;
  assignAuditorDialogVisible = false;
  selectedAssessmentForAssign: any = null;
  summaryDialogVisible = false;
  selectedAssessmentIdForSummary: string | null = null;
  assignedClientsDialogVisible = false;
  selectedAssignedClientIds: number[] = [];
  draftAssignedClientIds: number[] = [];
  assignedClients: Array<{ id: number; label: string }> = [];
  loadingAssignedClients = false;

  get isLspAssessor(): boolean {
    try {
      const raw = localStorage.getItem('selectedRole');
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      const role = typeof parsed === 'string' ? parsed : parsed?.role;
      return String(role || '').trim().toLowerCase() === 'lsp assessor';
    } catch {
      return String(localStorage.getItem('selectedRole') || '').trim().toLowerCase() === 'lsp assessor';
    }
  }

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  lastSelectedRows: any[] = [];
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  moduleName = '';
  componentName = '';
  columnDefs = [];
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
    const selectedIds = this.lastSelectedRows.map((r: any) => r?.id).filter(Boolean);
    const extraFilters = selectedIds.length > 0
      ? { filters: { id: { in: selectedIds } } }
      : {};
    const finalPayload = this.buildPayload({ ...payload, ...extraFilters });
    return this.operationService.getAssesmentRequest(finalPayload);
  };

  onSelectionChange(event: any) {
    this.lastSelectedRows = Array.isArray(event) ? event : [];
  }

  constructor(private route: ActivatedRoute) { }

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
    this.operationService.getAssesmentRequest(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  buildPayload(extra = {}) {
    const mergedFilters = {
      ...(this.lastPayload.filters || {}),
      ...(this.selectedAssignedClientIds.length > 0 ? { clientId: { in: this.selectedAssignedClientIds } } : {})
    };
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(Object.keys(mergedFilters).length > 0 ? { filters: mergedFilters } : {}),
      ...extra,
      include: {
        material: { select: { id: true, nameCode: true } },
        service: { select: { id: true, nameCode: true } },
        subService: { select: { id: true, name: true } },
        demandedBy: { select: { id: true, companyName: true } },
        assesmentOf: { select: { id: true, companyName: true } },
        domain: { select: { id: true, codeValue: true } },
        location: { select: { id: true, nameCode: true } },
        geoType: { select: { id: true, codeValue: true } },
        auditors: { include: { auditor: { select: { id: true, nameCode: true } } } }
      }
    };
  }

  async addData() {
    this.router.navigate(['/masterData/operation/assesment-request/assesment-request-form'], {
      info: {
        master: 'assesment-request',
        initialValue: {},
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.operationService.getAssesmentRequest(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.router.navigate(['/masterData/operation/assesment-request/assesment-request-form'], {
      queryParams: {
        id: selected.id
      },
      info: {
        master: 'assesment-request',
        initialValue: selected,
        returnUrl: this.router.url,
        viewOnly: true
      }
    });
  }

  async editData(row: any) {
    if (!row) {
      this.utilityService.showWarn(this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    // if (!this.commonfunctionservice.canEditByClientId(selected?.clientId)) {
    //   this.utilityService.showWarn(this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.'));
    //   return;
    // }
    this.router.navigate(['/masterData/operation/assesment-request/assesment-request-form'], {
      queryParams: {
        id: selected.id
      },
      info: {
        master: 'assesment-request',
        initialValue: selected,
        returnUrl: this.router.url
      }
    });
  }

  confirmDelete(item: string | any | any[]) {
    const idArray = Array.isArray(item)
      ? item.map((row: any) => row.id || row).filter((id: any) => !!id)
      : typeof item === 'string'
        ? [item]
        : item && typeof item === 'object' && item.id
          ? [item.id]
          : [];

    if (idArray.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecordToDelete', 'Please select at least one record to delete.'));
      return;
    }

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: idArray.length }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.operationService?.deleteAssesmentRequest(idArray)?.subscribe({
          next: () => {
            this.getData(this.lastPayload);
          }
        });
      },
    });
  }

  assignAuditor(row?: any): void {
    const target = row || (this.lastSelectedRows.length > 0 ? this.lastSelectedRows[0] : null);
    if (!target) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToAssign', 'Please select a row to assign.')
      );
      return;
    }
    const selected = Array.isArray(target) ? target[0] : target;
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToAssign', 'Please select a row to assign.')
      );
      return;
    }

    this.selectedAssessmentForAssign = selected;
    this.assignAuditorDialogVisible = true;
  }

  onAuditorAssigned(): void {
    this.getData(this.lastPayload);
  }

  openAuditDialog(row?: any): void {
    const selected = Array.isArray(row) ? row[0] : row;
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToAudit', 'Please select a row to audit.')
      );
      return;
    }

    this.selectedAssessment = selected;
    this.auditDialogVisible = true;
  }

  onAuditSaved(): void {
    this.getData(this.lastPayload);
  }

  openSummary(row?: any): void {
    const target = row || (this.lastSelectedRows.length > 0 ? this.lastSelectedRows[0] : null);
    const selected = Array.isArray(target) ? target[0] : target;
    if (!selected?.id) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToViewSummary', 'Please select a row to view summary.')
      );
      return;
    }

    this.selectedAssessmentIdForSummary = selected.id;
    this.summaryDialogVisible = true;
  }

  openAssignedClients(): void {
    this.draftAssignedClientIds = [...this.selectedAssignedClientIds];
    this.assignedClientsDialogVisible = true;
    this.loadingAssignedClients = true;
    this.operationService
      .getAssignedClients()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.loadingAssignedClients = false;
          const raw = res?.data?.data ?? res?.data ?? res;
          this.assignedClients = Array.isArray(raw)
            ? raw
              .map((item: any) => {
                const source = item?.client ?? item;
                const rawId = source?.clientId ?? item?.clientId;
                const id = rawId == null ? NaN : Number(rawId);
                if (Number.isNaN(id)) return null;
                const label =
                  source?.companyName ||
                  source?.nameCode ||
                  source?.name ||
                  item?.clientName ||
                  String(id);
                return { id, label: String(label) };
              })
              .filter((opt): opt is { id: number; label: string } => opt !== null)
            : [];
        },
        error: (err: any) => {
          this.loadingAssignedClients = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToLoadDetails', 'Failed to load details.')
          );
        }
      });
  }

  applyAssignedClientFilter(): void {
    this.reloadWithAssignedClients([...this.draftAssignedClientIds]);
  }

  clearAssignedClientFilter(): void {
    this.draftAssignedClientIds = [];
    this.reloadWithAssignedClients([]);
  }

  closeAssignedClientsDialog(): void {
    this.assignedClientsDialogVisible = false;
  }

  private reloadWithAssignedClients(clientIds: number[]): void {
    this.selectedAssignedClientIds = clientIds;
    this.assignedClientsDialogVisible = false;
    this.lastPayload = { ...this.lastPayload, page: 1 };
    this.getData(this.lastPayload);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
