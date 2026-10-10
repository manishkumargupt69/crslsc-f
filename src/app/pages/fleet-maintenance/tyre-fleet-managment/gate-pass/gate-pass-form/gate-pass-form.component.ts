import { Component, OnInit, OnDestroy, inject, ChangeDetectionStrategy, ChangeDetectorRef, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  LOCATION_ENDPOINTS,
  STORE_ENDPOINTS,
  VENDOR_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ITEM_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS,
  ON_HAND_INVENTORY_ENDPOINTS,
  GATE_PASS_ENDPOINTS
} from '@/apiEndPoint';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { PanelModule } from 'primeng/panel';
import { ToastModule } from 'primeng/toast';

export interface GatePassItemPayload {
  id?: string;
  itemId: string;
  itemName?: string;
  inventoryStatusId?: string;
  stockStatusId: string;
  dispatchQty: number;
  uom?: string;
  reason?: string;
  remark?: string;
  serialNos?: string[];
}

export interface GatePassPayload {
  id?: string;
  gpNumber?: string;
  locationId: string;
  storeId: string;
  vendorId: string;
  vendorName: string;
  vendorAddress: string;
  remarks: string;
  totalValue: number;
  isReturnable: boolean;
  orderType: string;
  gpDate: string | null;
  dispatchDate: string | null;
  gatePassItems: GatePassItemPayload[];
}

@Component({
  selector: 'app-gate-pass-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    LazyDropdownComponent,
    SortableFilterTableComponent,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    CardModule,
    TooltipModule,
    DatePickerModule,
    SelectModule,
    DialogModule,
    TagModule,
    ConfirmDialogModule,
    PanelModule,
    ToastModule
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './gate-pass-form.component.html',
  styleUrl: './gate-pass-form.component.scss'
})
export class GatePassFormComponent implements OnInit, OnDestroy, OnChanges {
  @Input() editId: string | null = null;
  @Input() viewOnly = false;
  @Input() isViewMode = false;
  @Input() showActions = true;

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

  gatePassForm!: FormGroup;
  returnUrl = '/fleet-maintenance/tyre-fleet-managment/gate-pass';
  isEditMode = false;
  gatePassId: string | null = null;

  lineItemsTableData: any[] = [];
  lineItemsTableColumns: SortableFilterColumn[] = [];

  // Serials Dialog State
  showSerialsDialog = false;
  selectedItemSerials: any[] = [];
  serialsDialogHeader = 'Serial Numbers';
  serialSearchQuery = '';
  newSerialInput = '';
  currentEditingCtrl: any = null;
  currentDispatchQty = 1;
  isCurrentSerialRequired = false;

  // Returnable Options Dropdown
  readonly returnableOptions = [
    { label: 'Yes', value: true },
    { label: 'No', value: false }
  ];

