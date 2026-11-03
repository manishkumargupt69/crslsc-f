import { Component, ChangeDetectionStrategy, ChangeDetectorRef, inject, OnInit, OnDestroy, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, forkJoin, of } from 'rxjs';
import { takeUntil, map, catchError } from 'rxjs/operators';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import type { ColDef } from 'ag-grid-community';
import { MasterListComponent } from '@/shared/master-list.component';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { StandardTempService } from './standard-temp.service';

@Component({
  selector: 'app-standard-temp',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ConfirmationService],
  imports: [CommonModule, MasterListComponent, ConfirmDialogModule],
  templateUrl: './standard-temp.component.html',
  styleUrl: './standard-temp.component.scss'
})
export class StandardTempComponent implements OnInit, OnDestroy {
  private readonly standardTempService = inject(StandardTempService);
  private readonly roleManagementService = inject(RoleManagementService);
  private readonly translationService = inject(TranslationService);
  private readonly utilityService = inject(UtilityService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly cdr = inject(ChangeDetectorRef);

  private readonly destroy$ = new Subject<void>();
  readonly t = this.translationService.translate.bind(this.translationService);

  @Output() edit = new EventEmitter<any>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'status', sortOrder: 'asc' };

  // Explicit configuration: only allow edit, no add/delete/view
  showAdd = false;
  showEdit = true;
  showDelete = false;
  showView = false;
  selectedRows: any[] = [];
  isResubmitting = false;

  moduleName = '';
  componentName = '';

  columnDefs: ColDef[] = [];
  defaultColDef: ColDef = {
    resizable: true,
    editable: true,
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
    return this.standardTempService.getStandardTempList(finalPayload);
  };

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
      this.setToolbarPermissions();
    });

    this.getData(this.lastPayload);
  }

  setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    // Explicit constraint: Only allow edit, never add or delete
    this.showAdd = false;
    this.showDelete = false;
    this.showView = false;
    this.showEdit = permissions.length === 0 || permissions.includes('write') || permissions.includes('update');
    this.cdr.markForCheck();
  }

  buildPayload(extra: Record<string, any> = {}): Record<string, any> {
    const searchParam = this.lastPayload.search
      ? typeof this.lastPayload.search === 'string'
        ? { name: this.lastPayload.search }
        : this.lastPayload.search
      : undefined;

    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(searchParam ? { search: searchParam } : {}),
      sortBy: this.lastPayload.sortBy || 'status',
      sortOrder: this.lastPayload.sortOrder || 'asc',
      ...(this.lastPayload.filters ? { filters: this.lastPayload.filters } : {}),
      ...extra
    };
  }

  getData(payload: any): void {
    const finalPayload = this.buildPayload(payload);
    this.standardTempService.saveSearchPayload(finalPayload);
    this.standardTempService
      .getStandardTempList(finalPayload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.rowData = response?.data?.data || response?.data || [];
          this.totalItems = response?.data?.totalRecords || response?.data?.count || (Array.isArray(response?.data) ? response.data.length : 0);
          this.cdr.markForCheck();
        },
        error: () => {
          this.rowData = [];
          this.totalItems = 0;
          this.cdr.markForCheck();
        }
      });
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  async editData(row: any): Promise<void> {
    if (!row) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToEdit', 'Please select a row to edit.')
      );
      return;
    }

    const selected = Array.isArray(row) ? row[0] : row;
    if (selected?.clientId && !this.commonFunctionService.canEditByClientId(selected.clientId)) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }

    this.edit.emit(selected);

    const selectedIndex = this.rowData.findIndex(r => r.id === selected?.id);
    const currentIndex = selectedIndex >= 0 ? selectedIndex : 0;
    const currentPage = this.lastPayload?.page || 1;

    this.standardTempService.setNavigationContext(
      this.rowData,
      currentIndex,
      this.lastPayload,
      this.totalItems,
      currentPage
    );

    this.router.navigate(['/standard/standard-temp', selected?.id], {
      info: {
        master: 'standardTemp',
        id: selected?.id,
        initialValue: selected,
        returnUrl: this.router.url
      },
      state: {
        recordData: selected,
        recordList: this.rowData,
        currentIndex,
        searchPayload: this.lastPayload,
        totalRecords: this.totalItems,
        currentPage
      }
    }).catch(() => {
      // Safe fallback if route is not registered yet
    });
  }

  onSelectionChange(selection: any): void {
    if (Array.isArray(selection)) {
      this.selectedRows = selection;
    } else if (selection) {
      this.selectedRows = [selection];
    } else {
      this.selectedRows = [];
    }
    this.cdr.markForCheck();
  }

  onResubmitSelected(row?: any): void {
    let rowsToResubmit: any[] = [];
    if (row && typeof row === 'object') {
      rowsToResubmit = Array.isArray(row) ? row : [row];
    } else if (this.selectedRows.length > 0) {
      rowsToResubmit = this.selectedRows;
    }

    if (rowsToResubmit.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectRowToResubmit', 'Please select a row to resubmit.')
      );
      return;
    }

    // Permission check for all selected rows
    const unauthorized = rowsToResubmit.find(r => r?.clientId && !this.commonFunctionService.canEditByClientId(r.clientId));
    if (unauthorized) {
      this.utilityService.showWarn(
        this.t('errorMessages.notAllowedToEdit', 'You are not allowed to edit this record.')
      );
      return;
    }

    this.executeResubmitBatch(rowsToResubmit);
  }

  executeResubmitBatch(rows: any[]): void {
    this.isResubmitting = true;
    this.cdr.markForCheck();

    const requests = rows.map(r =>
      this.standardTempService.resubmitRecordWithExistingPayload(r).pipe(
        map(res => ({ success: true, id: r.id, res })),
        catchError(err => of({ success: false, id: r.id, err }))
      )
    );

    forkJoin(requests)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (results) => {
          this.isResubmitting = false;
          const successful = results.filter((r): r is { success: true; id: any; res: any } => r.success);
          const failed = results.filter((r): r is { success: false; id: any; err: any } => !r.success);

          if (failed.length === 0) {
            const msg = rows.length === 1
              ? (successful[0]?.res?.message || this.t('info.payloadResubmittedSuccess', 'Payload resubmitted successfully'))
              : this.t('info.batchResubmittedSuccess', 'All {count} records resubmitted successfully', { count: rows.length });
            this.utilityService.showSuccess(msg);
          } else if (successful.length === 0) {
            const firstErrMsg = failed[0]?.err?.error?.message || failed[0]?.err?.message || 'Failed to resubmit record(s)';
            this.utilityService.showError(firstErrMsg);
          } else {
            this.utilityService.showWarn(
              this.t('info.batchResubmittedPartial', '{successCount} records resubmitted successfully, {failCount} failed.', {
                successCount: successful.length,
                failCount: failed.length
              })
            );
          }

          // Refresh table data and reset selection
          this.getData(this.lastPayload);
          this.selectedRows = [];
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isResubmitting = false;
          this.utilityService.showError(err?.error?.message || 'Failed to resubmit record(s)');
          this.cdr.markForCheck();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
