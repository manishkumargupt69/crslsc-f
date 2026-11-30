import { Component, ViewEncapsulation, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '../../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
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
    MasterListComponent,
    ConfirmDialogModule,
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
  private formEvents = inject(MasterFormEventsService);
  private configService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  auditDialogVisible = false;
  selectedAssessment: any = null;
  assignAuditorDialogVisible = false;
  selectedAssessmentForAssign: any = null;
  summaryDialogVisible = false;
  selectedAssessmentIdForSummary: string | null = null;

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
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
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
        auditors: { include: { auditor: { select: { id: true, nameCode: true } } } },
        parameters: {
          include: {
            mainParameter: { select: { codeValue: true } },
            parameterType: { select: { codeValue: true } },
            domain: { select: { codeValue: true } },
            apiSource: { select: { codeValue: true } },
            country: { select: { nameCode: true } },
            state: { select: { nameCode: true } },
            responseType: { select: { codeValue: true } },
            service: { select: { nameCode: true } },
            subService: { select: { name: true } },
            overallGroupingValue: { select: { codeValue: true } },
            specialCommodityValue: { select: { codeValue: true } },
            productCategory: { select: { codeValue: true } }
          }
        }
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

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

}