  // Dropdown endpoints
  readonly locationEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly locationPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true }
  };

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

  readonly purposeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly purposePayload = {
    sortBy: 'codeValue',
    sortOrder: 'asc',
    select: { id: true, codeValue: true },
    filters: { codeType: 'RepairOrderPurpose' }
  };

  readonly itemEndpoint = ITEM_ENDPOINTS.GET_ALL;
  readonly itemPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: {
      id: true,
      nameCode: true,
      uom: true,
      serialNumber: true
    }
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

  // UI State
  vendorName = '';
  vendorAddress = '';
  selectedLocationOption: any = null;
  selectedStoreOption: any = null;
  selectedVendorOption: any = null;
  selectedPurposeOption: any = null;

  get storeEndpoint() {
    return STORE_ENDPOINTS.GET_ALL;
  }

  get storePayload() {
    const locationId = this.gatePassForm?.get('location_id')?.value;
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
    return this.gatePassForm.get('line_items') as FormArray;
  }

  get hasPurposeValue(): boolean {
    return !!(this.selectedPurposeOption || this.gatePassForm?.get('purpose_id')?.value);
  }

  get purposeDisplayValue(): string {
    return this.selectedPurposeOption?.codeValue || this.selectedPurposeOption?.nameCode || '';
  }

  constructor() {
    const nav = this.router.getCurrentNavigation();
    const info = nav?.extras?.info || window.history.state?.info;
    if (info?.viewOnly !== undefined) {
      this.viewOnly = !!info.viewOnly;
    }
    if (info?.returnUrl) {
      this.returnUrl = info.returnUrl;
    }
    const initialValue = info?.initialValue || null;
    if (initialValue && initialValue.id) {
      this.isEditMode = !this.viewOnly;
      this.gatePassId = initialValue.id;
    }
  }

  ngOnInit(): void {
    if (this.editId) {
      this.gatePassId = this.editId;
      if (!this.viewOnly && !this.isViewMode) {
        this.isEditMode = true;
      }
    }
    if (this.isViewMode) {
      this.viewOnly = true;
    }

    this.lineItemsTableColumns = [
      {
        key: 'item_code',
        header: this.t('label.itemCode', 'Item Code & Name'),
        minWidth: '15rem',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.get ? (row.get('_itemOption')?.value?.nameCode || row.get('item_code')?.value || '') : (row.item_code || '')
      },
      {
        key: 'inventory_status',
        header: this.t('label.inventoryStatus', 'Inventory Status'),
        minWidth: '12rem',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.get ? (row.get('_inventoryStatusOption')?.value?.nameCode || row.get('inventory_status')?.value || '') : (row.inventory_status || '')
      },
      {
        key: 'stock_status',
        header: this.t('label.stockStatus', 'Stock Status'),
        minWidth: '12rem',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.get ? (row.get('_stockStatusOption')?.value?.nameCode || row.get('_stockStatusOption')?.value?.codeValue || row.get('stock_status')?.value || '') : (row.stock_status || '')
      },
      {
        key: 'uom',
        header: this.t('label.uom', 'UOM'),
        minWidth: '7rem',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.get ? (row.get('uom')?.value || 'Each') : (row.uom || 'Each')
      },
      {
        key: 'stockQty',
        header: this.t('label.stockQty', 'Stock Qty'),
        minWidth: '8rem',
        sortable: true,
        filterable: true,
        getValue: (row: any) => String(row?.get ? (row.get('stockQty')?.value ?? 0) : (row.stockQty ?? 0))
      },
      {
        key: 'dispatchQty',
        header: this.t('label.dispatchQty', 'Dispatch Qty'),
        minWidth: '10rem',
        sortable: true,
        filterable: true,
        getValue: (row: any) => String(row?.get ? (row.get('dispatchQty')?.value ?? 0) : (row.dispatchQty ?? 0))
      },
      {
        key: 'serials',
        header: this.t('label.serials', 'Serials'),
        minWidth: '8rem',
        sortable: false,
        filterable: false,
        getValue: (row: any) => {
          const serials = row?.get ? row.get('_serials')?.value : row?._serials;
          return serials?.length ? `${serials.length} Serial(s)` : '-';
        }
      },
      {
        key: 'remarks',
        header: this.t('label.remarks', 'Remarks'),
        minWidth: '12rem',
        sortable: true,
        filterable: true,
        getValue: (row: any) => row?.get ? (row.get('remarks')?.value || '') : (row.remarks || '')
      }
    ];

    this.initForm();

    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((queryParams) => {
      if (queryParams['viewOnly'] === 'true') {
        this.viewOnly = true;
        if (this.gatePassForm) {
          this.gatePassForm.disable();
        }
      }
    });

    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const id = params.get('id') || this.editId || this.gatePassId;
      if (id && id !== 'form') {
        this.gatePassId = id;
        if (!this.viewOnly && !this.isViewMode) {
          this.isEditMode = true;
        }
        this.loadGatePassDetails(id);
      }
    });

    if (this.gatePassId && this.gatePassId !== 'form') {
      if (!this.viewOnly && !this.isViewMode) {
        this.isEditMode = true;
      }
      this.loadGatePassDetails(this.gatePassId);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['editId'] && this.editId && this.editId !== 'form') {
      this.gatePassId = this.editId;
      this.loadedId = null;
      this.loadGatePassDetails(this.editId);
    }
    if (changes['isViewMode'] || changes['viewOnly']) {
      if (this.isViewMode || this.viewOnly) {
        this.viewOnly = true;
        if (this.gatePassForm) {
          this.gatePassForm.disable({ emitEvent: false });
        }
      }
    }
  }

  initForm(): void {
    const today = new Date();
    this.gatePassForm = this.fb.group({
      gp_number: [''],
      gp_date: [today, Validators.required],
      location_id: [null, Validators.required],
      store_id: [null, Validators.required],
      vendor_id: [null, Validators.required],
      purpose_id: [null],
      status_id: [null],
      is_returnable: [true, Validators.required],
      totalValue: [null],
      dispatch_date: [today, Validators.required],
      remarks: [''],
      line_items: this.fb.array([])
    });

    if (this.viewOnly) {
      this.gatePassForm.disable();
    }

    this.gatePassForm.get('location_id')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((locationId) => {
        const storeCtrl = this.gatePassForm.get('store_id');
        if (locationId) {
          if (!this.viewOnly) storeCtrl?.enable();
        } else {
          storeCtrl?.disable();
        }
        storeCtrl?.setValue(null);
      });
  }

  onLocationSelect(location: any): void {
    this.selectedLocationOption = location;
    this.gatePassForm.get('store_id')?.setValue(null);
    this.selectedStoreOption = null;
    this.refreshAllRowsOnHandStock();
  }

  onStoreSelect(store: any): void {
    this.selectedStoreOption = store;
    this.refreshAllRowsOnHandStock();
  }

  refreshAllRowsOnHandStock(): void {
    this.lineItemsArray.controls.forEach((ctrl) => {
      this.fetchOnHandStock(ctrl as FormGroup);
    });
  }

  onVendorSelect(vendor: any): void {
    this.selectedVendorOption = vendor;
    if (vendor) {
      this.vendorName = vendor.name || vendor.nameCode || '';
      this.vendorAddress = [vendor.address1, vendor.address2].filter(Boolean).join(', ') || '';
    } else {
      this.vendorName = '';
      this.vendorAddress = '';
    }
    this.cdr.markForCheck();
  }

  onItemSelect(ctrl: any, item: any): void {
    const isSerialReq = !!(item?.serialNumber === true || item?.serialNumber === 'true');
    const uomStr = item?.uom ? (typeof item.uom === 'string' ? item.uom : (item.uom?.codeValue || item.uom?.nameCode || 'Nos')) : 'Nos';

    ctrl.patchValue({
      item_code: item?.id || null,
      inventory_status: null,
      stock_status: null,
      stockQty: 0,
      uom: uomStr,
      _itemOption: item,
      _inventoryStatusOption: null,
      _stockStatusOption: null,
      _serials: [],
      _isSerialRequired: isSerialReq
    }, { emitEvent: false });

    this.syncTableData();
    this.cdr.markForCheck();
  }

  onStockStatusSelect(ctrl: any, stockStatus: any): void {
    ctrl.patchValue({
      stock_status: stockStatus?.id || null,
      _stockStatusOption: stockStatus
    }, { emitEvent: false });
    this.fetchOnHandStock(ctrl);
  }

  onInventoryStatusSelect(ctrl: any, inventoryStatus: any): void {
    ctrl.patchValue({
      inventory_status: inventoryStatus?.id || null,
      _inventoryStatusOption: inventoryStatus
    }, { emitEvent: false });
    this.fetchOnHandStock(ctrl);
  }

  fetchOnHandStock(rowGroup: FormGroup): void {
    const locationId = this.gatePassForm.get('location_id')?.value;
    const storeId = this.gatePassForm.get('store_id')?.value;
    const itemId = rowGroup.get('item_code')?.value;
    const stockStatusId = rowGroup.get('stock_status')?.value;
    const inventoryStatusId = rowGroup.get('inventory_status')?.value;

    if (itemId && locationId && storeId && stockStatusId && inventoryStatusId) {
      const payload: any = {
        page: 1,
        limit: 25,
        select: {
          id: true,
          item: {
            select: {
              nameCode: true,
              id: true,
              itemId: true
            }
          },
          stockQty: true,
          uom: true,
          stockStatus: {
            select: {
              id: true,
              nameCode: true
            }
          },
          inventoryStatus: {
            select: {
              id: true,
              nameCode: true
            }
          },
          totalValue: true,
          onHandInventoryLot: {
            select: {
              totalValue: true
            }
          }
        },
        filters: {
          locationId: locationId,
          storeId: storeId,
          itemId: itemId,
          stockStatusId: stockStatusId,
          inventoryStatusId: inventoryStatusId
        }
      };

      this.apiClient.post<any>(ON_HAND_INVENTORY_ENDPOINTS.GET_ALL, payload).subscribe({
        next: (res) => {
          const data = res?.data?.data?.[0];
          if (data) {
            const currentStockQty = data.stockQty ?? data.stockQuantity ?? 0;
            const itemOpt = rowGroup.get('_itemOption')?.value;
            const itemUom = itemOpt?.uom;
            const fallbackUom = typeof itemUom === 'string' ? itemUom : (itemUom?.codeValue || itemUom?.nameCode || 'Nos');
            const currentUom = data.uom || fallbackUom;

            rowGroup.patchValue({
              stockQty: currentStockQty,
              uom: currentUom
            }, { emitEvent: false });
            rowGroup.get('dispatchQty')?.setValidators([Validators.required, Validators.min(1)]);
            rowGroup.get('dispatchQty')?.updateValueAndValidity();
          } else {
            const itemOpt = rowGroup.get('_itemOption')?.value;
            const itemUom = itemOpt?.uom;
            const fallbackUom = typeof itemUom === 'string' ? itemUom : (itemUom?.codeValue || itemUom?.nameCode || 'Nos');
            rowGroup.patchValue({ stockQty: 0, uom: fallbackUom }, { emitEvent: false });
            rowGroup.get('dispatchQty')?.setValidators([Validators.required, Validators.min(1)]);
            rowGroup.get('dispatchQty')?.updateValueAndValidity();
          }
          this.syncTableData();
          this.cdr.markForCheck();
        },
        error: () => {
          this.cdr.markForCheck();
        }
      });
    } else {
      rowGroup.patchValue({ stockQty: 0 }, { emitEvent: false });
      this.syncTableData();
      this.cdr.markForCheck();
    }
  }

  private loadedId: string | null = null;
  loadGatePassDetails(id: string): void {
    if (!id || id === 'form' || this.loadedId === id) return;
    this.loadedId = id;
    const detailsPayload = {
      include: {
        gatePassItems: {
          select: {
            "gatePassSerials": {
              "select": {
                "serialNo": true,
                "id": true
              }
            },
            id: true,
            item: {
              select: {
                id: true,
                nameCode: true,
                uom: true,
                serialNumber: true
              }
            },
            stockStatus: {
              select: {
                id: true,
                codeValue: true,
                nameCode: true
              }
            },
            inventoryStatus: {
              select: {
                id: true,
                nameCode: true
              }
            },
            stockQuantity: true,
            uom: true,
            dispatchQty: true,
            unitRate: true,
            totalAmount: true,
            remark: true
          }
        },
        location: {
          select: {
            id: true,
            nameCode: true
          }
        },
        store: {
          select: {
            id: true,
            storeName: true
          }
        },
        vendor: {
          select: {
            id: true,
            nameCode: true,
            address1: true,
            address2: true
          }
        },
        purpose: true,
        orderType: true,
        status: true
      }
    };
    const url = `${GATE_PASS_ENDPOINTS.GET_DETAIL}/${id}`;
    this.apiClient.post<any>(url, detailsPayload).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => {
        let data = res?.data?.data || res?.data || res;
        if (Array.isArray(data)) data = data[0];

        if (data) {
          this.selectedLocationOption = data.location;
          this.selectedStoreOption = data.store;
          this.selectedVendorOption = data.vendor;
          this.selectedPurposeOption = data.purpose || (data.orderType ? { codeValue: data.orderType } : null);

          this.gatePassForm.patchValue({
            gp_number: data.gpNumber || data.gp_number || '',
            gp_date: data.gpDate ? new Date(data.gpDate) : new Date(),
            location_id: data.locationId || data.location_id || data.location?.id,
            store_id: data.storeId || data.store_id || data.store?.id,
            vendor_id: data.vendorId || data.vendor_id || data.vendor?.id,
            purpose_id: data.purposeId || data.purpose_id || data.purpose?.id,
            status_id: data.statusId || data.status_id || data.status?.id,
            is_returnable: data.isReturnable !== undefined && data.isReturnable !== null
              ? (data.isReturnable === true || data.isReturnable === 'true')
              : true,
            totalValue: data.totalValue ?? 0,
            dispatch_date: data.dispatchDate ? new Date(data.dispatchDate) : new Date(),
            remarks: data.remarks || data.remark || ''
          });

          this.onVendorSelect(data.vendor);

          this.lineItemsArray.clear();
          const items = data.gatePassItems || data.gatepassItems || data.items || [];
          items.forEach((item: any) => {
            const itemId = item.item?.id || item.itemId;
            const itemName = item.item?.nameCode || item.itemName || '';
            const itemUom = item.item?.uom || item.uom || 'Nos';
            const stockStatusId = item.stockStatus?.id || item.stockStatusId;
            const stockStatusCode = item.stockStatus?.codeValue || item.stockStatus?.nameCode || '';
            const inventoryStatusId = item.inventoryStatus?.id || item.inventoryStatusId;
            const inventoryStatusCode = item.inventoryStatus?.nameCode || item.inventoryStatus?.codeValue || '';
            const gatePassSerials = item.serialNos || item.gatePassSerials || item.gatepassSerials || [];
            const reason = item.reason || data.orderType || data.purpose?.codeValue || 'Repair';
            const isSerialReq = !!(item.item?.serialNumber === true || item.serialNumber === true || (gatePassSerials && gatePassSerials.length > 0));

            const rowGroup = this.fb.group({
              id: [item.id || null],
              item_code: [itemId, Validators.required],
              inventory_status: [inventoryStatusId || null],
              stock_status: [stockStatusId, Validators.required],
              stockQty: [item.stockQuantity ?? item.stockQty ?? 0],
              uom: [item.uom || itemUom || 'Nos'],
              dispatchQty: [item.dispatchQty || 1, [Validators.required, Validators.min(1)]],
              remarks: [item.remark || item.remarks || ''],
              _itemOption: [{ id: itemId, nameCode: itemName, uom: itemUom, serialNumber: isSerialReq }],
              _inventoryStatusOption: inventoryStatusId ? { id: inventoryStatusId, nameCode: inventoryStatusCode } : null,
              _stockStatusOption: [{ id: stockStatusId, nameCode: stockStatusCode, codeValue: stockStatusCode }],
              _reason: [reason],
              _serials: [gatePassSerials],
              _isSerialRequired: [isSerialReq]
            });
            this.lineItemsArray.push(rowGroup);
          });
          this.syncTableData();

          if (this.viewOnly) {
            this.gatePassForm.disable({ emitEvent: false });
          } else {
            this.gatePassForm.enable({ emitEvent: false });
          }
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.cdr.markForCheck();
      }
    });
  }

  addLineItem(): void {
    const rowGroup = this.fb.group({
      id: [null],
      item_code: [null, Validators.required],
      inventory_status: [null],
      stock_status: [null, Validators.required],
      stockQty: [0],
      uom: ['Nos'],
      dispatchQty: [1, [Validators.required, Validators.min(1)]],
      remarks: [''],
      _itemOption: [null],
      _inventoryStatusOption: [null],
      _stockStatusOption: [null],
      _reason: [''],
      _serials: [[]],
      _isSerialRequired: [false]
    });
    this.lineItemsArray.push(rowGroup);
    this.syncTableData();
  }

  openSerialsDialog(ctrl: any): void {
    this.currentEditingCtrl = ctrl;
    const itemOpt = ctrl.get('_itemOption')?.value;
    const itemName = itemOpt?.nameCode || ctrl.get('item_code')?.value || '';
    this.serialsDialogHeader = itemName ? `${this.t('label.serials', 'Serials')} - ${itemName}` : this.t('label.serials', 'Serials');
    this.selectedItemSerials = [...(ctrl.get('_serials')?.value || [])];
    this.currentDispatchQty = Number(ctrl.get('dispatchQty')?.value) || 1;
    this.isCurrentSerialRequired = !!ctrl.get('_isSerialRequired')?.value;
    this.serialSearchQuery = '';
    this.newSerialInput = '';
    this.showSerialsDialog = true;
    this.cdr.markForCheck();
  }

  addSerialNumber(): void {
    const val = this.newSerialInput?.trim();
    if (!val) return;

    const exists = this.selectedItemSerials.some((s: any) => {
      const serialStr = typeof s === 'string' ? s : (s?.serialNo || '');
      return serialStr.toLowerCase() === val.toLowerCase();
    });

    if (exists) {
      this.utilityService.showWarn('This serial number is already added in the list.');
      return;
    }

    this.selectedItemSerials.push({ serialNo: val });
    this.currentEditingCtrl?.get('_serials')?.setValue([...this.selectedItemSerials]);
    this.newSerialInput = '';
    this.syncTableData();
    this.cdr.markForCheck();
  }

  removeSerialNumber(index: number): void {
    this.selectedItemSerials.splice(index, 1);
    this.currentEditingCtrl?.get('_serials')?.setValue([...this.selectedItemSerials]);
    this.syncTableData();
    this.cdr.markForCheck();
  }

  onCloseSerialsDialog(): void {
    if (this.currentEditingCtrl) {
      this.currentEditingCtrl.get('_serials')?.setValue([...this.selectedItemSerials]);
      this.syncTableData();
    }
  }

  get filteredItemSerials(): any[] {
    if (!this.serialSearchQuery?.trim()) {
      return this.selectedItemSerials;
    }
    const q = this.serialSearchQuery.toLowerCase().trim();
    return this.selectedItemSerials.filter((s: any) => {
      const serialNo = (typeof s === 'string' ? s : s?.serialNo || '').toLowerCase();
      return serialNo.includes(q);
    });
  }

  removeLineItem(index: number): void {
    this.lineItemsArray.removeAt(index);
    this.syncTableData();
  }

  syncTableData(): void {
    this.lineItemsTableData = [...this.lineItemsArray.controls];
    this.cdr.markForCheck();
  }

  getTotalQuantity(): number {
    return this.lineItemsArray.controls.reduce(
      (sum, ctrl) => sum + (Number(ctrl.get('dispatchQty')?.value) || 0),
      0
    );
  }

  getTotalGatePassValue(): number {
    return Number(this.gatePassForm?.get('totalValue')?.value) || 0;
  }

  save(): void {
    if (this.gatePassForm.invalid) {
      this.gatePassForm.markAllAsTouched();
      this.utilityService.showError(
        this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.')
      );
      return;
    }

    const raw = this.gatePassForm.getRawValue();
    const orderType = this.selectedPurposeOption?.codeValue || 'Repair';

    const gatePassItems: GatePassItemPayload[] = (raw.line_items || []).map((item: any) => {
      const serialNos: string[] = (item._serials || []).map((s: any) =>
        typeof s === 'string' ? s : (s?.serialNo || '')
      ).filter(Boolean);

      const invStatusId = item.inventory_status || item._inventoryStatusOption?.id || null;

      return {
        ...(item.id ? { id: item.id } : {}),
        itemId: item.item_code,
        itemName: item._itemOption?.nameCode || '',
        ...(invStatusId ? { inventoryStatusId: invStatusId } : {}),
        stockStatusId: item.stock_status,
        dispatchQty: Number(item.dispatchQty) || 1,
        uom: item.uom || 'Nos',
        reason: item._reason || orderType,
        remark: item.remarks || '',
        serialNos: serialNos
      };
    });

    const payload: GatePassPayload = {
      ...(raw.gp_number ? { gpNumber: raw.gp_number } : {}),
      locationId: raw.location_id,
      storeId: raw.store_id,
      vendorId: raw.vendor_id,
      vendorName: this.vendorName,
      vendorAddress: this.vendorAddress,
      remarks: raw.remarks || '',
      totalValue: Number(raw.totalValue) || this.getTotalGatePassValue(),
      isReturnable: raw.is_returnable === true || raw.is_returnable === 'true',
      orderType: orderType,
      gpDate: this.formatDate(raw.gp_date),
      dispatchDate: this.formatDate(raw.dispatch_date) || this.formatDate(raw.gp_date),
      gatePassItems: gatePassItems
    };

    if (this.isEditMode && this.gatePassId) {
      const updatePayload: any = {
        ...payload,
        id: this.gatePassId
      };
      this.apiClient.put(`${GATE_PASS_ENDPOINTS.UPDATE}/${this.gatePassId}`, updatePayload).subscribe({
        next: () => {
          this.utilityService.showSuccess(this.t('info.gatePassUpdatedSuccess', 'Gate Pass updated successfully.'));
          this.cancel();
        },
        error: (err: any) => {
          this.utilityService.showError(err?.message || this.t('errorMessages.updateFailed', 'Failed to update Gate Pass.'));
        }
      });
    } else {
      this.apiClient.post(GATE_PASS_ENDPOINTS.ADD, payload).subscribe({
        next: () => {
          this.utilityService.showSuccess(this.t('info.gatePassAddedSuccess', 'Gate Pass created successfully.'));
          this.cancel();
        },
        error: (err: any) => {
          this.utilityService.showError(err?.message || this.t('errorMessages.addFailed', 'Failed to create Gate Pass.'));
        }
      });
    }
  }

  private formatDate(date: any): string | null {
    if (!date) return null;
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  cancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
