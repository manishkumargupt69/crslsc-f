import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject, forkJoin } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { MasterListComponent } from '@/shared/master-list.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { TripAdvanceRequestService } from '../trip-advance-request.service';
import { RoleManagementService } from '@/shared/services/role-management.service';

@Component({
  selector: 'app-disburse-advance-request-list',
  standalone: true,
  imports: [
    CommonModule,
    MasterListComponent,
    ConfirmDialogModule,
    DialogModule,
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    InputNumberModule,
    TextareaModule
  ],
  providers: [ConfirmationService],
  templateUrl: './disburse-advance-request-list.component.html'
})
export class DisburseAdvanceRequestListComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private utilityService = inject(UtilityService);
  private tripAdvanceRequestService = inject(TripAdvanceRequestService);
  private confirmationService = inject(ConfirmationService);
  private fb = inject(FormBuilder);
  private roleManagementService = inject(RoleManagementService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private destroy$ = new Subject<void>();

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };
  lastSelectedRows: any[] = [];
  showView = false;
  moduleName = '';
  componentName = '';
  showDisburse = false;
  showReject = false;
  showHappayDownload = false;
  showHappayUpload = false;
  showHsdDownload = false;
  showHsdUpload = false;

  isFuelAdvance = false;
  showDisburseDialog = false;
  isSubmitting = false;
  selectedAdvanceForDisburse: any = null;
  disburseForm!: FormGroup;

  get requestedLtr(): number {
    if (!this.selectedAdvanceForDisburse) return 0;
    return this.selectedAdvanceForDisburse.hsdLtr || 0;
  }

  get disbursedLtr(): number {
    if (!this.selectedAdvanceForDisburse) return 0;
    return this.selectedAdvanceForDisburse.givenDiesel || 0;
  }

  get balanceLtr(): number {
    if (!this.selectedAdvanceForDisburse) return 0;
    return this.selectedAdvanceForDisburse.balanceLitre || 0;
  }

  get requestedAmt(): number {
    if (!this.selectedAdvanceForDisburse) return 0;
    return this.selectedAdvanceForDisburse.advanceAmount || 0;
  }

  get disbursedAmt(): number {
    if (!this.selectedAdvanceForDisburse) return 0;
    return this.selectedAdvanceForDisburse.disburseAmount || 0;
  }

  get balanceAmt(): number {
    return this.requestedAmt - this.disbursedAmt;
  }

  columnDefs: any[] = [];

  defaultColDef = {
    flex: 1,
    minWidth: 150,
    resizable: true,
    sortable: true
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    },
    rowStyle: { color: '#ffffff' }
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

    this.disburseForm = this.fb.group({
      disburseAmount: [null],
      disburseLtr: [null],
      remarks: ['']
    });

    this.getData(this.lastPayload);
    this.setToolbarPermissions();
  }

  setToolbarPermissions() {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = permissions.includes('read');
    this.showDisburse = permissions.includes('write');
    this.showReject = permissions.includes('write');
    this.showHappayDownload = permissions.includes('read');
    this.showHappayUpload = permissions.includes('write');
    this.showHsdDownload = permissions.includes('read');
    this.showHsdUpload = permissions.includes('write');
  }

  private mapTripAdvanceRequests(list: any[]): any[] {
    return list.map((item: any) => {
      return {
        ...item,
        status: item.status?.codeValue || item.status || ''
      };
    });
  }

  getData(payload: any) {
    this.tripAdvanceRequestService.getTripAdvanceRequests(this.buildPayload()).subscribe(response => {
      this.rowData = this.mapTripAdvanceRequests(response?.data?.data || []);
      this.totalItems = response?.data?.totalRecords || 0;
      this.lastSelectedRows = []; // reset selections
    });
  }

  buildPayload(extra = {}) {
    return {
      page: this.lastPayload.page,
      limit: this.lastPayload.limit,
      ...(this.lastPayload.search
        ? { search: { name: this.lastPayload.search } }
        : {}),
      sortBy: this.lastPayload.sortBy || 'createdAt',
      sortOrder: this.lastPayload.sortOrder || 'desc',
      filters: {
        ...(this.lastPayload.filters || {}),
        status: {
          codeValue: {
            in: ['Submitted', 'Approved', 'Partially Disbursed']
          }
        }
      },
      include: {
        status: true
      },
      ...extra
    };
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  onSelectionChange(event: any) {
    this.lastSelectedRows = Array.isArray(event) ? event : (event ? [event] : []);
  }

  viewData(row: any) {
    if (!row || (Array.isArray(row) && row.length === 0)) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecord', 'Please select a record to view.'));
      return;
    }
    const selected = Array.isArray(row) ? row[0] : row;
    const advanceReqId = selected.tripAdvanceRequestId || selected.advanceRequestId || selected.advanceRequest?.id || selected.id;
    this.router.navigate(['/operations/fleet-operations/trip-advance-request/disburse-view'], {
      state: { row: { ...selected, id: advanceReqId }, viewMode: true }
    });
  }

  onDisburse(selectedRow: any) {
    if (!selectedRow || (Array.isArray(selectedRow) && selectedRow.length === 0)) return;

    const rows = Array.isArray(selectedRow) ? selectedRow : [selectedRow];
    if (rows.length > 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecord', 'Please select only one record to disburse.'));
      return;
    }

    const row = rows[0];
    const advanceRequestId = row.tripAdvanceRequestId || row.advanceRequestId || row.advanceRequest?.id || row.id;

    this.tripAdvanceRequestService.detailTripAdvance(advanceRequestId, {
      include: {
        advanceType: { include: { advanceType: true } },
        advancePurpose: true,
        hsdSource: true,
        status: true
      }
    }).subscribe({
      next: (res: any) => {
        let latestData = res?.data?.data || res?.data || {};
        if (Array.isArray(latestData)) {
          latestData = latestData[0] || {};
        }

        if (latestData && Object.keys(latestData).length > 0) {
          // Fall back to grid row values if the detail API returns 0 or null for calculated fields
          const givenDiesel = latestData.givenDiesel !== undefined && latestData.givenDiesel !== null && latestData.givenDiesel !== 0
            ? latestData.givenDiesel 
            : (row.givenDiesel || 0);

          const balanceLitre = latestData.balanceLitre !== undefined && latestData.balanceLitre !== null
            ? latestData.balanceLitre 
            : (row.balanceLitre !== undefined ? row.balanceLitre : 0);

          const disburseAmount = latestData.disburseAmount !== undefined && latestData.disburseAmount !== null && latestData.disburseAmount !== 0
            ? latestData.disburseAmount 
            : (row.disburseAmount || 0);

          const balanceAmount = latestData.balanceAmount !== undefined && latestData.balanceAmount !== null
            ? latestData.balanceAmount 
            : (row.balanceAmount !== undefined ? row.balanceAmount : 0);

          this.selectedAdvanceForDisburse = {
            ...row,
            ...latestData,
            givenDiesel,
            balanceLitre,
            disburseAmount,
            balanceAmount
          };

          const subAdvType = this.selectedAdvanceForDisburse.advancePurpose?.subAdvType || '';
          this.isFuelAdvance = subAdvType.toUpperCase() === 'HSD';

          this.disburseForm.get('remarks')?.setValue('');

          if (this.isFuelAdvance) {
            const balanceLtr = this.balanceLtr;

            this.disburseForm.get('disburseLtr')?.setValidators([Validators.required, Validators.min(1)]);
            this.disburseForm.get('disburseLtr')?.setValue(balanceLtr);
            this.disburseForm.get('disburseAmount')?.clearValidators();
            this.disburseForm.get('disburseAmount')?.setValue(null);
          } else {
            const balanceAmt = this.balanceAmt;

            this.disburseForm.get('disburseAmount')?.setValidators([Validators.required, Validators.min(1)]);
            this.disburseForm.get('disburseAmount')?.setValue(balanceAmt);
            this.disburseForm.get('disburseLtr')?.clearValidators();
            this.disburseForm.get('disburseLtr')?.setValue(null);
          }

          this.disburseForm.get('disburseAmount')?.updateValueAndValidity();
          this.disburseForm.get('disburseLtr')?.updateValueAndValidity();

          this.showDisburseDialog = true;
        } else {
          this.utilityService.showError(this.t('errorMessages.recordNotFound', 'Record not found.'));
        }
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.failedToFetchDetails', 'Failed to fetch latest details.'));
      }
    });
  }

  confirmDisburse() {
    if (this.disburseForm.invalid) {
      this.disburseForm.markAllAsTouched();
      const errorMsg = this.isFuelAdvance
        ? this.t('errorMessages.enterValidDisburseLiters', 'Please enter a valid disburse litres.')
        : this.t('errorMessages.enterValidDisburseAmount', 'Please enter a valid disburse amount.');
      this.utilityService.showWarn(errorMsg);
      return;
    }
    this.isSubmitting = true;

    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const formattedDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const formValue = this.disburseForm.getRawValue();

    const payload: any = {
      advanceRequestId: this.selectedAdvanceForDisburse.id,
      disburseDate: formattedDate,
      disburseSource: this.isFuelAdvance ? 'Fuel' : 'Cash',
      remarks: formValue.remarks
    };

    if (this.isFuelAdvance) {
      payload.disburseLtr = formValue.disburseLtr;
    } else {
      payload.disburseAmount = formValue.disburseAmount;
    }

    this.tripAdvanceRequestService.addDisbursement(payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(this.t('info.disbursementProcessed', 'Disbursement processed successfully.'));
        this.showDisburseDialog = false;
        this.isSubmitting = false;
        this.getData(this.lastPayload);
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.failedToProcessDisbursement', 'Failed to process disbursement.'));
        this.isSubmitting = false;
      }
    });
  }

  getDisbursementType(): string {
    if (!this.selectedAdvanceForDisburse) return '';

    const subAdvType = this.selectedAdvanceForDisburse.advancePurpose?.subAdvType ||
      this.selectedAdvanceForDisburse.advancePurpose?.codeValue || '';

    if (subAdvType.toUpperCase() === 'HSD') {
      return this.selectedAdvanceForDisburse.hsdSource?.codeValue || 'HSD';
    }

    return subAdvType || this.selectedAdvanceForDisburse.advanceType?.advanceType?.codeValue || '';
  }

  onReject(selectedRow: any) {
    if (!selectedRow || (Array.isArray(selectedRow) && selectedRow.length === 0)) return;
    const rows = Array.isArray(selectedRow) ? selectedRow : [selectedRow];
    const ids = rows.map(r => r.tripAdvanceRequestId || r.advanceRequestId || r.advanceRequest?.id || r.id).filter(id => !!id);

    if (ids.length === 0) return;

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmRejectRequest', 'Are you sure you want to reject the selected request(s)?'),
      header: this.t('dialogs.confirmation', 'Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        const calls = ids.map(id => this.tripAdvanceRequestService.cancelTripAdvanceRequest(id, { remark: 'Rejected', remarks: 'Rejected' }));
        forkJoin(calls).subscribe({
          next: () => {
            this.utilityService.showSuccess(this.t('info.statusUpdated', 'Status updated successfully.'));
            this.getData(this.lastPayload);
          },
          error: (err: any) => {
            this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateStatus', 'Failed to update status.'));
          }
        });
      }
    });
  }

  onHappayDownload(selectedRow: any) {
    let rows = Array.isArray(selectedRow) ? selectedRow : (selectedRow ? [selectedRow] : []);
    if (rows.length === 0 && this.lastSelectedRows && this.lastSelectedRows.length > 0) {
      rows = this.lastSelectedRows;
    }
    const ids = rows.map(r => r.tripAdvanceRequestId || r.advanceRequestId || r.advanceRequest?.id || r.id);
    this.tripAdvanceRequestService.downloadHappayExcel(ids).subscribe({
      next: (response: any) => {
        if (response?.data?.url) {
          this.tripAdvanceRequestService.triggerFileDownload(response.data.url);
          this.utilityService.showSuccess(this.t('info.downloadStarted', 'Download started successfully.'));
        } else {
          this.utilityService.showError(this.t('errorMessages.failedToDownload', 'Export failed: No file URL received.'));
        }
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.exportFailed', 'Export failed.'));
      }
    });
  }

  onHappayUpload(selectedRow: any) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.xlsx, .xls';
    fileInput.onchange = (event: any) => {
      const file = event.target.files[0];
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        this.tripAdvanceRequestService.uploadHappayExcel(formData).subscribe({
          next: () => {
            this.utilityService.showSuccess(this.t('info.uploadSuccess', 'Excel uploaded and processed successfully.'));
            this.getData(this.lastPayload);
          },
          error: () => {
            this.utilityService.showError(this.t('errorMessages.uploadFailed', 'Failed to upload Excel.'));
          }
        });
      }
    };
    fileInput.click();
  }

  onHsdDownload(selectedRow: any) {
    let rows = Array.isArray(selectedRow) ? selectedRow : (selectedRow ? [selectedRow] : []);
    if (rows.length === 0 && this.lastSelectedRows && this.lastSelectedRows.length > 0) {
      rows = this.lastSelectedRows;
    }
    const ids = rows.map(r => r.tripAdvanceRequestId || r.advanceRequestId || r.advanceRequest?.id || r.id);
    this.tripAdvanceRequestService.downloadHsdExcel(ids).subscribe({
      next: (response: any) => {
        if (response?.data?.url) {
          this.tripAdvanceRequestService.triggerFileDownload(response.data.url);
          this.utilityService.showSuccess(this.t('info.downloadStarted', 'Download started successfully.'));
        } else {
          this.utilityService.showError(this.t('errorMessages.failedToDownload', 'Export failed: No file URL received.'));
        }
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.exportFailed', 'Export failed.'));
      }
    });
  }

  onHsdUpload(selectedRow: any) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.xlsx, .xls';
    fileInput.onchange = (event: any) => {
      const file = event.target.files[0];
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        this.tripAdvanceRequestService.uploadHsdExcel(formData).subscribe({
          next: () => {
            this.utilityService.showSuccess(this.t('info.uploadSuccess', 'Excel uploaded and processed successfully.'));
            this.getData(this.lastPayload);
          },
          error: () => {
            this.utilityService.showError(this.t('errorMessages.uploadFailed', 'Failed to upload Excel.'));
          }
        });
      }
    };
    fileInput.click();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}