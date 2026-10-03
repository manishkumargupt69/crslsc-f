import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { Subject, takeUntil } from 'rxjs';
import { ColDef } from 'ag-grid-community';
import { CODETYPE_ENDPOINTS, DOCUMENT_TYPE_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { RoleManagementService } from '@/core/services/role-management.service';
import { MasterListComponent } from '@/shared/components/master-list/master-list.component';
import { MasterListToolbarAction } from '@/shared/components/master-list/master-list.models';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-status-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MasterListComponent,
    DialogModule,
    ButtonModule,
    SelectModule,
    CheckboxModule,
    MultiSelectModule,
  ],
  templateUrl: './status-management.component.html',
  styleUrl: './status-management.component.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusManagementComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly configService = inject(ConfigService);
  private readonly apiClient = inject(ApiClientService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = true;
  showEdit = true;
  showDelete = true;
  showView = true;
  moduleName = '';
  componentName = '';
  documentStatus = true;

  readonly columnDefs: ColDef[] = [
    {
      field: 'docType',
      headerName: 'Document Type',
      minWidth: 200,
      flex: 1,
      valueGetter: (p: any) => p.data?.docType?.codeValue || p.data?.docTypeId || '',
    },
    {
      field: 'currentStatus',
      headerName: 'Current Status',
      minWidth: 180,
      flex: 1,
      valueGetter: (p: any) => p.data?.currentStatus?.codeValue || p.data?.currentStatusId || '',
    },
    {
      field: 'editAllowed',
      headerName: 'Edit Allowed',
      minWidth: 120,
      valueGetter: (p: any) => (p.data?.editAllowed ? 'Yes' : 'No'),
    },
    { field: 'createdBy', headerName: 'Created By', minWidth: 160 },
    { field: 'createdAt', headerName: 'Created At', minWidth: 160 },
  ];

  customActions: MasterListToolbarAction[] = [
    {
      id: 'docStatus',
      label: 'Document Status',
      icon: 'pi pi-file',
      severity: 'secondary',
      tooltip: 'Document Status',
    },
  ];

  onCustomActionClick(event: { action: MasterListToolbarAction; row: any }): void {
    if (event.action.id === 'docStatus') {
      this.openDoctypeStatus();
    }
  }

  showUpsertStatusDialog = false;
  readOnlyStatus = false;
  upsertStatusData = {
    id: null as string | null,
    docTypeId: null as string | null,
    currentStatusId: null as string | null,
    nextStatusIds: [] as string[],
    editAllowed: false,
  };

  showDocumentStatusDialog = false;
  documentStatusData = {
    statusType: null as string | null,
    docTypeId: null as string | null,
  };

  statusOptions: Array<{ label: string; value: string }> = [];
  documentOptions: Array<{ label: string; value: string }> = [];
  currentStatusOptions: Array<{ label: string; value: string }> = [];
  nextStatusOptions: Array<{ label: string; value: string }> = [];

  defaultColDef = {
    resizable: true,
    editable: false,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true,
    },
  };

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.configService.getStatus(finalPayload);
  };

  buildPayload(extra: Record<string, any> = {}): Record<string, any> {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
      include: {
        docType: { select: { codeValue: true } },
        currentStatus: { select: { codeValue: true } },
        nextStatusIds: {
          include: { nextStatus: { select: { codeValue: true, id: true } } },
        },
      },
    };
  }

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'Master';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });

    this.setToolbarPermissions();
    this.getData(this.lastPayload);
    this.loadDocumentOptions();
    this.loadStatusOptions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  setToolbarPermissions(): void {
    const perms = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = perms.read;
    this.showAdd = perms.write;
    this.showEdit = perms.write;
    this.showDelete = perms.delete;
  }

  getData(payload: any): void {
    this.configService
      .getStatus(this.buildPayload(payload))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.rowData = response?.data?.data || [];
          this.totalItems = response?.data?.totalRecords || 0;
          this.cdr.markForCheck();
        },
        error: () => {
          this.rowData = [];
          this.totalItems = 0;
          this.cdr.markForCheck();
        },
      });
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onPageChange(event: any): void {
    this.lastPayload.page = event.page;
    this.lastPayload.limit = event.pageSize;
    this.getData(this.lastPayload);
  }

  onSearch(term: string): void {
    this.lastPayload.search = term;
    this.lastPayload.page = 1;
    this.getData(this.lastPayload);
  }

  onRefresh(): void {
    this.getData(this.lastPayload);
  }

  loadStatusOptions(): void {
    this.apiClient
      .post<any>(CODETYPE_ENDPOINTS.GET_ALL, {
        filters: { key: { contains: 'Status' } },
        sortBy: 'key',
        sortOrder: 'asc',
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.statusOptions = (res?.data?.data || []).map((item: any) => ({
            label: item.key || item.codeType,
            value: item.key || item.codeType,
          }));
          this.cdr.markForCheck();
        },
      });
  }

  loadDocumentOptions(): void {
    this.apiClient
      .post<any>(DOCUMENT_TYPE_ENDPOINTS.GET_ALL, {
        page: 1,
        limit: 100,
        sortBy: 'codeValue',
        sortOrder: 'asc',
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.documentOptions = (res?.data?.data || []).map((item: any) => ({
            label: item.codeValue,
            value: item.id,
          }));
          this.cdr.markForCheck();
        },
      });
  }

  loadQuickCodeOptions(statusType: string): void {
    if (!statusType) return;
    this.apiClient
      .post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
        filters: { codeType: statusType },
        sortBy: 'codeValue',
        sortOrder: 'asc',
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const list = (res?.data?.data || []).map((item: any) => ({
            label: item.codeValue,
            value: item.id,
          }));
          this.currentStatusOptions = list;
          this.nextStatusOptions = list;
          this.cdr.markForCheck();
        },
      });
  }

  openDoctypeStatus(): void {
    this.showDocumentStatusDialog = true;
    this.documentStatusData = { statusType: null, docTypeId: null };
    this.cdr.markForCheck();
  }

  closeDocumentStatusDialog(): void {
    this.showDocumentStatusDialog = false;
    this.documentStatusData = { statusType: null, docTypeId: null };
    this.cdr.markForCheck();
  }

  submitDocumentStatus(): void {
    if (!this.documentStatusData.statusType || !this.documentStatusData.docTypeId) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: this.t('errorMessages.fillAllFields', 'Please fill in all fields.'),
      });
      return;
    }

    this.configService
      .addDocStatus(this.documentStatusData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: response?.message || 'Document status linked successfully',
          });
          this.closeDocumentStatusDialog();
          this.getData(this.lastPayload);
        },
        error: (err: any) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to link document status',
          });
        },
      });
  }

  addStatus(): void {
    this.readOnlyStatus = false;
    this.showUpsertStatusDialog = true;
    this.upsertStatusData = {
      id: null,
      docTypeId: null,
      currentStatusId: null,
      nextStatusIds: [],
      editAllowed: false,
    };
    this.cdr.markForCheck();
  }

  editStatus(row: any): void {
    if (!row) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a row to edit.',
      });
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    if (!this.commonFunctionService.canEditByClientId(selected?.clientId)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'You are not allowed to edit this record.',
      });
      return;
    }
    this.readOnlyStatus = false;
    this.showUpsertStatusDialog = true;
    this.upsertStatusData = {
      id: selected.id,
      docTypeId: selected.docTypeId,
      currentStatusId: selected.currentStatusId,
      nextStatusIds: (selected.nextStatusIds || []).map((item: any) => item.nextStatusId || item),
      editAllowed: selected.editAllowed ?? false,
    };
    if (selected.docType?.codeValue) {
      this.loadQuickCodeOptions(selected.docType.codeValue);
    }
    this.cdr.markForCheck();
  }

  viewStatus(row: any): void {
    if (!row) {
      this.getData(this.lastPayload);
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    this.readOnlyStatus = true;
    this.showUpsertStatusDialog = true;
    this.upsertStatusData = {
      id: selected.id,
      docTypeId: selected.docTypeId,
      currentStatusId: selected.currentStatusId,
      nextStatusIds: (selected.nextStatusIds || []).map((item: any) => item.nextStatusId || item),
      editAllowed: selected.editAllowed ?? false,
    };
    if (selected.docType?.codeValue) {
      this.loadQuickCodeOptions(selected.docType.codeValue);
    }
    this.cdr.markForCheck();
  }

  closeStatusDialog(): void {
    this.showUpsertStatusDialog = false;
    this.cdr.markForCheck();
  }

  onChangeDocumentType(event: any): void {
    this.upsertStatusData.docTypeId = event.value;
    this.upsertStatusData.currentStatusId = null;
    this.upsertStatusData.nextStatusIds = [];

    const doc = this.documentOptions.find((d) => d.value === event.value);
    if (doc) {
      this.loadQuickCodeOptions(doc.label);
    }
  }

  submitStatus(): void {
    if (!this.upsertStatusData.docTypeId || !this.upsertStatusData.currentStatusId) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please fill in all mandatory fields.',
      });
      return;
    }

    const payload = {
      docTypeId: this.upsertStatusData.docTypeId,
      currentStatusId: this.upsertStatusData.currentStatusId,
      nextStatusIds: this.upsertStatusData.nextStatusIds,
      editAllowed: this.upsertStatusData.editAllowed,
    };

    const request$ = this.upsertStatusData.id
      ? this.configService.updateStatus(this.upsertStatusData.id, payload)
      : this.configService.addStatus(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Status handler saved successfully',
        });
        this.closeStatusDialog();
        this.getData(this.lastPayload);
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to save status handler',
        });
      },
    });
  }

  confirmDelete(ids: string | string[]): void {
    const idArray = Array.isArray(ids) ? ids : [ids];
    if (idArray.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one record to delete.',
      });
      return;
    }
    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${idArray.length} status record(s)?`,
      header: 'Delete Confirmation',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.configService
          .deleteStatus(idArray)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Status record(s) deleted successfully',
              });
              this.getData(this.lastPayload);
            },
            error: (err: any) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.message || 'Failed to delete status record(s)',
              });
            },
          });
      },
    });
  }
}
