import { Component, ViewEncapsulation, inject, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { UtilityService } from '../../../layout/service/utility.service';
import { MasterListComponent } from '@/shared/master-list.component';
import { ConfirmationService } from 'primeng/api';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MasterFormEventsService } from '@/shared/services/master-form-events.service';
import { Subject } from 'rxjs';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { UomService } from '@/shared/services/uom.service';
import { ProcurementService } from '../procurement.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UOM_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-bidrfq-response',
  standalone: true,
  providers: [ConfirmationService],
  imports: [MasterListComponent, ConfirmDialogModule, ReactiveFormsModule, CommonModule, DropdownModule, DialogModule, FormsModule, TableModule, LazyDropdownComponent],
  templateUrl: './bidrfq-response.component.html',
  styleUrl: './bidrfq-response.component.scss'
})
export class BidrfqResponseComponent {
  uomEndpoint = UOM_ENDPOINTS.GET_ALL;
  uomPayload = {
    page: 1,
    limit: 100,
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };
  vendorDetail: any;
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private utilityService = inject(UtilityService);
  private process_Service = inject(ProcurementService);
  private uomService = inject(UomService);
  private roleManagementService = inject(RoleManagementService);
  private destroy$ = new Subject<void>();
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };
  selectedRows: any[] = [];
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
    return this.process_Service.getVendorPortal(finalPayload);
  };

  ngOnInit(): void {
    this.vendorDetail = JSON.parse(localStorage.getItem('loginInfo') || '{}');
    this.responseForm = new FormGroup({
      rfqNumber: new FormControl(''),
      rfqDate: new FormControl(''),
      rfqStatus: new FormControl(''),
      remarks: new FormControl(''),
      interested: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    });
    this.getData(this.lastPayload);
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  getData(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    const apiPayload = this.buildPayload();
    this.process_Service.getVendorPortal(apiPayload).subscribe(response => {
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
      vendorId: this.vendorDetail?.userData?.vendorId,
      responded: true,
      include: {
        rfq: true
      },
      ...extra
    };
  }

  showResponseDialog = false;
  private cdr = inject(ChangeDetectorRef);
  responseForm!: FormGroup;
  responseRow: any = null;
  detailedResponse: any = {};

  itemsTableData: any[] = [];
  showItemsTable = false;

  uomOptions: any[] = [];
  get interestedOptions() {
    return [
      { label: this.t('common.yes', 'Yes'), value: true },
      { label: this.t('common.no', 'No'), value: false },
    ];
  }

  // Helper to reset items table state
  private resetItemsTable() {
    this.itemsTableData = [];
    this.showItemsTable = false;
  }

  // Check if all table rows have uom, enteredPrice, and remarks filled
  isTableValid(): boolean {
    if (!this.showItemsTable || !(Array.isArray(this.itemsTableData) && this.itemsTableData.length)) return false;
    return this.itemsTableData.every((item: any) =>
      !!item.uom && item.price !== undefined && item.price !== null && item.remarks && item.remarks.trim() !== ''
    );
  }

  // Listen to row selection from master-list
  onSelectionChange(selected: any) {
    this.selectedRows = Array.isArray(selected) ? selected : (selected ? [selected] : []);
  }

  // Open dialog and autofill form on Response button click
  onResponse() {
    if (!this.selectedRows || this.selectedRows.length === 0) return;
    // Always reset table data and hide table when opening dialog
    this.resetItemsTable();
    const row = Array.isArray(this.selectedRows) ? this.selectedRows[0] : this.selectedRows;
    this.responseRow = row;
    this.responseForm.patchValue({
      rfqNumber: row.rfqNumber ?? '',
      rfqDate: row.rfqDate ?? '',
      rfqStatus: row.rfqStatus ?? '',
      remarks: row.remarks ?? '',
      interested: row.interested ?? '',
    });
    Object.values(this.responseForm.controls).forEach(ctrl => ctrl.updateValueAndValidity());
    this.onInterestedChange(this.responseForm.get('interested')?.value);
    this.showResponseDialog = true;
    this.cdr.detectChanges();
  }

  onCloseResponseDialog() {
    this.showResponseDialog = false;
  }

  onSubmitResponse() {
    if (this.responseForm.invalid) return;
    const formValue = this.responseForm.getRawValue();
    const rfqId = this.responseRow?.rfqId;
    if (!rfqId) {
      this.utilityService.showWarn(this.t('errorMessages.rfqIdNotFound', 'RFQ ID not found!'));
      return;
    }
    const responseParty = this.itemsTableData.map(item => {
      const { uomId, ...rest } = item;
      return rest;
    });
    const payload = {
      ...this.responseRow,
      ...formValue,
      vendorId: this.responseRow?.vendorId,
      responseParty
    };
    this.process_Service.vendorShowInterest(rfqId, payload).subscribe({
      next: () => {
        this.showResponseDialog = false;
        this.getData(this.lastPayload);
        this.router.navigate(['procurement/vendor-portal']);
      }
    });
  }
  setAllUomValue: any = null;

  onSetAllUom(uom: any) {
    if (uom) {
      this.itemsTableData.forEach(item => item.uom = uom);
    }
  }
  showlastResponseDateError(): boolean {
    const lastResponseDate = this.detailedResponse?.lastResponseDate;
    if (!lastResponseDate) return false;
    const lastDate = new Date(lastResponseDate);
    const currentDate = new Date();
    return currentDate > lastDate;
  }

  getScoreRanking(row: any): void {
    const payload = {
      rfqId: this.responseRow?.rfqId,
      itemId: row.itemId,
      price: row.price
    }
    this.process_Service.getScoreRanking(payload).subscribe({
      next: (res: any) => {
        row.scoreRanking = res?.data?.rank || 0;
      },
      error: (err: any) => {
        this.utilityService.showError(this.t('errorMessages.failedToFetchScoreRanking', 'Failed to fetch score ranking!'));
      }
    });
  }


  onInterestedChange(value: boolean) {
    if (value === true && this.responseRow?.rfqId) {
      const rfqId = this.responseRow?.rfqId;
      const vendorId = this.responseRow?.vendorId;
      this.process_Service.getVendorPortalRfqDetails(rfqId, vendorId).subscribe({
        next: (res: any) => {
          this.detailedResponse = res?.data || {};
          if (res?.data?.items) {
            this.itemsTableData = res.data.items.map((item: any) => ({
              ...item,
            }));
            this.showItemsTable = true;
          }
        },
        error: (err) => {
          this.utilityService.showError(this.t('errorMessages.failedToFetchRfqDetails', 'Failed to fetch RFQ details!'));
          this.showItemsTable = false;
        }
      });
      this.uomService.getUomOptions().subscribe(res => {
        this.uomOptions = Array.isArray(res?.data) ? res.data : (res?.data?.data || []);
      });
    } else {
      this.resetItemsTable();
    }
  }
}
