import { Component, OnInit, OnDestroy, inject, ChangeDetectionStrategy, ChangeDetectorRef, signal, Input } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  VENDOR_ENDPOINTS,
  LOCATION_ENDPOINTS,
  STORE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ITEM_ENDPOINTS,
  REPAIR_ORDER_MANAGMENT_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS
} from '@/apiEndPoint';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { PanelModule } from 'primeng/panel';
import { TableModule } from 'primeng/table';

export interface RepairOrderPayload {
  location_id: string;
  store_id: string;
  vendor_id: string;
  vendor_code: string;
  purpose_id: string;
  is_returnable: boolean;
  remarks: string;
  line_items: Array<{
    item_code: string;
    stock_status: string;
    inventory_status_id: string;
    planned_qty: number;
    reason: string;
    line_remarks: string;
  }>;
}

@Component({
  selector: 'app-repair-order-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    LazyDropdownComponent,
    SortableFilterTableComponent,
    TableModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    CardModule,
    TooltipModule,
    DatePickerModule,
    SelectModule,
    ConfirmDialogModule,
    DialogModule,
    CheckboxModule,
    PanelModule
  ],
  providers: [ConfirmationService],
  templateUrl: './repair-order-form.component.html',
  styleUrl: './repair-order-form.component.scss'
})
export class RepairOrderFormComponent implements OnInit, OnDestroy {
  @Input() editId: string | null = null;
  @Input() viewOnly = false;
  @Input() isViewMode = false;

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private utilityService = inject(UtilityService);
  private cdr = inject(ChangeDetectorRef);
  private confirmationService = inject(ConfirmationService);
  private apiClient = inject(ApiClientService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private destroy$ = new Subject<void>();

  orderForm!: FormGroup;
  returnUrl = '/fleet-maintenance/tyre-fleet-managment/repair-order-management';
  isEditMode = false;
  orderId: string | null = null;
  lineItemsTableData: any[] = [];
  lineItemsTableColumns: SortableFilterColumn[] = [];

  // Serial state
  isDispatched = false;
  showSerialsDialog = false;
  serialsDialogHeader = '';
  selectedItemSerials: string[] = [];
  serialSearchQuery = '';

  // Dropdown endpoints
  readonly vendorEndpoint = VENDOR_ENDPOINTS.GET_ALL;
  readonly vendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: {
      id: true,
      name: true,
      nameCode: true,
      address1: true,
      address2: true
    },
  };

