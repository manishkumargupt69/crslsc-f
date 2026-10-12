import { TranslationService } from '@/core/i18n/translation.service';
import { Component, ViewEncapsulation, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { MasterFieldConfigService } from '@/shared/services/master-field-config.service';
import { Subject, takeUntil } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UploadService } from '../upload.service';

@Component({
  selector: 'app-bulk-upload',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule],
  templateUrl: './bulk-upload.component.html',
  styleUrl: './bulk-upload.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class BulkUploadComponent implements OnDestroy {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private uploadService = inject(UploadService);
  private formEvents = inject(MasterFormEventsService);
  private fieldConfigService = inject(MasterFieldConfigService);
  private roleManagementService = inject(RoleManagementService);
  private route = inject(ActivatedRoute);
  private destroy$ = new Subject<void>();
  private commonfunctionservice = inject(CommonFunctionService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private originalWindowOpen = window.open.bind(window);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  show1Button = false;
  moduleName = '';
  componentName = '';
  selectedRow: any = null;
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

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search ? { search: { name: this.lastPayload.search } } : {}),
      ...(this.lastPayload.sortBy ? { sortBy: this.lastPayload.sortBy } : { sortBy: 'createdAt' }),
      ...(this.lastPayload.sortOrder ? { sortOrder: this.lastPayload.sortOrder } : { sortOrder: 'desc' }),
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra,
      include: {
        module: { select: { componentName: true } },
        subModule: { select: { componentName: true } },
        component: { select: { componentName: true } },
        subComponent: { select: { componentName: true } },
        status: { select: { codeValue: true } },
        tempRow: { select: { id: true } }
      }
    };
  }

  exportFn = (payload: any) => {
    const finalPayload = this.buildPayload(payload);
    return this.uploadService.getBulkUpload(finalPayload);
  };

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
    // to prevent opening file download in new window
    window.open = ((url?: string | URL, target?: string, features?: string): Window | null => {
      const urlStr = typeof url === 'string' ? url : url?.toString() || '';
      const looksLikeFileName = /\.(xlsx?|csv|pdf|docx?|zip|png|jpe?g|txt|json)$/i.test(urlStr);
      if (looksLikeFileName) {
        return null;
      }
      return this.originalWindowOpen(url as any, target, features);
    }) as typeof window.open;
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
    this.show1Button = permissions.includes('write');
  }

  getData(payload: any) {
    this.uploadService.getBulkUpload(this.buildPayload()).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

  addData() {
    this.router.navigate(['upload/bulk-file-upload'], {
      queryParams: {
        mode: 'add',
        returnUrl: this.router.url
      }
    });
  }

  viewData(row: any) {
    if (!row) {
      this.uploadService.getBulkUpload(this.buildPayload()).subscribe(response => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || 0;
      });
      return;
    }
  }

  onSelectionChange(row: any) {
    this.selectedRow = Array.isArray(row) ? row[0] : row;
  }

  get isButton1Enabled(): boolean {
    return !!(this.selectedRow);
  }

  openValidRecordForm(row: any) {
    const selected = Array.isArray(row) ? row[0] : row;
    const tempId = selected?.tempRow?.id;

    if (!tempId) {
      this.utilityService.showWarn('Temp record not found.');
      return;
    }

    const payload = {
      filters: { tempRow: { id: tempId } },
      select: {
        status: { select: { codeValue: true } },
        tempRow: { select: { id: true, rawData: true } }
      }
    };

    this.uploadService.getBulkUpload(payload).subscribe({
      next: (response: any) => {
        const record = response?.data?.data?.[0];
        const rawData = record?.tempRow?.rawData || [];

        this.router.navigate(['/upload/bulk-file-upload/excel-data'], {
          state: {
            rawData,
            tempId,
            totalRecords: record?.totalRecords || 0,
            successCount: record?.successCount || 0,
            errorCount: record?.errorCount || 0
          }
        });
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || 'Failed');
      }
    });
  }

  onHyperLinkClicked(row: any) {
    const selected = Array.isArray(row) ? row[0] : row;
    const tempId = selected?.id;

    if (!tempId) {
      this.utilityService.showWarn('File not found.');
      return;
    }

    this.uploadService.downloadUploadFile(tempId).subscribe({
      next: (response: any) => {
        const responseUrl = response?.data?.signedUrl;

        if (!responseUrl) {
          this.utilityService.showError('Download failed: No file URL received');
          return;
        }

        const link = document.createElement('a');
        link.href = responseUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        this.utilityService.showSuccess('File downloaded successfully');
      },
      error: () => {
        this.utilityService.showError('Failed to download file');
      }
    });
  }

  ngOnDestroy(): void {
    window.open = this.originalWindowOpen;
    this.destroy$.next();
    this.destroy$.complete();
  }

}