  readonly locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly locationPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true },
  };

  readonly purposeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly purposePayload = {
    sortBy: 'codeValue',
    sortOrder: 'asc',
    select: { id: true, codeValue: true },
    filters: { codeType: "RepairOrderPurpose" }
  };

  readonly stockStatusEndpoint = STOCK_STATUS_ENDPOINTS.GET_ALL;
  readonly stockStatusPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, status: true, code: true }
  };

  readonly inventoryStatusEndpoint = INVENTORY_STATUS_ENDPOINTS.GET_ALL;
  readonly inventoryStatusPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, usable: true }
  };

  readonly itemEndpoint = ITEM_ENDPOINTS.GET_ALL;
  readonly itemPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: {
      id: true,
      nameCode: true,
      uom: true
    },
    "filters": {
      "itemSubGroup": {
        "itemSubGroupName": {
          "not": "Tyre"
        }
      }
    }
  };

  // State
  selectedVendorCode: string = '';
  vendorName: string = '';
  vendorAddress: string = '';
  selectedLocationOption: any = null;

  selectedStoreOption: any = null;
  selectedVendorOption: any = null;
  selectedPurposeOption: any = null;

  get storeEndpoint() {
    return STORE_ENDPOINTS.GET_ALL;
  }

  get storePayload() {
    const locationId = this.orderForm?.get('location_id')?.value;
    return {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: locationId ? { locationId } : {},
      select: {
        storeName: true,
        id: true,
        location: { select: { nameCode: true } },
      },
    };
  }

  get lineItemsArray(): FormArray {
    return this.orderForm.get('line_items') as FormArray;
  }

  get isStoreSelected(): boolean {
    return !!this.orderForm?.get('store_id')?.value;
  }

  constructor() {
    const nav = this.router.getCurrentNavigation();
    const info = nav?.extras?.info || window.history.state?.info;
    if (info?.viewOnly) {
      this.viewOnly = true;
    }
    if (info?.returnUrl) {
      this.returnUrl = info.returnUrl;
    }
    const initialValue = info?.initialValue || null;
    if (initialValue && initialValue.id) {
      this.isEditMode = true;
      this.orderId = initialValue.id;
      const initialStatus = (
        initialValue.status?.codeValue ||
        initialValue.status?.code ||
        initialValue.status?.name ||
        (typeof initialValue.status === 'string' ? initialValue.status : '') ||
        ''
      ).toString().toLowerCase();
      if (initialStatus.includes('dispatch')) {
        this.isDispatched = true;
      }
    }
  }

  get filteredItemSerials(): string[] {
    if (!this.serialSearchQuery?.trim()) {
      return this.selectedItemSerials;
    }
    const q = this.serialSearchQuery.toLowerCase().trim();
    return this.selectedItemSerials.filter((s: string) => s.toLowerCase().includes(q));
  }

  openSerialsDialog(ctrl: any): void {
    const itemOpt = ctrl?.get ? ctrl.get('_itemOption')?.value : ctrl?._itemOption;
    const itemName = itemOpt?.nameCode || (ctrl?.get ? ctrl.get('item_code')?.value : ctrl?.item_code) || '';
    this.serialsDialogHeader = itemName
      ? `${this.t('label.serials', 'Serials')} - ${itemName}`
      : this.t('label.serials', 'Serials');
    const serials = (ctrl?.get ? ctrl.get('repairOrderSerials')?.value : ctrl?.repairOrderSerials) || [];
    this.selectedItemSerials = Array.isArray(serials)
      ? serials.map((s: any) => (typeof s === 'string' ? s : (s?.serialNo || s?.serialNumber || s?.codeValue || s?.name || s?.nameCode || ''))).filter(Boolean)
      : (typeof serials === 'string' && serials ? [serials] : []);
    this.serialSearchQuery = '';
    this.showSerialsDialog = true;
    this.cdr.markForCheck();
  }

  buildTableColumns(): void {
    const columns: SortableFilterColumn[] = [
      { key: 'item_code', header: this.t('label.itemCode', 'Item Code') + ' *', minWidth: '15rem', sortable: false, filterable: false },
      { key: 'stock_status', header: this.t('label.stockStatus', 'Stock Status') + ' *', minWidth: '12rem', sortable: false, filterable: false },
      { key: 'inventory_status_id', header: this.t('label.inventoryStatus', 'Inventory Status') + ' *', minWidth: '12rem', sortable: false, filterable: false },
      { key: 'stockQty', header: this.t('label.stockQty', 'Stock Qty'), minWidth: '10rem', sortable: false, filterable: false },
      { key: 'uom', header: this.t('label.uom', 'UOM'), minWidth: '8rem', sortable: false, filterable: false },
      { key: 'planned_qty', header: this.t('label.plannedQty', 'Planned Qty') + ' *', minWidth: '10rem', sortable: false, filterable: false }
    ];

    if (this.isDispatched) {
      columns.push({
        key: 'repairOrderSerials',
        header: this.t('label.serials', 'Serials'),
        minWidth: '9rem',
        sortable: false,
        filterable: false,
        getValue: (row: any) => {
          const serials = row?.get ? row.get('repairOrderSerials')?.value : row?.repairOrderSerials;
          return serials?.length ? `${serials.length} Serial(s)` : '-';
        }
      });
    }

    columns.push(
      { key: 'reason', header: this.t('label.reason', 'Reason') + ' *', minWidth: '12rem', sortable: false, filterable: false },
      { key: 'line_remarks', header: this.t('label.remarks', 'Remarks'), minWidth: '12rem', sortable: false, filterable: false }
    );

    this.lineItemsTableColumns = columns;
    this.cdr.markForCheck();
  }

  ngOnInit(): void {
    if (this.editId) {
      this.isEditMode = true;
      this.orderId = this.editId;
    }
    if (this.isViewMode) {
      this.viewOnly = true;
    }

    const paramId = this.route.snapshot.params['id'] || this.route.snapshot.queryParams['id'];
    if (paramId && !this.orderId) {
      this.orderId = paramId;
      this.isEditMode = true;
    }

    this.buildTableColumns();
    this.initForm();

    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((queryParams) => {
      if (queryParams['id'] && !this.orderId) {
        this.orderId = queryParams['id'];
        this.isEditMode = true;
        this.loadOrderDetails(this.orderId!);
      }
      if (queryParams['viewOnly'] === 'true') {
        this.viewOnly = true;
        if (this.orderForm) {
          this.orderForm.disable();
        }
      }
    });

    if (this.orderId) {
      this.loadOrderDetails(this.orderId);
    }

    const selectedBranchId = localStorage.getItem('selectBranchId');
    if (selectedBranchId && !this.orderForm.get('location_id')?.value) {
      this.orderForm.patchValue({ location_id: selectedBranchId });

      const payload = {
        ...this.locationPayload,
        filters: { id: selectedBranchId }
      };
      this.apiClient.post<any>(this.locationEndpoint, payload).pipe(takeUntil(this.destroy$)).subscribe({
        next: (res) => {
          const matchedBranch = res?.data?.data?.[0];
          if (matchedBranch) {
            this.selectedLocationOption = matchedBranch;
            this.cdr.markForCheck();
          }
        }
      });
    }

    if (!this.orderForm.get('location_id')?.value) {
      this.orderForm.get('store_id')?.disable();
    }
  }

  initForm(): void {
    this.orderForm = this.fb.group({
      ro_number: [{ value: '', disabled: true }],
      ro_date: [new Date(), Validators.required],
      location_id: [null, Validators.required],
      store_id: [{ value: null, disabled: true }, Validators.required],
      vendor_id: [null, Validators.required],
      purpose_id: [null, Validators.required],
      is_returnable: [true],
      remarks: [''],
      totalValue: [null],
      line_items: this.fb.array([])
    });

    if (this.viewOnly) {
      this.orderForm.disable();
    }

    // Handle Location Change -> Reset and Enable Store
    this.orderForm.get('location_id')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((locationId) => {
        const storeIdCtrl = this.orderForm.get('store_id');
        if (locationId) {
          if (!this.viewOnly) storeIdCtrl?.enable();
        } else {
          storeIdCtrl?.disable();
        }
        storeIdCtrl?.setValue(null);
      });

    // Handle Store Change -> Clear Line Items to prevent invalid inventory
    this.orderForm.get('store_id')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.lineItemsArray.clear();
        this.syncTableData();
      });
  }

  loadOrderDetails(id: string): void {
    const detailsPayload = {
      "include": {
        "status": {
          "select": {
            "codeValue": true
          }
        },
        "repairOrderItems": {
          "select": {
            "repairOrderSerials": true,
            "id": true,
            "item": {
              "select": {
                "id": true,
                "nameCode": true
              }
            },
            "stockStatus": {
              "select": {
                "id": true,
                "nameCode": true
              }
            },
            "inventoryStatus": {
              "select": {
                "id": true,
                "nameCode": true
              }
            },
            "stockQuantity": true,
            "uom": true,
            "plannedQty": true,
            "dispatchQty": true,
            "reason": true,
            "remark": true
          }
        }, "location": {
          "select": {
            "id": true,
            "nameCode": true
          }
        },
        "store": {
          "select": {
            "id": true,
            "storeName": true
          }
        },
        "vendor": {
          "select": {
            "id": true,
            "nameCode": true
          }
        },
        "purpose": true
      }
    }
    const url = `${REPAIR_ORDER_MANAGMENT_ENDPOINTS.GET_DETAIL}/${id}`;
    this.apiClient.post<any>(url, detailsPayload).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        let data = res?.data?.data || res?.data || res;
        if (Array.isArray(data)) data = data[0];

        if (data) {
          const statusCode = (
            data?.status?.codeValue ||
            data?.status?.code ||
            data?.status?.name ||
            data?.status?.nameCode ||
            (typeof data?.status === 'string' ? data?.status : '') ||
            data?.statusCode ||
            ''
          ).toString().toLowerCase();

          this.isDispatched = statusCode.includes('dispatch');
          this.buildTableColumns();

          this.selectedLocationOption = data.location;
          this.selectedStoreOption = data.store;
          this.selectedVendorOption = data.vendor;
          this.selectedPurposeOption = data.purpose;

          this.orderForm.patchValue({
            ro_number: data.roNumber || data.ro_number || '',
            ro_date: data.roDate ? new Date(data.roDate) : new Date(),
            location_id: data.locationId || data.location_id,
            store_id: data.storeId || data.store_id,
            vendor_id: data.vendorId || data.vendor_id,
            purpose_id: data.purposeId || data.purpose_id,
            is_returnable: data.isReturnable ?? data.is_returnable ?? true,
            remarks: data.remarks || '',
            totalValue: data.totalValue || null
          });

          this.vendorName = data.vendorName || '';
          this.vendorAddress = data.vendorAddress || '';
          this.selectedVendorCode = data.vendor?.nameCode || '';

          const items = data.repairOrderItems || data.line_items || [];
          this.lineItemsArray.clear();
          items.forEach((item: any) => {
            const itemId = item.itemId || item.item?.id || item.item_code;
            const itemName = item.itemName || item.item?.nameCode || '';
            const stockStatusId = item.stockStatusId || item.stockStatus?.id || item.stock_status;
            const stockStatusValue = item.stockStatus?.nameCode || item.stockStatus?.codeValue || '';
            const inventoryStatusId = item.inventoryStatusId || item.inventoryStatus?.id || item.inventory_status_id || null;
            const inventoryStatusValue = item.inventoryStatus?.nameCode || item.inventoryStatus?.codeValue || '';

            const rawSerials = item.repairOrderSerials || item.repair_order_serials || item.serialNos || item.serialNo || item.serials || [];
            const serials = Array.isArray(rawSerials)
              ? rawSerials.map((s: any) => (typeof s === 'string' ? s : (s?.serialNo || s?.serialNumber || s?.codeValue || s?.name || s?.nameCode || ''))).filter(Boolean)
              : (typeof rawSerials === 'string' && rawSerials ? [rawSerials] : []);

            const rowGroup = this.fb.group({
              item_code: [itemId, Validators.required],
              stock_status: [stockStatusId, Validators.required],
              inventory_status_id: [inventoryStatusId, Validators.required],
              planned_qty: [item.plannedQty || item.planned_qty, [Validators.required, Validators.min(1)]],
              repairOrderSerials: [serials],
              reason: [item.reason, Validators.required],
              line_remarks: [item.remark || item.line_remarks || ''],
              stockQty: [item.stockQuantity ?? item.stockQty ?? 0],
              uom: [item.uom],
              _itemOption: [{ id: itemId, nameCode: itemName }],
              _stockStatusOption: [{ id: stockStatusId, nameCode: stockStatusValue, codeValue: stockStatusValue }],
              _inventoryStatusOption: [{ id: inventoryStatusId, nameCode: inventoryStatusValue }]
            });

            rowGroup.get('_itemOption')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.checkRowInventory(rowGroup));
            rowGroup.get('_stockStatusOption')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.checkRowInventory(rowGroup));
            rowGroup.get('_inventoryStatusOption')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.checkRowInventory(rowGroup));

            this.lineItemsArray.push(rowGroup);
          });
          this.syncTableData();
          if (this.viewOnly) {
            this.orderForm.disable({ emitEvent: false });
          }
          this.cdr.markForCheck();
        }
      }
    });
  }

  addLineItem(): void {
    const rowGroup = this.fb.group({
      item_code: [null, Validators.required],
      stock_status: [null, Validators.required],
      inventory_status_id: [null, Validators.required],
      planned_qty: [null, [Validators.required, Validators.min(1)]],
      repairOrderSerials: [[]],
      reason: [null, Validators.required],
      line_remarks: [''],
      stockQty: [null],
      uom: [null],
      _itemOption: [null],
      _stockStatusOption: [null],
      _inventoryStatusOption: [null]
    });

    rowGroup.get('_itemOption')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.checkRowInventory(rowGroup));
    rowGroup.get('_stockStatusOption')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.checkRowInventory(rowGroup));
    rowGroup.get('_inventoryStatusOption')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.checkRowInventory(rowGroup));

    this.lineItemsArray.push(rowGroup);
    this.syncTableData();
    this.cdr.markForCheck();
  }

  checkRowInventory(rowGroup: FormGroup): void {
    const itemCode = rowGroup.get('item_code')?.value;
    const stockStatusId = rowGroup.get('stock_status')?.value;
    const inventoryStatusId = rowGroup.get('inventory_status_id')?.value;
    const locationId = this.orderForm.get('location_id')?.value;
    const storeId = this.orderForm.get('store_id')?.value;
    const stockStatusOption = rowGroup.get('_stockStatusOption')?.value;
    const inventoryStatusOption = rowGroup.get('_inventoryStatusOption')?.value;

    if (itemCode && stockStatusId && inventoryStatusId && locationId && storeId && stockStatusOption && inventoryStatusOption) {
      const statusValue = stockStatusOption.nameCode || stockStatusOption.codeValue || '';
      const invStatusValue = inventoryStatusOption.nameCode || inventoryStatusOption.codeValue || '';

      const payload = {
        page: 1,
        limit: 25,
        sortBy: "locationId",
        sortOrder: "asc",
        include: {
          rate: true,
          itemGroup: { select: { nameCode: true } },
          store: { select: { storeName: true } },
          location: { select: { nameCode: true } },
          stockStatus: { select: { nameCode: true } },
          inventoryStatus: { select: { nameCode: true } }
        },
        filters: {
          locationId: locationId,
          storeId: storeId,
          itemId: itemCode,
          ...(stockStatusId ? { stockStatusId } : { stockStatus: { nameCode: statusValue } }),
          ...(inventoryStatusId ? { inventoryStatusId } : { inventoryStatus: { nameCode: invStatusValue } })
        }
      };

      this.apiClient.post<any>('onHandInventory/search-OnHandInventory', payload).subscribe({
        next: (res) => {
          const data = res?.data?.data?.[0];
          if (data) {
            const currentStockQty = data.stockQty || 0;
            const itemOpt = rowGroup.get('_itemOption')?.value;
            const itemUom = itemOpt?.uom;
            const fallbackUom = typeof itemUom === 'string' ? itemUom : (itemUom?.codeValue || itemUom?.nameCode || 'QTY');
            const currentUom = data.uom || fallbackUom;

            rowGroup.patchValue({ stockQty: currentStockQty, uom: currentUom }, { emitEvent: false });
            rowGroup.get('planned_qty')?.setValidators([Validators.required, Validators.min(1), Validators.max(currentStockQty)]);
            rowGroup.get('planned_qty')?.updateValueAndValidity();
          } else {
            rowGroup.patchValue({ stockQty: 0, uom: null }, { emitEvent: false });
            rowGroup.get('planned_qty')?.setValidators([Validators.required, Validators.min(1), Validators.max(0)]);
            rowGroup.get('planned_qty')?.updateValueAndValidity();
          }
          this.cdr.markForCheck();
        }
      });
    } else {
      rowGroup.patchValue({ stockQty: null, uom: null }, { emitEvent: false });
      rowGroup.get('planned_qty')?.clearValidators();
      rowGroup.get('planned_qty')?.setValidators([Validators.required, Validators.min(1)]);
      rowGroup.get('planned_qty')?.updateValueAndValidity();
      this.cdr.markForCheck();
    }
  }

  removeLineItem(index: number): void {
    this.lineItemsArray.removeAt(index);
    this.syncTableData();
    this.cdr.markForCheck();
  }

  private syncTableData(): void {
    this.lineItemsTableData = [...this.lineItemsArray.controls];
    this.cdr.markForCheck();
  }

  onVendorSelect(option: any): void {
    this.selectedVendorCode = option?.nameCode || '';
    this.vendorName = option?.name || '';
    const add1 = option?.address1 || '';
    const add2 = option?.address2 || '';
    this.vendorAddress = [add1, add2].filter(a => a).join(', ');
  }

  save(isSubmit: boolean = false): void {
    if (this.orderForm.invalid) {
      this.orderForm.markAllAsTouched();
      this.utilityService.showError(
        this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.')
      );
      return;
    }

    if (isSubmit) {
      this.confirmationService.confirm({
        message: this.t(
          'dialogs.confirmSubmitOrder',
          'Do you really want to submit this repair order?'
        ),
        header: this.t('dialogs.confirmSubmitHeader', 'Confirm Submit'),
        icon: 'pi pi-exclamation-triangle',
        accept: () => {
          this.submitForm(isSubmit);
        },
      });
    } else {
      this.submitForm(isSubmit);
    }
  }

  private submitForm(isSubmit: boolean): void {
    const raw = this.orderForm.getRawValue();

    let formattedRoDate = null;
    if (raw.ro_date) {
      const d = new Date(raw.ro_date);
      if (!isNaN(d.getTime())) {
        formattedRoDate = d.toISOString();
      }
    }

    const payload: any = {
      roDate: formattedRoDate,
      locationId: raw.location_id,
      storeId: raw.store_id,
      vendorId: raw.vendor_id,
      vendorName: this.vendorName,
      vendorAddress: this.vendorAddress,
      purposeId: raw.purpose_id,
      isReturnable: raw.is_returnable,
      remarks: raw.remarks || '',
      submit: isSubmit,
      totalValue: raw.totalValue || 0,
      repairOrderItems: raw.line_items.map((item: any) => ({
        itemId: item.item_code,
        itemName: item._itemOption?.nameCode || '',
        stockStatusId: item.stock_status,
        inventoryStatusId: item.inventory_status_id,
        stockQuantity: item.stockQty || 0,
        uom: typeof item.uom === 'string' ? item.uom : (item.uom?.codeValue || item.uom?.nameCode || 'NOS'),
        plannedQty: item.planned_qty,
        reason: item.reason,
        remark: item.line_remarks
      }))
    };

    if (this.isEditMode && this.orderId) {
      payload.id = this.orderId;
      this.apiClient.put(`${REPAIR_ORDER_MANAGMENT_ENDPOINTS.UPDATE}/${this.orderId}`, payload).subscribe({
        next: () => {
          this.utilityService.showSuccess(this.t('messages.updateSuccess', 'Repair order updated successfully.'));
          this.cancel();
        }
      });
    } else {
      this.apiClient.post(REPAIR_ORDER_MANAGMENT_ENDPOINTS.ADD, payload).subscribe({
        next: () => {
          this.utilityService.showSuccess(this.t('messages.addSuccess', 'Repair order created successfully.'));
          this.cancel();
        }
      });
    }
  }

  cancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
