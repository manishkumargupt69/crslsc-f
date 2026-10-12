import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, Input, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { MultiSelectModule } from 'primeng/multiselect';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressBarModule } from 'primeng/progressbar';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ProcurementService } from '../../procurement.service';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { Router } from '@angular/router';
import { UtilityService } from '@/layout/service/utility.service';
import { SerialNoDialogComponent } from '@/shared/components/serial-no-dialog/serialNo-dialog.component';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import {
  QUICK_CODE_ENDPOINTS,
  TYRE_ORDER_TRANSACTION_ENDPOINTS,
  VENDOR_ENDPOINTS,
  LOCATION_ENDPOINTS,
  STORE_ENDPOINTS,
  REPAIR_ORDER_MANAGMENT_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS
} from '@/apiEndPoint';
import { primeNgModules } from '@/importPrimeNg';
import { InventoryService } from '@/pages/masterData/inventory/inventory.service';
import { AccountService } from '@/pages/masterData/account/account.service';
import { GlobalService } from '@/pages/masterData/global/global.service';
import { AdminService } from '@/pages/masterData/admin/admin.service';

/** Filter reference for GSRN type code values that trigger the Tyre Order field. */
export const GSRN_TYPE_FILTER = {
  CLAIM: 'Claim',
  REMOULD: 'Remould'
} as const;

@Component({
  selector: 'app-gsrn-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DropdownModule,
    CardModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    InputNumberModule,
    SelectModule,
    DatePickerModule,
    CheckboxModule,
    MultiSelectModule,
    ConfirmDialogModule,
    ToastModule,
    TooltipModule,
    ProgressBarModule,
    TableModule,
    DialogModule,
    SerialNoDialogComponent,
    LazyDropdownComponent,
    primeNgModules
  ],
  templateUrl: './gsrn-form.component.html',
  styleUrl: './gsrn-form.component.scss'
})
export class GsrnFormComponent {

  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly gsrnTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly gsrnTypePayload = {
    sortBy: 'codeValue',
    sortOrder: 'asc',
    select: { id: true, codeValue: true },
    filters: { codeType: 'GSRNType' }
  };
  selectedGsrnTypeOption: any = null;

  /** Endpoint & payload for Vendor lazy dropdown */
  readonly vendorEndpoint = VENDOR_ENDPOINTS.GET_ALL;
  readonly vendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true },
    include: { status: { select: { codeValue: true } } },
    filters: { status: { codeValue: 'Approved' } }
  };
  selectedVendorOption: any = null;

  /** Endpoint & payload for Branch (Location) lazy dropdown */
  readonly branchEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly branchPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true }
  };
  selectedBranchOption: any = null;

  /** Endpoint & payload for Store lazy dropdown */
  readonly storeEndpoint = STORE_ENDPOINTS.GET_ALL;
  get storePayload(): any {
    const branchId = this.gsrnForm?.get('branchId')?.value;
    const filters: any = {};
    if (branchId) {
      filters.locationId = branchId;
    }
    return {
      sortBy: 'storeName',
      sortOrder: 'asc',
      select: { id: true, storeName: true, locationId: true },
      filters
    };
  }
  selectedStoreOption: any = null;

  /** Endpoint & payload for GSRN Basis lazy dropdown */
  readonly gsrnBasisEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly gsrnBasisPayload = {
    filters: { codeType: 'GSRNBasis' },
    select: { id: true, codeValue: true },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };
  selectedGsrnBasisOption: any = null;

  /** Endpoint & payload for Stock Status lazy dropdown (PO Details) */
  readonly stockStatusEndpoint = STOCK_STATUS_ENDPOINTS.GET_ALL;
  readonly stockStatusPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, status: true, code: true }
  };
  defaultStockStatusOption: any = null;

  /** Endpoint & payload for Inventory Status lazy dropdown (PO Details) */
  readonly inventoryStatusEndpoint = INVENTORY_STATUS_ENDPOINTS.GET_ALL;
  readonly inventoryStatusPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true, status: true, code: true }
  };
  defaultInventoryStatusOption: any = null;

  selectedManualStockStatusOption: any = null;
  selectedManualInventoryStatusOption: any = null;

  /** Endpoint for Tyre Order lazy dropdown */
  readonly tyreOrderEndpoint = TYRE_ORDER_TRANSACTION_ENDPOINTS.SEARCH_ORDER_TYRE;

  /** Payload for Tyre Order lazy dropdown – changes based on selected GSRN type */
  get tyreOrderPayload(): any {
    const orderType = this.isClaim ? 'Claim' : (this.isRemould ? 'Remould' : this.selectedGsrnTypeCodeValue);
    return {
      page: 1,
      limit: 10,
      sortBy: "billNo",
      sortOrder: "asc",
      filters: {
        orderType,
        status: {
          codeValue: "Dispatched"
        }
      },
      select: {
        id: true,
        billNo: true,
        billDate: true,
        vendor: {
          select: {
            id: true,
            nameCode: true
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
        }
      }
    };
  }

  selectedTyreOrderOption: any = null;

  /** Endpoint for Repair Order lazy dropdown */
  readonly repairOrderEndpoint = REPAIR_ORDER_MANAGMENT_ENDPOINTS.GET_ALL;
  get repairOrderPayload(): any {
    return {
      page: 1,
      limit: 10,
      select: {
        id: true,
        roNumber: true,
        "vendor": {
          "select": {
            "nameCode": true,
            "id": true
          }
        },
        "store": {
          "select": {
            "storeName": true,
            "id": true
          }
        },
        "location": {
          "select": {
            "nameCode": true,
            "id": true
          }
        }
      },
      "filters": {
        "status": {
          "codeValue": "Dispatched"
        }
      },
    };
  }
  selectedRepairOrderOption: any = null;

  /** Returns the codeValue of the currently selected GSRN type, or empty string. */
  get selectedGsrnTypeCodeValue(): string {
    return (this.selectedGsrnTypeOption?.codeValue ?? '').trim();
  }

  /** True when the selected GSRN Type is Claim. */
  get isClaim(): boolean {
    const cv = this.selectedGsrnTypeCodeValue.toLowerCase();
    return cv === 'claim' || cv === 'claimed';
  }

  /** True when the selected GSRN Type is Remould. */
  get isRemould(): boolean {
    const cv = this.selectedGsrnTypeCodeValue.toLowerCase();
    return cv === 'remould' || cv === 'remold';
  }

  /** True when the selected GSRN Type is RO. */
  get isRO(): boolean {
    const cv = this.selectedGsrnTypeCodeValue.toLowerCase();
    return cv === 'ro' || cv === 'repair order';
  }

  /** True when the Tyre Order dropdown should be visible (Claim or Remould). */
  get isTyreOrderVisible(): boolean {
    return this.isClaim || this.isRemould;
  }

  get tyreOrderLines(): FormArray {
    return this.gsrnForm.get('tyreOrderLines') as FormArray;
  }

  get repairOrderLines(): FormArray {
    return this.gsrnForm.get('repairOrderLines') as FormArray;
  }

  serialQty: number = 0;
  serialRowIndex: number | null = null;
  serialDialogVisible: boolean = false;
  initialSerials: string[] = [];
  isPoTableSerial: boolean = false;
  isRoTableSerial: boolean = false;
  serialDialogReadOnly: boolean = false;
  @Input() selectedData: any = null;
  // Available inventory status ID
  private availableInventoryStatusId: number | null = null;
  private availableStockStatusId: number | null = null;

  ngOnInit(): void {
    this.gsrnForm = this.fb.group({
      gsrnTypeId: [null],
      isPo: [null, Validators.required],
      poId: [null],
      tyreOrderId: [null],
      repairOrderId: [null],
      vendorId: [null, Validators.required],
      itemGroupId: [null],
      branchId: [null, Validators.required],
      storeId: [null, Validators.required],
      gsrnDate: [null, Validators.required],
      gsrnBasisId: [null, Validators.required],
      deliveryChallan: ['', [Validators.pattern('^[A-Za-z0-9\-\s]+$')]],
      deliveryChallanDate: [null],
      invoice: ['', [Validators.pattern('^[A-Za-z0-9\-\s]+$')]],
      invoiceDate: [null],
      description: [''],
      gsrnDetails: this.fb.array([]),
      tyreOrderLines: this.fb.array([]),
      repairOrderLines: this.fb.array([])
    });
    this.gsrnDetails = this.gsrnForm.get('gsrnDetails') as FormArray;
    this.gsrnForm.get('itemGroupId')?.valueChanges.subscribe((itemGroupId) => {
      if (itemGroupId) {
        this.loadItemSubGroupOptions(itemGroupId);
        this.gsrnDetails.get('itemSubGroupId')?.setValue(null);
      } else {
        this.itemSubGroupOptions = [];
        this.gsrnDetails.get('itemSubGroupId')?.setValue(null);
      }
    });
    this.gsrnDetailsInputForm.get('itemSubGroupId')?.valueChanges.subscribe((itemSubGroupId) => {
      if (itemSubGroupId) {
        this.loadItemOptions(itemSubGroupId);
        this.gsrnDetailsInputForm.get('itemId')?.setValue(null);
      } else {
        this.itemOptions = [];
        this.gsrnDetailsInputForm.get('itemId')?.setValue(null);
      }
    });
    this.loadVendorOptions();
    this.loadBanchOptions();
    this.gsrnForm.get('branchId')?.valueChanges.subscribe((branchId) => {
      if (branchId) {
        this.loadStoreOptions(branchId);
        this.gsrnDetails.get('branchId')?.setValue(null);
      } else {
        this.itemSubGroupOptions = [];
        this.gsrnDetails.get('branchId')?.setValue(null);
      }
    }); this.loadGsrnBasisOptions();
    this.loadItemStatusOptions();
    this.loadItemGroupOptions();
    this.loadInventoryStatusOptions();
    this.gsrnForm.get('isPo')?.valueChanges.subscribe((isPo) => {
      if (isPo) {
        this.loadPoOptions();
      } else {
        this.poOptions = [];
        this.gsrnForm.get('poId')?.setValue(null, { emitEvent: false });
        if (!this.isTyreOrderVisible) {
          this.isAutoFilled = {};
        }
        this.poDetailsTable.clear();
      }
    });
    this.gsrnForm.get('poId')?.valueChanges.subscribe((poId) => {
      if (poId) {
        const selectedPO = this.poOptions.find(po => po.value === poId)?.fullData;
        if (selectedPO) {
          const vendorId = selectedPO.vendorId ?? selectedPO.vendor?.id ?? null;
          const branchId = selectedPO.branchId ?? selectedPO.branch?.id ?? null;
          const storeId = selectedPO.deliveryStoreId ?? selectedPO.deliveryStore?.id ?? null;

          this.selectedVendorOption = selectedPO.vendor || (vendorId ? { id: vendorId, nameCode: selectedPO.vendor?.nameCode } : null);
          this.selectedBranchOption = selectedPO.branch || (branchId ? { id: branchId, nameCode: selectedPO.branch?.nameCode } : null);
          this.selectedStoreOption = selectedPO.deliveryStore || (storeId ? { id: storeId, storeName: selectedPO.deliveryStore?.storeName } : null);

          this.gsrnForm.patchValue({
            vendorId: vendorId,
            itemGroupId: selectedPO.itemGroupId ?? null,
            branchId: branchId,
            storeId: storeId,
          });
          this.isAutoFilled = {
            vendorId: true,
            itemGroupId: true,
            branchId: true,
            storeId: true,
          };
          this.populatePoDetailsTable(selectedPO.PODetails || []);
          // Setup valueChanges for amount calculation per row
          setTimeout(() => {
            this.poDetailsTable.controls.forEach((ctrl: any) => {
              ctrl.get('gsrnQty')?.valueChanges.subscribe(() => this.calculatePoDetailAmount(ctrl));
              ctrl.get('gsrnRate')?.valueChanges.subscribe(() => this.calculatePoDetailAmount(ctrl));
            });
          }, 0);
        }
      } else if (this.gsrnForm.get('isPo')?.value === true) {
        this.selectedVendorOption = null;
        this.selectedBranchOption = null;
        this.selectedStoreOption = null;
        this.isAutoFilled = {};
        this.gsrnForm.patchValue({
          vendorId: null,
          itemGroupId: null,
          branchId: null,
          storeId: null
        });
        this.poDetailsTable.clear();
      }
    });
    this.gsrnDetailsInputForm.get('gsrnQty')?.valueChanges.subscribe(() => this.calculateAmount());
    this.gsrnDetailsInputForm.get('gsrnRate')?.valueChanges.subscribe(() => this.calculateAmount());
    this.gsrnDetailsInputForm.get('itemId')?.valueChanges.subscribe((value) => this.patchValuefromItemSelection(value));
    const navigation = (window as any).history.state;
    const info = navigation?.info;
    const isViewOnly = Boolean(info?.viewOnly || navigation?.viewOnly || this.selectedData?.viewOnly);
    this.isReadOnly = isViewOnly;
    this.isEditMode = info?.initialValue ? true : false;
    if (this.isEditMode && info.initialValue.id) {
      this.fetchAndPatchGsrn(info.initialValue.id);
    }
    if (this.selectedData?.id) {
      this.isReadOnly = true;
      this.fetchAndPatchGsrn(this.selectedData?.gsrnId || this.selectedData?.id);
    }
    if (this.isReadOnly) {
      this.gsrnForm.disable();
      this.gsrnDetailsInputForm.disable();
    }
  }
  private fb = inject(FormBuilder);
  private route = inject(Router)
  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);
  gsrnForm!: FormGroup
  gsrnDetailsInputForm: FormGroup
  gsrnDetails!: FormArray
  po: any[] = [
    { label: 'YES', value: true },
    { label: 'NO', value: false },
  ]
  poDetailsTable: FormArray = this.fb.array([]);
  isAutoFilled: { [key: string]: boolean } = {};
  poOptions: any[] = [];
  vendorOptions: any[] = [];
  branchOptions: any[] = [];
  storeOptions: any[] = [];
  gsrnBasisOptions: any[] = [];
  itemStatusOptions: any[] = [];
  itemGroupOptions: any[] = [];
  itemSubGroupOptions: any[] = [];
  inventoryOptions: any[] = [];
  itemOptions: any[] = [];
  gsrnDetailsEditIndex: number | null = null;
  tabularFieldData: { [key: string]: any[] } = {};
  isEditMode: boolean = false;
  tabularVisibility: { [key: string]: boolean } = {
    gsrnDetails: false,
  };
  isReadOnly: boolean = false;
  endpoints = {
    po: 'po/search-po',
    vendor: 'vendor/search-vendor',
    quickCode: 'quick/search-generalCode',
    itemGroup: 'itemGroup/search-itemGroup',
    branch: 'location/search-location',
    store: 'store/search-store',
    item: 'item/search-item',
  };
  isSubmitDialogVisible = false;
  onSubmitDialogNo() {
    this.isSubmitDialogVisible = false;
  }

  constructor(
    private process_service: ProcurementService,
    private accountService: AccountService,
    private inventoryService: InventoryService,
    private quickService: GlobalService,
    private adminService: AdminService
  ) {
    this.gsrnForm = this.fb.group({});
    this.gsrnDetailsInputForm = this.fb.group({
      srNo: [''],
      itemId: [null, Validators.required],
      itemSubGroupId: [null, Validators.required],
      itemCode: [''],
      itemDescription: [''],
      make: [''],
      poUom: [''],
      poQuantity: [0],
      receivedQty: [0],
      balanceQty: [0],
      gsrnQty: [0, [Validators.required, Validators.min(0)]],
      gsrnUom: [''],
      gsrnRate: [0, [Validators.required, Validators.min(0)]],
      amount: [0, [Validators.required, Validators.min(0)]],
      itemStatusId: [null, Validators.required],
      invStatusId: [null, Validators.required],
      remarks: [''],
      serialNo: []
    });
  }

  loadPoOptions() {
    this.process_service.getPo({
      sortBy: 'poNumber',
      sortOrder: 'asc',
      filters: { status: { codeValue: { 'in': ['Short Closed', 'Approved'] } } },
      include: {
        status: true,
        vendor: {
          select: {
            id: true,
            nameCode: true
          }
        },
        deliveryStore: {
          select: {
            id: true,
            storeName: true
          }
        },
        branch: {
          select: {
            id: true,
            nameCode: true
          }
        },
        PODetails: {
          include: {
            lineStatus: {
              select: {
                codeValue: true
              }
            },
            item: {
              select: {
                nameCode: true,
                serialNumber: true
              }
            },
            itemSubGroup: {
              select: {
                nameCode: true
              }
            }
          }
        },
        itemNature: {
          select: {
            codeValue: true
          }
        }
      }
    }).subscribe((res: any) => {
      this.poOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.poNumber,
        value: item.id,
        fullData: item
      }));
    });
  }

  loadBanchOptions() {
    this.adminService.getLocation({
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.branchOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));
    });
  }

  loadVendorOptions() {
    this.accountService.getVendor({
      sortBy: 'nameCode',
      sortOrder: 'asc',
      include: { status: { select: { codeValue: true } } },
      filters: { 'status': { 'codeValue': 'Approved' } }
    }).subscribe((res: any) => {
      this.vendorOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));
    });
  }

  loadItemStatusOptions() {
    this.inventoryService.getStockStatus({
      page: 1,
      limit: 25,
      sortBy: 'status',
      sortOrder: 'asc',
      select: { code: true, status: true, id: true, nameCode: true }
    }).subscribe((res: any) => {
      this.itemStatusOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));

      // Set Available ID after loading options
      this.setAvailableStockStatusId();

      // Set default value in gsrnDetailsInputForm if not already set
      if (!this.gsrnDetailsInputForm.get('itemStatusId')?.value) {
        const availableStockId = this.getAvailableStockStatusId();
        if (availableStockId) {
          this.gsrnDetailsInputForm.patchValue({ itemStatusId: availableStockId });
          this.selectedManualStockStatusOption = this.defaultStockStatusOption;
        }
      }
    });
  }

  loadStoreOptions(branchId?: string) {
    const params: any = {
      sortBy: 'storeName',
      sortOrder: 'asc'
    };
    if (branchId) {
      params.filters = { locationId: branchId };
    }
    this.inventoryService.getStore(params).subscribe((res: any) => {
      const stores = (res?.data?.data || []).map((item: any) => ({
        label: item.storeName,
        value: item.id
      }));
      // If a store is currently selected (e.g. from Tyre Order pre-fill), ensure it remains in storeOptions
      const currentStoreId = this.gsrnForm.get('storeId')?.value;
      if (currentStoreId && !stores.some((s: any) => s.value === currentStoreId)) {
        const label = this.selectedTyreOrderOption?.store?.storeName || currentStoreId;
        stores.unshift({ label, value: currentStoreId });
      }
      this.storeOptions = stores;
    });
  }

  loadGsrnBasisOptions() {
    this.quickService.getQuickCode({
      filters: { codeType: 'GSRNBasis' },
      sortBy: 'codeValue', sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.gsrnBasisOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.codeValue,
        value: item.id
      }));
    });
  }

  loadItemOptions(itemSubGroupId?: string) {
    const params: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      include: {
        oem: { select: { nameCode: true } },
        make: { select: { nameCode: true } }
      }
    };
    if (itemSubGroupId) {
      params.filters = { itemSubGroupId };
    }
    this.inventoryService.getItem(params).subscribe((res: any) => {
      this.itemOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id,
        fullData: item
      }));
    });
  }

  loadItemGroupOptions() {
    this.inventoryService.getItemGroup({
      sortBy: 'nameCode',
      sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.itemGroupOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));
    });
  }

  loadItemSubGroupOptions(itemGroupId?: string) {
    const params: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
    if (itemGroupId) {
      params.filters = { itemGroupId };
    }
    this.inventoryService.getItemSubGroup(params).subscribe((res: any) => {
      this.itemSubGroupOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));
    });
  }

  loadInventoryStatusOptions() {
    this.inventoryService.getInventoryStatus({
      page: 1,
      limit: 25,
      sortBy: 'status',
      sortOrder: 'asc',
      select: { code: true, status: true, id: true, nameCode: true }
    }).subscribe((res: any) => {
      this.inventoryOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));

      // Set Available ID after loading options
      this.setAvailableInventoryStatusId();

      // Set default value in gsrnDetailsInputForm if not already set
      if (!this.gsrnDetailsInputForm.get('invStatusId')?.value) {
        const availableId = this.getAvailableInventoryStatusId();
        if (availableId) {
          this.gsrnDetailsInputForm.patchValue({ invStatusId: availableId });
          this.selectedManualInventoryStatusOption = this.defaultInventoryStatusOption;
        }
      }
    });
  }

  onInventoryStatusDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const params: any = {
      page: 1,
      limit: 25,
      sortBy: 'status',
      sortOrder: 'asc',
      select: { code: true, status: true, id: true, nameCode: true }
    };
    if (searchTerm) {
      params.filters = { nameCode: { contains: searchTerm } };
    }
    this.inventoryService.getInventoryStatus(params).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.inventoryOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));
    });
  }
  onItemGroupDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.itemGroup}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.itemGroupOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));
    });
  }
  onItemSubGroupDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const itemGroupId = this.gsrnForm.get('itemGroupId')?.value;
    const params: any = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: {}
    };
    if (itemGroupId) {
      params.filters.itemGroupId = itemGroupId;
    }
    if (searchTerm) {
      params.filters.nameCode = { contains: searchTerm };
    }
    this.inventoryService.getItemSubGroup(params).subscribe((res: any) => {
      this.itemSubGroupOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));
    });
  }
  onItemStatusDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const params: any = {
      page: 1,
      limit: 25,
      sortBy: 'status',
      sortOrder: 'asc',
      select: { code: true, status: true, id: true, nameCode: true }
    };
    if (searchTerm) {
      params.filters = { nameCode: { contains: searchTerm } };
    }
    this.inventoryService.getStockStatus(params).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.itemStatusOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));
    });
  }
  onItemDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.item}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc', filters: { itemSubGroupId: this.gsrnDetailsInputForm.get('itemSubGroupId')?.value }, include: { oem: { select: { nameCode: true } }, make: { select: { nameCode: true } } } }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.itemOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
        fullData: s
      }));
    });
  }
  onGSRNDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.quickCode}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filters: { codeType: 'Gsrn Basis' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.gsrnBasisOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.codeValue,
      }));
    });
  }
  onStoreDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.store}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'storeName',
      { sortBy: 'storeName', sortOrder: 'asc', filters: { locationId: this.gsrnForm.get('branchId')?.value } }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.storeOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.storeName,
      }));
    });
  }
  onBranchDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.branch}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.branchOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));
    });
  }

  onVendorDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.vendor}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc', include: { status: { select: { codeValue: true } } }, filters: { 'status': { 'codeValue': 'Approved' } } }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.vendorOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));
    });
  }
  onPODropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.po}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'poNumber',
      {
        sortBy: 'poNumber',
        sortOrder: 'asc',
        filters: { status: { codeValue: { 'in': ['Short Closed', 'Approved'] } } },
        include: {
          status: true,
          vendor: {
            select: {
              id: true,
              nameCode: true
            }
          },
          deliveryStore: {
            select: {
              id: true,
              storeName: true
            }
          },
          branch: {
            select: {
              id: true,
              nameCode: true
            }
          },
          PODetails: {
            include: {
              lineStatus: {
                select: {
                  codeValue: true
                }
              },
              item: {
                select: {
                  nameCode: true,
                  serialNumber: true
                }
              },
              itemSubGroup: {
                select: {
                  nameCode: true
                }
              }
            }
          },
          itemNature: {
            select: {
              codeValue: true
            }
          }
        }
      }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.poOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.poNumber,
        fullData: s
      }));
    });
  }

  toggleTabularVisibility(fieldName: string): void {
    this.tabularVisibility[fieldName] = !this.tabularVisibility[fieldName];
  }

  private updateSrNoForGSRNDetails(): void {
    const gsrnDetailsArray = this.gsrnDetails;
    gsrnDetailsArray.controls.forEach((control, index) => {
      control.patchValue({ srNo: index + 1 }, { emitEvent: false });
    });
  }

  private calculatePoDetailAmount(ctrl: FormGroup) {
    const gsrnQty = ctrl.get('gsrnQty')?.value || 0;
    const gsrnRate = ctrl.get('gsrnRate')?.value || 0;
    ctrl.get('amount')?.setValue(gsrnQty * gsrnRate, { emitEvent: false });
  }


  // Helper method to cache the Available inventory status ID
  private setAvailableInventoryStatusId() {
    const availableOption = this.inventoryOptions.find(
      opt => opt.label?.toLowerCase() === 'new (new)'
    ) || this.inventoryOptions.find(
      opt => opt.label?.toLowerCase().includes('new')
    );
    if (availableOption) {
      this.availableInventoryStatusId = availableOption.value;
      this.defaultInventoryStatusOption = { id: availableOption.value, nameCode: availableOption.label };
      if (this.poDetailsTable && this.poDetailsTable.length > 0) {
        this.poDetailsTable.controls.forEach(ctrl => {
          if (!ctrl.get('invStatusId')?.value) {
            ctrl.patchValue({
              invStatusId: availableOption.value,
              _invStatusOption: this.defaultInventoryStatusOption
            }, { emitEvent: false });
          } else if (!ctrl.get('_invStatusOption')?.value && ctrl.get('invStatusId')?.value === availableOption.value) {
            ctrl.patchValue({ _invStatusOption: this.defaultInventoryStatusOption }, { emitEvent: false });
          }
        });
      }
      if (this.repairOrderLines && this.repairOrderLines.length > 0) {
        this.repairOrderLines.controls.forEach(ctrl => {
          if (!ctrl.get('invStatusId')?.value) {
            ctrl.patchValue({
              invStatusId: availableOption.value,
              _invStatusOption: this.defaultInventoryStatusOption
            }, { emitEvent: false });
          } else if (!ctrl.get('_invStatusOption')?.value && ctrl.get('invStatusId')?.value === availableOption.value) {
            ctrl.patchValue({ _invStatusOption: this.defaultInventoryStatusOption }, { emitEvent: false });
          }
        });
      }
    }
  }
  // Helper method to get Available inventory status ID
  private getAvailableInventoryStatusId(): number | null {
    if (this.availableInventoryStatusId !== null) {
      return this.availableInventoryStatusId;
    }
    const availableOption = this.inventoryOptions.find(
      opt => opt.label?.toLowerCase() === 'new (new)'
    ) || this.inventoryOptions.find(
      opt => opt.label?.toLowerCase().includes('new')
    );
    if (availableOption) {
      this.availableInventoryStatusId = availableOption.value;
      this.defaultInventoryStatusOption = { id: availableOption.value, nameCode: availableOption.label };
      return availableOption.value;
    }
    return null;
  }

  // Helper method to cache the Available stock status ID
  private setAvailableStockStatusId() {
    const availableOption = this.itemStatusOptions.find(
      opt => opt.label?.toLowerCase() === 'available (avl)'
    ) || this.itemStatusOptions.find(
      opt => opt.label?.toLowerCase().includes('available')
    );
    if (availableOption) {
      this.availableStockStatusId = availableOption.value;
      this.defaultStockStatusOption = { id: availableOption.value, nameCode: availableOption.label };
      if (this.poDetailsTable && this.poDetailsTable.length > 0) {
        this.poDetailsTable.controls.forEach(ctrl => {
          if (!ctrl.get('itemStatusId')?.value) {
            ctrl.patchValue({
              itemStatusId: availableOption.value,
              _stockStatusOption: this.defaultStockStatusOption
            }, { emitEvent: false });
          } else if (!ctrl.get('_stockStatusOption')?.value && ctrl.get('itemStatusId')?.value === availableOption.value) {
            ctrl.patchValue({ _stockStatusOption: this.defaultStockStatusOption }, { emitEvent: false });
          }
        });
      }
      if (this.repairOrderLines && this.repairOrderLines.length > 0) {
        this.repairOrderLines.controls.forEach(ctrl => {
          if (!ctrl.get('itemStatusId')?.value) {
            ctrl.patchValue({
              itemStatusId: availableOption.value,
              _stockStatusOption: this.defaultStockStatusOption
            }, { emitEvent: false });
          } else if (!ctrl.get('_stockStatusOption')?.value && ctrl.get('itemStatusId')?.value === availableOption.value) {
            ctrl.patchValue({ _stockStatusOption: this.defaultStockStatusOption }, { emitEvent: false });
          }
        });
      }
    }
  }
  // Helper method to get Available stock status ID
  private getAvailableStockStatusId(): number | null {
    if (this.availableStockStatusId !== null) {
      return this.availableStockStatusId;
    }
    const availableOption = this.itemStatusOptions.find(
      opt => opt.label?.toLowerCase() === 'available (avl)'
    ) || this.itemStatusOptions.find(
      opt => opt.label?.toLowerCase().includes('available')
    );
    if (availableOption) {
      this.availableStockStatusId = availableOption.value;
      this.defaultStockStatusOption = { id: availableOption.value, nameCode: availableOption.label };
      return availableOption.value;
    }
    return null;
  }
  private extractSerialNumbers(detail: any): string[] {
    if (!detail) return [];
    if (Array.isArray(detail.gsrnSerial) && detail.gsrnSerial.length > 0) {
      const list = detail.gsrnSerial.map((s: any) => s?.serialNo ?? s).filter(Boolean);
      if (list.length > 0) return list.map((s: any) => String(s));
    }
    if (Array.isArray(detail.serialNo) && detail.serialNo.length > 0) {
      const list = detail.serialNo.filter(Boolean);
      if (list.length > 0) return list.map((s: any) => String(s));
    }
    if (detail.serialNumber && String(detail.serialNumber).trim() !== '') {
      return [String(detail.serialNumber).trim()];
    }
    if (detail.serialNo && typeof detail.serialNo === 'string' && detail.serialNo.trim() !== '') {
      return [detail.serialNo.trim()];
    }
    return [];
  }

  resolveInitialStockStatusOption(statusId: any, statusObj?: any): any {
    if (statusObj && (statusObj.id != null || statusObj.nameCode)) {
      return statusObj;
    }
    if (!statusId) return null;
    if (this.defaultStockStatusOption && this.defaultStockStatusOption.id === statusId) {
      return this.defaultStockStatusOption;
    }
    const match = this.itemStatusOptions.find(opt => opt.value === statusId);
    if (match) {
      return { id: match.value, nameCode: match.label };
    }
    const label = this.getItemStatusLabel(statusId);
    return label ? { id: statusId, nameCode: label } : { id: statusId, nameCode: String(statusId) };
  }

  resolveInitialInventoryStatusOption(statusId: any, statusObj?: any): any {
    if (statusObj && (statusObj.id != null || statusObj.nameCode)) {
      return statusObj;
    }
    if (!statusId) return null;
    if (this.defaultInventoryStatusOption && this.defaultInventoryStatusOption.id === statusId) {
      return this.defaultInventoryStatusOption;
    }
    const match = this.inventoryOptions.find(opt => opt.value === statusId);
    if (match) {
      return { id: match.value, nameCode: match.label };
    }
    const label = this.getInventoryStatusLabel(statusId);
    return label ? { id: statusId, nameCode: label } : { id: statusId, nameCode: String(statusId) };
  }

  private createPoDetailFormGroup(row: any, gsrnRow: any = {}): FormGroup {
    const availableId = this.getAvailableInventoryStatusId();
    const availableStockId = this.getAvailableStockStatusId();
    const invStatusId = gsrnRow.invStatusId ?? gsrnRow.invStatus?.id ?? availableId;
    const itemStatusId = gsrnRow.itemStatusId ?? gsrnRow.itemStatus?.id ?? availableStockId;

    const initialStockStatusOption = this.resolveInitialStockStatusOption(itemStatusId, gsrnRow.itemStatus);
    const initialInvStatusOption = this.resolveInitialInventoryStatusOption(invStatusId, gsrnRow.invStatus);

    let itemLabel = '';
    if (row.item && row.item.nameCode) {
      itemLabel = row.item.nameCode;
    } else if (row.itemName) {
      itemLabel = row.itemName;
    }
    const serialArray: string[] = this.extractSerialNumbers(gsrnRow);
    const group = this.fb.group({
      srNo: [{ value: row.srNumber, disabled: true }],
      itemId: [{ value: row.itemId, disabled: true }],
      itemLabel: [{ value: itemLabel, disabled: true }],
      item: row.item ?? gsrnRow.item ?? null,
      itemSubGroupId: [{ value: row.itemSubGroupId, disabled: true }],
      itemCode: [{ value: row.itemCode, disabled: true }],
      itemDescription: [{ value: row.itemName, disabled: true }],
      make: [{ value: row.make, disabled: true }],
      poUom: [{ value: row.Uom, disabled: true }],
      poQuantity: [{ value: row.orderedQuantity, disabled: true }],
      receivedQty: [{ value: row.receivedQuantity, disabled: true }],
      balanceQty: [{ value: row.balanceQuantity, disabled: true }],
      amount: [{ value: gsrnRow.amount ?? row.totalAmount, disabled: true }],
      gsrnUom: [{ value: row.Uom, disabled: true }],
      gsrnRate: [gsrnRow.gsrnRate ?? row.unitRate, [Validators.required, Validators.min(0)]],
      gsrnQty: [{ value: gsrnRow?.gsrnQty ?? row?.balanceQuantity, disabled: false }],
      itemStatusId: [itemStatusId, Validators.required],
      invStatusId: [invStatusId, Validators.required],
      _stockStatusOption: [initialStockStatusOption],
      _invStatusOption: [initialInvStatusOption],
      remarks: [gsrnRow.remarks ?? ''],
      serialNo: [serialArray]
    });
    if (this.isReadOnly) {
      group.disable();
    }
    return group;
  }

  onPoStockStatusSelect(ctrl: any, option: any): void {
    ctrl.get('_stockStatusOption')?.setValue(option);
    ctrl.get('itemStatusId')?.setValue(option?.id ?? null);
    ctrl.get('itemStatusId')?.markAsDirty();
    ctrl.get('itemStatusId')?.markAsTouched();
  }

  onPoInventoryStatusSelect(ctrl: any, option: any): void {
    ctrl.get('_invStatusOption')?.setValue(option);
    ctrl.get('invStatusId')?.setValue(option?.id ?? null);
    ctrl.get('invStatusId')?.markAsDirty();
    ctrl.get('invStatusId')?.markAsTouched();
  }

  onRoStockStatusSelect(ctrl: any, option: any): void {
    ctrl.get('_stockStatusOption')?.setValue(option);
    ctrl.get('itemStatusId')?.setValue(option?.id ?? null);
    ctrl.get('itemStatusId')?.markAsDirty();
    ctrl.get('itemStatusId')?.markAsTouched();
  }

  onRoInventoryStatusSelect(ctrl: any, option: any): void {
    ctrl.get('_invStatusOption')?.setValue(option);
    ctrl.get('invStatusId')?.setValue(option?.id ?? null);
    ctrl.get('invStatusId')?.markAsDirty();
    ctrl.get('invStatusId')?.markAsTouched();
  }

  // Helper to patch PO details table (add rows and set up calculations)
  private patchPoDetailsTable(details: any[], gsrnDetailsMap: any = {}) {
    this.poDetailsTable.clear();
    details.forEach((row: any) => {
      const gsrnRow = gsrnDetailsMap[row.itemId] || {};
      const ctrl = this.createPoDetailFormGroup(row, gsrnRow);
      this.poDetailsTable.push(ctrl);
    });
    setTimeout(() => {
      this.poDetailsTable.controls.forEach((ctrl: any) => {
        ctrl.get('gsrnQty')?.valueChanges.subscribe(() => this.calculatePoDetailAmount(ctrl));
        ctrl.get('gsrnRate')?.valueChanges.subscribe(() => this.calculatePoDetailAmount(ctrl));
      });
    }, 0);
  }

  populatePoDetailsTable(details: any[]) {
    this.patchPoDetailsTable(details);
  }
  editGsrnDetail(index: number) {
    this.tabularVisibility['gsrnDetails'] = true;
    const detail = this.gsrnDetails.at(index).value;
    const stockStatusObj = detail.itemStatus || (detail.itemStatusId ? { id: detail.itemStatusId, nameCode: this.getItemStatusLabel(detail.itemStatusId) } : null);
    const invStatusObj = detail.invStatus || (detail.invStatusId ? { id: detail.invStatusId, nameCode: this.getInventoryStatusLabel(detail.invStatusId) } : null);
    this.selectedManualStockStatusOption = stockStatusObj;
    this.selectedManualInventoryStatusOption = invStatusObj;
    this.gsrnDetailsInputForm.patchValue({
      srNo: detail.srNo,
      itemId: detail.itemId,
      itemCode: detail.itemCode,
      itemSubGroupId: detail.itemSubGroupId,
      itemDescription: detail.itemDescription,
      make: detail.make,
      poUom: detail.poUom,
      poQuantity: detail.poQuantity,
      receivedQty: detail.receivedQty,
      balanceQty: detail.balanceQty,
      gsrnQty: detail.gsrnQty,
      gsrnUom: detail.gsrnUom,
      gsrnRate: detail.gsrnRate,
      amount: detail.amount,
      itemStatusId: detail.itemStatusId,
      invStatusId: detail.invStatusId,
      remarks: detail.remarks
    });
    setTimeout(() => {
      this.gsrnDetailsInputForm.get('itemId')?.setValue(detail.itemId);
    }, 0);
    this.gsrnDetailsEditIndex = index;
    this.updateSrNoForGSRNDetails();
  }

  updateGsrnDetail() {
    if (this.gsrnDetailsInputForm.valid && this.gsrnDetailsEditIndex !== null) {
      const formValue = { ...this.gsrnDetailsInputForm.value };
      const selectedItemId = formValue.itemId;
      const isDuplicate = this.gsrnDetails.controls.some((ctrl, idx) => {
        return idx !== this.gsrnDetailsEditIndex && ctrl.get('itemId')?.value === selectedItemId;
      });
      if (isDuplicate) {
        this.utilityService.showWarn(
          this.t('errorMessages.duplicateItemInGsrnDetails', 'Duplicate item is not allowed in gsrn details. Each item must be unique.')
        );
        return;
      }

      let itemLabel = '';
      if (this.gsrnDetailsInputForm.get('itemId')?.value && this.itemOptions && this.itemOptions.length) {
        const found = this.itemOptions.find((item: any) => item.value === this.gsrnDetailsInputForm.get('itemId')?.value);
        if (found && found.label) itemLabel = found.label;
      }
      this.gsrnDetails.at(this.gsrnDetailsEditIndex).patchValue({ ...formValue, itemLabel });
      this.gsrnDetailsInputForm.reset();
      const availableId = this.getAvailableInventoryStatusId();
      if (availableId) {
        this.gsrnDetailsInputForm.patchValue({ invStatusId: availableId });
      }
      const availableStockId = this.getAvailableStockStatusId();
      if (availableStockId) {
        this.gsrnDetailsInputForm.patchValue({ itemStatusId: availableStockId });
      }
      this.selectedManualStockStatusOption = this.defaultStockStatusOption;
      this.selectedManualInventoryStatusOption = this.defaultInventoryStatusOption;

      this.gsrnDetailsEditIndex = null;
      this.updateSrNoForGSRNDetails();
    }
  }
  cancelGsrnDetailEdit() {
    this.gsrnDetailsInputForm.reset();

    // Reset invStatusId to Available
    const availableId = this.getAvailableInventoryStatusId();
    if (availableId) {
      this.gsrnDetailsInputForm.patchValue({ invStatusId: availableId });
    }
    const availableStockId = this.getAvailableStockStatusId();
    if (availableStockId) {
      this.gsrnDetailsInputForm.patchValue({ itemStatusId: availableStockId });
    }
    this.selectedManualStockStatusOption = this.defaultStockStatusOption;
    this.selectedManualInventoryStatusOption = this.defaultInventoryStatusOption;

    this.gsrnDetailsEditIndex = null;
  }

  deleteGsrnDetail(index: number) {
    this.gsrnDetails.removeAt(index);
    if (this.gsrnDetailsEditIndex === index) {
      this.gsrnDetailsInputForm.reset();

      // Reset invStatusId to Available
      const availableId = this.getAvailableInventoryStatusId();
      if (availableId) {
        this.gsrnDetailsInputForm.patchValue({ invStatusId: availableId });
      }
      const availableStockId = this.getAvailableStockStatusId();
      if (availableStockId) {
        this.gsrnDetailsInputForm.patchValue({ itemStatusId: availableStockId });
      }
      this.selectedManualStockStatusOption = this.defaultStockStatusOption;
      this.selectedManualInventoryStatusOption = this.defaultInventoryStatusOption;

      this.gsrnDetailsEditIndex = null;
    }
    this.updateSrNoForGSRNDetails();
  }

  // Helper to create a GSRN detail FormGroup
  private createGsrnDetailFormGroup(row: any, idx?: number): FormGroup {
    const availableId = this.getAvailableInventoryStatusId();
    const availableStockId = this.getAvailableStockStatusId();
    const invStatusId = row.invStatusId ?? availableId;
    const itemStatusId = row.itemStatusId ?? availableStockId;
    // Always set the full item object from itemOptions if possible
    let itemObj = row.item;
    if (!itemObj && row.itemId) {
      const found = this.itemOptions.find((opt: any) => opt.value === row.itemId);
      if (found && found.fullData) {
        itemObj = found.fullData;
      }
    }
    const serialArray: string[] = this.extractSerialNumbers(row);
    const group = this.fb.group({
      srNo: idx !== undefined ? idx + 1 : row.srNo ?? '',
      itemId: row.itemId ?? null,
      itemLabel: row.itemLabel ?? '',
      itemCode: row.itemCode ?? '',
      item: itemObj ?? null,
      itemSubGroup: row.itemSubGroup ?? null,
      itemStatus: row.itemStatus ?? null,
      itemSubGroupId: row.itemSubGroupId ?? null,
      itemDescription: row.itemDescription ?? '',
      make: row.make ?? '',
      poUom: row.poUom ?? '',
      poQuantity: 0,
      receivedQty: 0,
      balanceQty: 0,
      gsrnQty: row.gsrnQty ?? 0,
      gsrnUom: row.gsrnUom ?? '',
      gsrnRate: row.gsrnRate ?? 0,
      amount: row.amount ?? 0,
      itemStatusId: itemStatusId,
      invStatusId: invStatusId,
      remarks: row.remarks ?? '',
      serialNo: [serialArray]
    });
    if (this.isReadOnly) {
      group.disable();
    }
    return group;
  }

  addGsrnDetail() {
    if (this.gsrnDetailsInputForm.valid) {
      const formValue = { ...this.gsrnDetailsInputForm.value };
      const selectedItemId = formValue.itemId;
      const isDuplicate = this.gsrnDetails.controls.some((ctrl) => {
        return ctrl.get('itemId')?.value === selectedItemId;
      });
      if (isDuplicate) {
        this.utilityService.showWarn(
          this.t('errorMessages.duplicateItemInGsrnDetails', 'Duplicate item is not allowed in gsrn details. Each item must be unique.')
        );
        return;
      }

      let itemLabel = '';
      if (formValue.itemId && this.itemOptions && this.itemOptions.length) {
        const found = this.itemOptions.find((item: any) => item.value === formValue.itemId);
        if (found && found.label) itemLabel = found.label;
      }
      this.gsrnDetails.push(this.createGsrnDetailFormGroup({ ...formValue, itemLabel }));
      this.gsrnDetailsInputForm.reset();
      const availableId = this.getAvailableInventoryStatusId();
      if (availableId) {
        this.gsrnDetailsInputForm.patchValue({ invStatusId: availableId });
      }
      const availableStockId = this.getAvailableStockStatusId();
      if (availableStockId) {
        this.gsrnDetailsInputForm.patchValue({ itemStatusId: availableStockId });
      }

      this.updateSrNoForGSRNDetails();
    }
  }

  calculateAmount() {
    const gsrnQty = this.gsrnDetailsInputForm.get('gsrnQty')?.value || 0;
    const gsrnRate = this.gsrnDetailsInputForm.get('gsrnRate')?.value || 0;
    const amount = gsrnQty * gsrnRate;
    this.gsrnDetailsInputForm.patchValue({ amount });
  }

  patchValuefromItemSelection(itemId: any) {
    if (!itemId) {
      return;
    }
    const isDuplicate = this.gsrnDetails.controls.some((ctrl, idx) => {
      if (this.gsrnDetailsEditIndex !== null && idx === this.gsrnDetailsEditIndex) {
        return false;
      }
      return ctrl.get('itemId')?.value === itemId;
    });
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.duplicateItemInGsrnDetails', 'Duplicate item is not allowed in gsrn details. Each item must be unique.')
      );
    }
    const selectedItem = this.itemOptions.find((item: any) => item.value === itemId);
    if (selectedItem && selectedItem.fullData) {
      const data = selectedItem.fullData;
      this.gsrnDetailsInputForm.patchValue({
        itemCode: data.itemCode ?? '',
        itemDescription: data.description ?? '',
        make: data.oem?.nameCode ?? data.make?.nameCode ?? '',
        poUom: data.uom ?? '',
        gsrnUom: data.uom ?? '',
      });
    }
  }

  isSerialRequired(row: any): boolean {
    let itemObj: any = null;
    if (row.value.item && typeof row.value.item === 'object') {
      itemObj = row.value.item;
    } else if (row.value.itemId) {
      const found = this.itemOptions.find(opt => opt.value === row.value.itemId);
      if (found && found.fullData) itemObj = found.fullData;
    }
    if (!itemObj || typeof itemObj.serialNumber === 'undefined') {
      const found = this.itemOptions.find(opt => opt.value === row.value.itemId);
      if (found && found.fullData && found.fullData.serialNumber === true) {
        return true;
      }
    }
    return !!(itemObj && itemObj.serialNumber === true);
  }

  openSerialDialog(rowIndex: number, isPoTable: boolean = false) {
    const row = isPoTable ? this.poDetailsTable.at(rowIndex) : this.gsrnDetails.at(rowIndex);
    this.serialQty = row.get('gsrnQty')?.value || 0;
    if (!this.serialQty || this.serialQty < 1) {
      this.utilityService.showWarn('Enter a valid Qty first.');
      return;
    }
    this.serialRowIndex = rowIndex;
    this.isPoTableSerial = isPoTable;
    this.isRoTableSerial = false;
    this.serialDialogReadOnly = false;
    const serials = row.get('serialNo')?.value || [];
    this.initialSerials = Array.isArray(serials) ? serials.map((s: any) => String(s)) : [];
    this.serialDialogVisible = true;
  }

  openROSerialDialog(rowIndex: number) {
    const row = this.repairOrderLines.at(rowIndex);
    this.serialQty = row.get('gsrnQty')?.value || 0;
    this.serialRowIndex = rowIndex;
    this.isPoTableSerial = false;
    this.isRoTableSerial = true;
    this.serialDialogReadOnly = true;
    const serials = row.get('serialNo')?.value || [];
    this.initialSerials = Array.isArray(serials) ? serials.map((s: any) => String(s)) : [];
    this.serialDialogVisible = true;
  }


  saveSerials(serials: string[]) {
    if (this.serialRowIndex !== null) {
      if (this.isPoTableSerial) {
        this.poDetailsTable.at(this.serialRowIndex).patchValue({ serialNo: serials });
      } else if (this.isRoTableSerial) {
        this.repairOrderLines.at(this.serialRowIndex).patchValue({ serialNo: serials });
      } else {
        this.gsrnDetails.at(this.serialRowIndex).patchValue({ serialNo: serials });
      }
    }
    this.closeSerialDialog();
  }

  // Close dialog - reset state
  closeSerialDialog() {
    this.serialDialogVisible = false;
    this.serialRowIndex = null;
    this.serialQty = 0;
    this.initialSerials = [];
    this.isPoTableSerial = false;
    this.isRoTableSerial = false;
    this.serialDialogReadOnly = false;
  }

  onSubmitGsrn(isSubmit: boolean = false) {
    if (!this.gsrnForm.valid) return;
    let gsrnDetails: any[] = [];
    if (this.gsrnForm.get('isPo')?.value) {
      // Serial number required validation for PO mode
      for (let i = 0; i < this.poDetailsTable.length; i++) {
        const ctrl = this.poDetailsTable.at(i);
        if (this.isSerialRequired(ctrl) && (!ctrl.get('serialNo')?.value || !Array.isArray(ctrl.get('serialNo')?.value) || ctrl.get('serialNo')?.value.length === 0)) {
          this.utilityService.showWarn('Please add serial numbers for all required items before submitting.');
          return;
        }
      }
      gsrnDetails = this.poDetailsTable.controls.map(ctrl => {
        const { item, itemLabel, _stockStatusOption, _invStatusOption, ...rest } = ctrl.getRawValue();
        return rest;
      });
    } else if (this.isTyreOrderVisible) {
      if (this.tyreOrderLines.length === 0) {
        this.utilityService.showWarn('Please select a Tyre Order with tyres.');
        return;
      }
      gsrnDetails = this.tyreOrderLines.controls.map(ctrl => {
        const val = ctrl.getRawValue();
        const sameTyre = !!val.sameTyre;
        const amount = sameTyre ? 0 : Number(val.amount ?? val.claimAmount ?? val.gsrnRate ?? 0);
        const gsrnQty = Number(val.gsrnQty ?? 1);
        const gsrnRate = sameTyre ? 0 : Number(val.gsrnRate ?? (gsrnQty > 0 ? amount / gsrnQty : amount));

        let serialNo: string[] = [];
        if (sameTyre) {
          if (val.tyreNumber) {
            serialNo = [val.tyreNumber];
          } else if (Array.isArray(val.serialNo) && val.serialNo.length > 0) {
            serialNo = val.serialNo.filter((s: any) => String(s).trim() !== '');
          }
        } else {
          if (Array.isArray(val.serialNo) && val.serialNo.length > 0) {
            serialNo = val.serialNo.filter((s: any) => String(s).trim() !== '');
          } else if (val.serialNumber && String(val.serialNumber).trim() !== '') {
            serialNo = [String(val.serialNumber).trim()];
          } else if (this.isRemould && val.tyreNumber) {
            serialNo = [val.tyreNumber];
          }
        }

        return {
          ...(val.id ? { id: val.id } : {}),
          srNo: val.srNo,
          itemId: val.itemId,
          itemCode: val.itemCode,
          itemSubGroupId: val.itemSubGroupId,
          itemGroupId: val.itemGroupId,
          itemDescription: val.itemDescription || 'For Tyre Module',
          tyreId: val.tyreId,
          sameTyre: sameTyre,
          poUom: this.extractUom(val.poUom) || '',
          poQuantity: val.poQuantity || 1,
          receivedQty: 1,
          balanceQty: 0,
          gsrnQty: gsrnQty,
          gsrnUom: this.extractUom(val.gsrnUom) || '',
          gsrnRate: gsrnRate,
          amount: amount,
          claimAmount: amount,
          itemStatusId: val.itemStatusId,
          invStatusId: val.invStatusId,
          remarks: val.remarks || '',
          serialNo: serialNo
        };
      });
    } else if (this.isRO) {
      if (this.repairOrderLines.length === 0) {
        this.utilityService.showWarn('Please select a Repair Order with items.');
        return;
      }
      gsrnDetails = this.repairOrderLines.controls.map(ctrl => {
        const val = ctrl.getRawValue();
        const amount = Number(val.amount ?? val.gsrnRate ?? 0);
        const gsrnQty = Number(val.gsrnQty ?? 1);
        const gsrnRate = Number(val.gsrnRate ?? (gsrnQty > 0 ? amount / gsrnQty : amount));

        let serialNo: string[] = [];
        if (Array.isArray(val.serialNo) && val.serialNo.length > 0) {
          serialNo = val.serialNo.filter((s: any) => String(s).trim() !== '');
        } else if (val.serialNumber && String(val.serialNumber).trim() !== '') {
          serialNo = [String(val.serialNumber).trim()];
        }

        return {
          ...(val.id ? { id: val.id } : {}),
          srNo: val.srNo,
          itemId: val.itemId,
          itemCode: val.itemCode,
          itemSubGroupId: val.itemSubGroupId,
          itemGroupId: val.itemGroupId,
          itemDescription: val.itemDescription || 'For Repair Order',
          poUom: val.poUom || 'Each',
          poQuantity: val.poQuantity || 1,
          receivedQty: 1,
          balanceQty: 0,
          gsrnQty: gsrnQty,
          gsrnUom: val.gsrnUom || 'Each',
          gsrnRate: gsrnRate,
          amount: amount,
          itemStatusId: val.itemStatusId,
          invStatusId: val.invStatusId,
          remarks: val.remarks || '',
          serialNo: serialNo
        };
      });
    } else {
      // Serial number required validation for non-PO mode
      for (let i = 0; i < this.gsrnDetails.length; i++) {
        const ctrl = this.gsrnDetails.at(i);
        if (this.isSerialRequired(ctrl) && (!ctrl.get('serialNo')?.value || !Array.isArray(ctrl.get('serialNo')?.value) || ctrl.get('serialNo')?.value.length === 0)) {
          this.utilityService.showWarn('Please add serial numbers for all required items before submitting.');
          return;
        }
      }

      // Unique Item validation for non-PO / manual GSRN details
      const seenItemIds = new Set<string>();
      for (let i = 0; i < this.gsrnDetails.length; i++) {
        const itemId = this.gsrnDetails.at(i)?.get('itemId')?.value;
        if (itemId) {
          if (seenItemIds.has(itemId)) {
            this.utilityService.showWarn(
              this.t('errorMessages.duplicateItemInGsrnDetails', 'Duplicate item is not allowed in gsrn details. Each item must be unique.')
            );
            return;
          }
          seenItemIds.add(itemId);
        }
      }

      gsrnDetails = this.gsrnDetails.getRawValue();
      if (!gsrnDetails.length) return;
    }
    const formValue = this.gsrnForm.getRawValue();
    const { tyreOrderLines, repairOrderLines, ...restFormValue } = formValue;
    const payload: any = {
      ...restFormValue,
      gsrnDetails
    };
    if (isSubmit) {
      payload.submit = true;
    }
    const id = (window as any).history.state?.info?.initialValue?.id;
    const action$ = this.isEditMode && id
      ? this.process_service.updateGsrn(id, payload)
      : this.process_service.addGsrn(payload);

    action$.subscribe({
      next: () => {
        this.route.navigate(['/procurement/gsrn']);
      }
    });
  }

  /** Sets or clears the Required validator on tyreOrderId and repairOrderId based on the current GSRN type. */
  private updateTyreOrderValidator(): void {
    const ctrl = this.gsrnForm.get('tyreOrderId');
    if (ctrl) {
      if (this.isTyreOrderVisible) {
        ctrl.setValidators([Validators.required]);
      } else {
        ctrl.clearValidators();
      }
      ctrl.updateValueAndValidity();
    }
    const roCtrl = this.gsrnForm.get('repairOrderId');
    if (roCtrl) {
      if (this.isRO) {
        roCtrl.setValidators([Validators.required]);
      } else {
        roCtrl.clearValidators();
      }
      roCtrl.updateValueAndValidity();
    }
  }

  onGsrnTypeSelect(option: any): void {
    this.selectedGsrnTypeOption = option;
    this.tyreOrderLines.clear();
    this.repairOrderLines.clear();
    if (!option) {
      // Cleared — reset isPo, PO state, and Tyre Order/RO (including auto-fills)
      this.gsrnForm.patchValue({ isPo: null, poId: null, tyreOrderId: null, repairOrderId: null });
      this.selectedTyreOrderOption = null;
      this.selectedRepairOrderOption = null;
      this.selectedVendorOption = null;
      this.selectedBranchOption = null;
      this.selectedStoreOption = null;
      this.poOptions = [];
      this.isAutoFilled = {};
      this.poDetailsTable.clear();
      this.updateTyreOrderValidator();
      return;
    }
    const codeValue: string = (option.codeValue ?? '').trim();
    // Reset tyre order/RO and its auto-filled fields whenever type changes
    this.gsrnForm.patchValue({ tyreOrderId: null, repairOrderId: null, vendorId: null, branchId: null, storeId: null });
    this.selectedTyreOrderOption = null;
    this.selectedRepairOrderOption = null;
    this.selectedVendorOption = null;
    this.selectedBranchOption = null;
    this.selectedStoreOption = null;
    // Clear tyre-order-sourced auto-fills; preserve any PO-sourced ones if applicable
    delete this.isAutoFilled['vendorId'];
    delete this.isAutoFilled['branchId'];
    delete this.isAutoFilled['storeId'];
    if (codeValue === 'PO') {
      // PO flow: set isPo = true; the existing isPo valueChanges subscription loads PO options
      this.gsrnForm.patchValue({ isPo: true });
    } else {
      // Manual / Claim / Remould / any other type → non-PO (manual) GSRN flow
      this.gsrnForm.patchValue({ isPo: false, poId: null });
    }
    // Apply/remove required validator based on whether type is Claim or Remould
    this.updateTyreOrderValidator();
  }

  /**
   * Called when user manually selects or clears a Branch from the lazy dropdown.
   */
  onBranchSelect(option: any): void {
    this.selectedBranchOption = option;
    // When branch changes manually, reset dependent store if not auto-filled
    if (!this.isAutoFilled['storeId']) {
      this.gsrnForm.patchValue({ storeId: null });
      this.selectedStoreOption = null;
    }
  }

  /**
   * Called when the user selects a Tyre Order from the lazy dropdown.
   * Pre-fills Vendor, Branch (location), and Store from the tyre order record and loads details.
   */
  onTyreOrderSelect(option: any): void {
    this.selectedTyreOrderOption = option;
    if (!option) {
      // Cleared — remove tyre-order auto-fills & table
      this.gsrnForm.patchValue({ vendorId: null, branchId: null, storeId: null });
      this.selectedVendorOption = null;
      this.selectedBranchOption = null;
      this.selectedStoreOption = null;
      this.tyreOrderLines.clear();
      delete this.isAutoFilled['vendorId'];
      delete this.isAutoFilled['branchId'];
      delete this.isAutoFilled['storeId'];
      return;
    }

    const vendorId = option.vendorId ?? option.vendor?.id ?? null;
    const branchId = option.locationId ?? option.location?.id ?? option.branchId ?? null;
    const storeId = option.storeId ?? option.store?.id ?? null;

    this.selectedVendorOption = option.vendor || (vendorId ? { id: vendorId, nameCode: option.vendor?.nameCode } : null);
    this.selectedBranchOption = option.location || (branchId ? { id: branchId, nameCode: option.location?.nameCode } : null);
    this.selectedStoreOption = option.store || (storeId ? { id: storeId, storeName: option.store?.storeName } : null);

    // Pre-fill using vendorId, locationId → branchId, storeId from the tyre order
    this.gsrnForm.patchValue({
      vendorId: vendorId,
      branchId: branchId,
      storeId: storeId,
    });
    this.isAutoFilled = {
      ...this.isAutoFilled,
      vendorId: true,
      branchId: true,
      storeId: true,
    };

    if (option.id) {
      this.loadTyreOrderDetail(option.id);
    }
  }

  /**
   * Called when the user selects a Repair Order from the lazy dropdown.
   * Pre-fills Vendor, Branch (location), and Store from the repair order record and loads details.
   */
  onRepairOrderSelect(option: any): void {
    this.selectedRepairOrderOption = option;
    if (!option) {
      // Cleared — remove repair-order auto-fills & table
      this.gsrnForm.patchValue({ vendorId: null, branchId: null, storeId: null });
      this.selectedVendorOption = null;
      this.selectedBranchOption = null;
      this.selectedStoreOption = null;
      this.repairOrderLines.clear();
      delete this.isAutoFilled['vendorId'];
      delete this.isAutoFilled['branchId'];
      delete this.isAutoFilled['storeId'];
      return;
    }

    const vendorId = option.vendorId ?? option.vendor?.id ?? null;
    const branchId = option.locationId ?? option.location?.id ?? option.branchId ?? null;
    const storeId = option.storeId ?? option.store?.id ?? null;

    this.selectedVendorOption = option.vendor || (vendorId ? { id: vendorId, nameCode: option.vendor?.nameCode } : null);
    this.selectedBranchOption = option.location || (branchId ? { id: branchId, nameCode: option.location?.nameCode } : null);
    this.selectedStoreOption = option.store || (storeId ? { id: storeId, storeName: option.store?.storeName } : null);

    // Pre-fill using vendorId, locationId → branchId, storeId from the repair order
    this.gsrnForm.patchValue({
      vendorId: vendorId,
      branchId: branchId,
      storeId: storeId,
    });
    this.isAutoFilled = {
      ...this.isAutoFilled,
      vendorId: true,
      branchId: true,
      storeId: true,
    };

    if (option.id) {
      this.loadRepairOrderDetail(option.id);
    }
  }

  /**
   * Fetches Tyre Order details including tyres list and populates tyreOrderLines.
   */
  loadTyreOrderDetail(tyreOrderId: string, existingGsrnDetails?: any[]): void {
    const payload = {
      include: {
        tyres: {
          include: {
            tyre: {
              select: {
                id: true,
                tyreNumber: true,
                make: true,
                model: true,
                size: true,
                totalKms: true,
                currentKms: true,
                currentDepth: true,
                life: true,
                tyreItem: {
                  select: {
                    id: true,
                    itemCode: true,
                    itemSubGroupId: true,
                    itemGroupId: true,
                    uom: true
                  }
                }
              }
            }
          }
        },
        vendor: {
          select: {
            nameCode: true,
            id: true
          }
        },
        store: {
          select: {
            storeName: true,
            id: true
          }
        },
        location: {
          select: {
            nameCode: true,
            id: true
          }
        }
      }
    };

    this.process_service.getTyreOrderDetail(tyreOrderId, payload).subscribe({
      next: (res: any) => {
        const orderData = res?.data?.data || res?.data || {};
        const tyres = orderData.tyres || [];
        const availableInvId = this.getAvailableInventoryStatusId() ?? (this.inventoryOptions[0]?.value || null);
        const availableStockId = this.getAvailableStockStatusId() ?? (this.itemStatusOptions[0]?.value || null);

        if (orderData.billNo && (!this.selectedTyreOrderOption || !this.selectedTyreOrderOption.billNo)) {
          this.selectedTyreOrderOption = {
            id: orderData.id || tyreOrderId,
            billNo: orderData.billNo,
            ...orderData
          };
        }
        if (!this.selectedVendorOption && orderData.vendor) {
          this.selectedVendorOption = orderData.vendor;
        }
        if (!this.selectedBranchOption && (orderData.location || orderData.branch)) {
          this.selectedBranchOption = orderData.location || orderData.branch;
        }
        if (!this.selectedStoreOption && orderData.store) {
          this.selectedStoreOption = orderData.store;
        }

        this.tyreOrderLines.clear();
        tyres.forEach((item: any, index: number) => {
          const tyre = item.tyre || {};
          const tyreItem = tyre.tyreItem || {};
          const tyreNumber = tyre.tyreNumber || '';
          const targetTyreId = item.tyreId || tyre.id;

          // Accurately match existing detail by tyreId first, then by srNo or index
          let existingDetail: any = null;
          if (targetTyreId && existingGsrnDetails?.length) {
            existingDetail = existingGsrnDetails.find((d: any) => d.tyreId === targetTyreId);
          }
          if (!existingDetail && existingGsrnDetails?.length) {
            existingDetail = existingGsrnDetails.find((d: any) => d.srNo === (index + 1)) || existingGsrnDetails[index];
          }

          const serialList = this.extractSerialNumbers(existingDetail);
          const existingSerial = serialList[0] || '';

          const sameTyre = existingDetail?.sameTyre != null
            ? Boolean(existingDetail.sameTyre)
            : (existingDetail?.isSameTyre != null
              ? Boolean(existingDetail.isSameTyre)
              : (this.isClaim && !!tyreNumber && existingSerial === tyreNumber));

          const initialClaimAmount = existingDetail != null
            ? Number(existingDetail.claimAmount ?? existingDetail.amount ?? existingDetail.gsrnRate ?? 0)
            : (this.isRemould ? 0 : (item.claimAmount ?? 0));

          const initialAmount = existingDetail != null
            ? Number(existingDetail.amount ?? existingDetail.claimAmount ?? existingDetail.gsrnRate ?? 0)
            : (this.isRemould ? 0 : (item.claimAmount ?? 0));

          const initialRate = existingDetail != null
            ? Number(existingDetail.gsrnRate ?? existingDetail.amount ?? existingDetail.claimAmount ?? 0)
            : (this.isRemould ? 0 : (item.claimAmount ?? 0));

          const initialSerialNumber = this.isRemould
            ? (existingSerial || tyreNumber || '')
            : (sameTyre ? tyreNumber : (existingSerial || ''));

          const initialSerialNo: string[] = sameTyre
            ? (tyreNumber ? [tyreNumber] : [])
            : (this.isRemould
              ? (existingSerial ? [existingSerial] : (tyreNumber ? [tyreNumber] : []))
              : (initialSerialNumber ? [initialSerialNumber] : (existingSerial ? [existingSerial] : [])));

          const remarksVal = existingDetail?.remarks != null ? existingDetail.remarks : (item.remarks ?? '');

          const tyreUom = this.extractUom(tyreItem.uom) || this.extractUom(tyre.uom);
          const resolvedGsrnUom = tyreUom || this.extractUom(existingDetail?.gsrnUom) || this.extractUom(existingDetail?.poUom) || 'Each';
          const resolvedPoUom = tyreUom || this.extractUom(existingDetail?.poUom) || 'Each';

          const group = this.fb.group({
            id: [existingDetail?.id || null],
            srNo: [index + 1],
            orderId: [item.orderId || tyreOrderId],
            tyreOrderItemId: [item.id || null],
            tyreId: [targetTyreId || null],
            sameTyre: [sameTyre],
            tyreNumber: [tyreNumber],
            make: [tyre.make || existingDetail?.make || ''],
            model: [tyre.model || ''],
            size: [tyre.size || ''],
            totalKms: [tyre.totalKms ?? 0],
            currentKms: [tyre.currentKms ?? 0],
            currentDepth: [tyre.currentDepth ?? null],
            life: [tyre.life ?? 0],
            itemId: [tyreItem.id || existingDetail?.itemId || null, Validators.required],
            itemCode: [tyreItem.itemCode || existingDetail?.itemCode || ''],
            itemSubGroupId: [tyreItem.itemSubGroupId || existingDetail?.itemSubGroupId || null],
            itemGroupId: [tyreItem.itemGroupId || existingDetail?.itemGroupId || null],
            itemDescription: [existingDetail?.itemDescription || 'For Tyre Module'],
            poUom: [resolvedPoUom],
            poQuantity: [1],
            receivedQty: [1],
            balanceQty: [0],
            gsrnQty: [existingDetail?.gsrnQty ?? 1],
            gsrnUom: [resolvedGsrnUom],
            gsrnRate: [sameTyre ? 0 : initialRate, [Validators.min(0)]],
            claimAmount: [sameTyre ? 0 : initialClaimAmount, [Validators.min(0)]],
            amount: [sameTyre ? 0 : initialAmount, [Validators.required, Validators.min(0)]],
            serialNumber: [initialSerialNumber],
            itemStatusId: [existingDetail?.itemStatusId ?? availableStockId, Validators.required],
            invStatusId: [existingDetail?.invStatusId ?? availableInvId, Validators.required],
            stockStatus: [existingDetail?.itemStatus?.nameCode || existingDetail?.itemStatus?.status || tyre.stockStatus?.nameCode || tyre.stockStatus?.status || ''],
            inventoryStatus: [existingDetail?.invStatus?.nameCode || tyre.inventoryStatus?.nameCode || tyre.inventoryStatus?.status || ''],
            remarks: [remarksVal],
            serialNo: this.fb.control<string[]>(initialSerialNo)
          });

          group.get('sameTyre')?.valueChanges.subscribe((isSame) => {
            if (isSame) {
              const currentTyreNo = group.get('tyreNumber')?.value || tyreNumber;
              group.patchValue({
                claimAmount: 0,
                amount: 0,
                gsrnRate: 0,
                serialNumber: currentTyreNo,
                serialNo: currentTyreNo ? [currentTyreNo] : []
              }, { emitEvent: false });
            } else {
              group.patchValue({
                serialNumber: '',
                serialNo: []
              }, { emitEvent: false });
            }
          });

          group.get('serialNumber')?.valueChanges.subscribe((sn) => {
            if (!group.get('sameTyre')?.value) {
              const val = (sn ?? '').trim();
              group.patchValue({ serialNo: val ? [val] : [] }, { emitEvent: false });
            }
          });

          group.get('amount')?.valueChanges.subscribe(amt => {
            if (group.get('sameTyre')?.value) return;
            const numAmt = Number(amt) || 0;
            const qty = Number(group.get('gsrnQty')?.value) || 1;
            const rate = qty > 0 ? (numAmt / qty) : numAmt;
            group.patchValue({ gsrnRate: rate, claimAmount: numAmt }, { emitEvent: false });
          });
          group.get('gsrnRate')?.valueChanges.subscribe(rate => {
            if (group.get('sameTyre')?.value) return;
            const numRate = Number(rate) || 0;
            const qty = Number(group.get('gsrnQty')?.value) || 1;
            group.patchValue({ amount: numRate * qty, claimAmount: numRate * qty }, { emitEvent: false });
          });
          group.get('claimAmount')?.valueChanges.subscribe(cAmount => {
            if (group.get('sameTyre')?.value) return;
            const numAmt = Number(cAmount) || 0;
            const qty = Number(group.get('gsrnQty')?.value) || 1;
            const rate = qty > 0 ? (numAmt / qty) : numAmt;
            group.patchValue({ gsrnRate: rate, amount: numAmt }, { emitEvent: false });
          });

          if (this.isReadOnly) {
            group.disable();
          }
          this.tyreOrderLines.push(group);
        });
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || 'Failed to load tyre order details');
      }
    });
  }

  loadRepairOrderDetail(repairOrderId: string, existingGsrnDetails?: any[]): void {
    const payload = {
      include: {
        repairOrderSerials: true,
        repairOrderItems: {
          include: {
            item: {
              select: {
                id: true,
                itemCode: true,
                nameCode: true,
                serialNumber: true,
                itemSubGroupId: true,
                itemGroupId: true
              }
            }
          }
        },
        vendor: { select: { nameCode: true, id: true } },
        store: { select: { storeName: true, id: true } },
        location: { select: { nameCode: true, id: true } }
      }
    };

    this.process_service.getRepairOrderDetail(repairOrderId, payload).subscribe({
      next: (res: any) => {
        const orderData = res?.data?.data || res?.data || {};
        const items = orderData.repairOrderItems || [];
        const availableInvId = this.getAvailableInventoryStatusId() ?? (this.inventoryOptions[0]?.value || null);
        const availableStockId = this.getAvailableStockStatusId() ?? (this.itemStatusOptions[0]?.value || null);

        if (orderData.roNumber && (!this.selectedRepairOrderOption || !this.selectedRepairOrderOption.roNumber)) {
          this.selectedRepairOrderOption = {
            id: orderData.id || repairOrderId,
            roNumber: orderData.roNumber,
            ...orderData
          };
        }
        if (!this.selectedVendorOption && orderData.vendor) {
          this.selectedVendorOption = orderData.vendor;
        }
        if (!this.selectedBranchOption && (orderData.location || orderData.branch)) {
          this.selectedBranchOption = orderData.location || orderData.branch;
        }
        if (!this.selectedStoreOption && orderData.store) {
          this.selectedStoreOption = orderData.store;
        }

        this.repairOrderLines.clear();
        const roSerials = orderData.repairOrderSerials || [];
        items.forEach((item: any, index: number) => {
          const itemData = item.item || {};
          let existingDetail: any = null;
          if (existingGsrnDetails?.length) {
            existingDetail = existingGsrnDetails.find((d: any) => d.srNo === (index + 1)) || existingGsrnDetails[index];
          }

          const initialAmount = existingDetail != null
            ? Number(existingDetail.amount ?? existingDetail.gsrnRate ?? 0)
            : 0;

          const gsrnQty = existingDetail != null ? Number(existingDetail.gsrnQty) : (item.dispatchQty || 1);
          const remarks = existingDetail != null ? existingDetail.remarks : (item.remark || item.reason || '');

          let serialArray = this.extractSerialNumbers(existingDetail);
          if (!serialArray || serialArray.length === 0) {
            if (roSerials && roSerials.length > 0) {
              const matchedSerials = roSerials
                .filter((s: any) => s.itemId === itemData.id || s.repairOrderItemId === item.id)
                .map((s: any) => s.serialNo || s.serialNumber);
              if (matchedSerials.length > 0) {
                serialArray = matchedSerials;
              } else if (typeof roSerials[0] === 'string') {
                serialArray = roSerials;
              }
            }
          }
          const existingSerial = serialArray[0] || '';
          const roStockStatusId = existingDetail?.itemStatusId ?? availableStockId;
          const roInvStatusId = existingDetail?.invStatusId ?? availableInvId;
          const initialStockStatusOption = this.resolveInitialStockStatusOption(roStockStatusId, existingDetail?.itemStatus || item.stockStatus);
          const initialInvStatusOption = this.resolveInitialInventoryStatusOption(roInvStatusId, existingDetail?.invStatus || item.inventoryStatus);

          const group = this.fb.group({
            id: [existingDetail?.id || null],
            srNo: [index + 1],
            orderId: [item.repairOrderId || repairOrderId],
            itemId: [itemData.id, Validators.required],
            item: [itemData],
            itemCode: [itemData.itemCode || ''],
            itemLabel: [itemData.nameCode || ''],
            itemSubGroupId: [itemData.itemSubGroupId || null],
            itemGroupId: [itemData.itemGroupId || null],
            itemDescription: [existingDetail?.itemDescription || 'For Repair Order'],
            poUom: [item.uom || 'Each'],
            poQuantity: [item.dispatchQty || 1],
            receivedQty: [1],
            balanceQty: [0],
            gsrnQty: [gsrnQty, [Validators.required, Validators.min(0)]],
            gsrnUom: [item.uom || 'Each'],
            gsrnRate: [initialAmount, [Validators.min(0)]],
            amount: [initialAmount, [Validators.required, Validators.min(0)]],
            serialNumber: [existingSerial || itemData.serialNumber || ''],
            itemStatusId: [roStockStatusId, Validators.required],
            invStatusId: [roInvStatusId, Validators.required],
            _stockStatusOption: [initialStockStatusOption],
            _invStatusOption: [initialInvStatusOption],
            stockStatus: [existingDetail?.itemStatus?.nameCode || existingDetail?.itemStatus?.status || item.stockStatus?.nameCode || item.stockStatus?.status || ''],
            inventoryStatus: [existingDetail?.invStatus?.nameCode || item.inventoryStatus?.nameCode || item.inventoryStatus?.status || ''],
            remarks: [remarks],
            serialNo: this.fb.control<string[]>(serialArray)
          });

          group.get('amount')?.valueChanges.subscribe(amt => {
            const numAmt = Number(amt) || 0;
            const qty = Number(group.get('gsrnQty')?.value) || 1;
            const rate = qty > 0 ? (numAmt / qty) : numAmt;
            group.patchValue({ gsrnRate: rate }, { emitEvent: false });
          });

          group.get('gsrnRate')?.valueChanges.subscribe(rate => {
            const numRate = Number(rate) || 0;
            const qty = Number(group.get('gsrnQty')?.value) || 1;
            group.patchValue({ amount: numRate * qty }, { emitEvent: false });
          });

          group.get('serialNumber')?.valueChanges.subscribe((sn) => {
            const val = (sn ?? '').trim();
            group.patchValue({ serialNo: val ? [val] : [] }, { emitEvent: false });
          });

          if (this.isReadOnly) {
            group.disable();
          }
          this.repairOrderLines.push(group);
        });
      },
      error: (err: any) => {
        this.utilityService.showError(err?.error?.message || 'Failed to load repair order details');
      }
    });
  }

  /**
   * Called when user selects or clears a GSRN Basis from the lazy dropdown.
   */
  onGsrnBasisSelect(option: any): void {
    this.selectedGsrnBasisOption = option;
  }

  fetchAndPatchGsrn(id: string) {
    const include = {
      include: {
        gsrnDetails: {
          include: {
            item: { select: { nameCode: true, serialNumber: true, uom: true } },
            itemSubGroup: { select: { nameCode: true } },
            itemStatus: { select: { status: true, code: true, id: true, nameCode: true } },
            invStatus: { select: { status: true, code: true, id: true, nameCode: true } },
            gsrnSerial: true
          }
        },
        vendor: { select: { id: true, nameCode: true } },
        itemNature: { select: { codeValue: true } },
        branch: { select: { id: true, nameCode: true } },
        store: { select: { id: true, storeName: true } },
        gsrnBasis: { select: { id: true, codeValue: true } },
        GSRNType: { select: { id: true, codeValue: true } },
        gsrnType: { select: { id: true, codeValue: true } },
        tyreOrder: { select: { id: true, billNo: true } },
        po: {
          select: {
            poNumber: true,
            PODetails: true,
            vendorId: true,
            itemGroupId: true,
            branchId: true,
            deliveryStoreId: true,
            vendor: { select: { id: true, nameCode: true } },
            branch: { select: { id: true, nameCode: true } },
            deliveryStore: { select: { id: true, storeName: true } }
          }
        }
      }
    }
    this.process_service.detailGsrn(id, include).subscribe((res: any) => {
      const data = res?.data?.data;
      if (!data) return;
      const gsrnTypeObj = data.GSRNType || data.gsrnType || (data.GSRNTypeId ? { id: data.GSRNTypeId } : null);
      this.selectedGsrnTypeOption = gsrnTypeObj;
      // Derive isPo from the GSRNType codeValue so the correct flow is shown on edit/view
      const gsrnTypeCodeValue: string = (gsrnTypeObj?.codeValue ?? '').trim();
      const derivedIsPo = gsrnTypeCodeValue === 'PO' ? true : (gsrnTypeCodeValue ? false : (data.isPo ?? null));

      this.selectedVendorOption = data.vendor || data.po?.vendor || (data.vendorId ? { id: data.vendorId, nameCode: data.vendor?.nameCode } : null);
      this.selectedBranchOption = data.branch || data.po?.branch || (data.branchId ? { id: data.branchId, nameCode: data.branch?.nameCode } : null);
      this.selectedStoreOption = data.store || data.po?.deliveryStore || (data.storeId ? { id: data.storeId, storeName: data.store?.storeName } : null);
      const gsrnBasisObj = data.gsrnBasis || (data.gsrnBasisId ? { id: data.gsrnBasisId, codeValue: data.gsrnBasis?.codeValue } : null);
      this.selectedGsrnBasisOption = gsrnBasisObj;
      if (data.tyreOrder || data.tyreOrderId) {
        const tId = data.tyreOrderId || data.tyreOrder?.id;
        this.selectedTyreOrderOption = data.tyreOrder || { id: tId, billNo: data.tyreOrder?.billNo };
        if (tId) {
          this.loadTyreOrderDetail(tId, data.gsrnDetails);
        }
        this.isAutoFilled = {
          ...this.isAutoFilled,
          vendorId: true,
          branchId: true,
          storeId: true
        };
      }

      if (data.repairOrder || data.repairOrderId) {
        const rId = data.repairOrderId || data.repairOrder?.id;
        this.selectedRepairOrderOption = data.repairOrder || { id: rId, roNumber: data.repairOrder?.roNumber };
        // We no longer call loadRepairOrderDetail here. Instead, we map data.gsrnDetails directly below.
        this.isAutoFilled = {
          ...this.isAutoFilled,
          vendorId: true,
          branchId: true,
          storeId: true
        };
      }

      // Patch main form fields
      this.gsrnForm.patchValue({
        gsrnTypeId: data.gsrnTypeId ?? data.GSRNTypeId ?? data.GSRNType?.id ?? data.gsrnType?.id ?? null,
        isPo: derivedIsPo,
        poId: data.poId ?? null,
        tyreOrderId: data.tyreOrderId ?? null,
        repairOrderId: data.repairOrderId ?? null,
        vendorId: data.vendorId ?? null,
        itemGroupId: data.itemGroupId ?? null,
        branchId: data.branchId ?? null,
        storeId: data.storeId ?? null,
        gsrnDate: data.gsrnDate ? new Date(data.gsrnDate) : null,
        gsrnBasisId: data.gsrnBasisId ?? null,
        deliveryChallan: data.deliveryChallan ?? '',
        deliveryChallanDate: data.deliveryChallanDate ? new Date(data.deliveryChallanDate) : null,
        invoice: data.invoice ?? '',
        invoiceDate: data.invoiceDate ? new Date(data.invoiceDate) : null,
        description: data.description ?? '',
      });
      // Sync required validator for tyreOrderId based on loaded type
      this.updateTyreOrderValidator();


      // If GSRNType is PO and PO details exist, patch PO Details table
      if (derivedIsPo && data.po && Array.isArray(data.po.PODetails) && data.po.PODetails.length > 0) {
        // Map gsrnDetails by itemId for quick lookup
        const gsrnDetailsMap = (data.gsrnDetails || []).reduce((acc: any, row: any) => {

          if (row.itemId != null) acc[row.itemId] = row;
          return acc;
        }, {});
        this.patchPoDetailsTable(data.po.PODetails, gsrnDetailsMap);
      } else if (data.repairOrder || data.repairOrderId) {
        this.repairOrderLines.clear();
        (data.gsrnDetails || []).forEach((row: any, index: number) => {
          const initialAmount = Number(row.amount ?? row.gsrnRate ?? 0);
          const gsrnQty = Number(row.gsrnQty ?? 1);
          const remarks = row.remarks || '';
          const serialArray = this.extractSerialNumbers(row);
          const rId = data.repairOrderId || data.repairOrder?.id;
          const roStockStatusId = row.itemStatusId ?? this.getAvailableStockStatusId();
          const roInvStatusId = row.invStatusId ?? this.getAvailableInventoryStatusId();
          const initialStockStatusOption = this.resolveInitialStockStatusOption(roStockStatusId, row.itemStatus);
          const initialInvStatusOption = this.resolveInitialInventoryStatusOption(roInvStatusId, row.invStatus);

          const group = this.fb.group({
            id: [row.id || null],
            srNo: [row.srNo || index + 1],
            orderId: [row.repairOrderId || rId || null],
            itemId: [row.itemId, Validators.required],
            item: [row.item || null],
            itemCode: [row.itemCode || row.item?.itemCode || ''],
            itemLabel: [row.itemLabel || row.item?.nameCode || ''],
            itemSubGroupId: [row.itemSubGroupId || row.item?.itemSubGroupId || null],
            itemGroupId: [row.itemGroupId || row.item?.itemGroupId || null],
            itemDescription: [row.itemDescription || 'For Repair Order'],
            poUom: [row.poUom || 'Each'],
            poQuantity: [row.poQuantity || 1],
            receivedQty: [row.receivedQty || 1],
            balanceQty: [row.balanceQty || 0],
            gsrnQty: [gsrnQty, [Validators.required, Validators.min(0)]],
            gsrnUom: [row.gsrnUom || 'Each'],
            gsrnRate: [row.gsrnRate || initialAmount, [Validators.min(0)]],
            amount: [initialAmount, [Validators.required, Validators.min(0)]],
            serialNumber: [serialArray[0] || ''],
            itemStatusId: [roStockStatusId, Validators.required],
            invStatusId: [roInvStatusId, Validators.required],
            _stockStatusOption: [initialStockStatusOption],
            _invStatusOption: [initialInvStatusOption],
            stockStatus: [row.itemStatus?.nameCode || row.itemStatus?.status || ''],
            inventoryStatus: [row.invStatus?.nameCode || ''],
            remarks: [remarks],
            serialNo: this.fb.control<string[]>(serialArray)
          });

          group.get('amount')?.valueChanges.subscribe(amt => {
            const numAmt = Number(amt) || 0;
            const qty = Number(group.get('gsrnQty')?.value) || 1;
            const rate = qty > 0 ? (numAmt / qty) : numAmt;
            group.patchValue({ gsrnRate: rate }, { emitEvent: false });
          });

          group.get('gsrnRate')?.valueChanges.subscribe(rate => {
            const numRate = Number(rate) || 0;
            const qty = Number(group.get('gsrnQty')?.value) || 1;
            group.patchValue({ amount: numRate * qty }, { emitEvent: false });
          });

          group.get('serialNumber')?.valueChanges.subscribe((sn) => {
            const val = (sn ?? '').trim();
            group.patchValue({ serialNo: val ? [val] : [] }, { emitEvent: false });
          });

          this.repairOrderLines.push(group);
        });
      } else if (data.tyreOrder || data.tyreOrderId) {
        // tyreOrderLines are already populated by loadTyreOrderDetail above
      } else {
        this.gsrnDetails.clear();
        (data.gsrnDetails || []).forEach((row: any, idx: number) => {
          let itemLabel = row.itemLabel;
          if ((!itemLabel || itemLabel === '') && row.item && row.item.nameCode) {
            itemLabel = row.item.nameCode;
          } else if ((!itemLabel || itemLabel === '') && row.itemDescription) {
            itemLabel = row.itemDescription;
          }
          this.gsrnDetails.push(this.createGsrnDetailFormGroup({ ...row, itemLabel }, idx));
        });
      }

      if (this.isReadOnly) {
        this.gsrnForm.disable();
        this.poDetailsTable.disable();
        this.gsrnDetails.disable();
        this.tyreOrderLines.disable();
        this.repairOrderLines.disable();
        this.gsrnDetailsInputForm.disable();
      }
    });
  }

  onCancel(): void {
    this.route.navigate(['/procurement/gsrn']);
  }
  onReset(): void {
    this.selectedGsrnTypeOption = null;
    this.selectedTyreOrderOption = null;
    this.selectedRepairOrderOption = null;
    this.selectedVendorOption = null;
    this.selectedBranchOption = null;
    this.selectedStoreOption = null;
    this.selectedGsrnBasisOption = null;
    this.isAutoFilled = {};
    this.gsrnForm.reset();
    this.gsrnDetails.clear();
    this.tyreOrderLines.clear();
    this.repairOrderLines.clear();
    this.gsrnDetailsInputForm.reset();
    const availableId = this.getAvailableInventoryStatusId();
    if (availableId) {
      this.gsrnDetailsInputForm.patchValue({ invStatusId: availableId });
    }
    const availableStockId = this.getAvailableStockStatusId();
    if (availableStockId) {
      this.gsrnDetailsInputForm.patchValue({ itemStatusId: availableStockId });
    }
    this.selectedManualStockStatusOption = this.defaultStockStatusOption;
    this.selectedManualInventoryStatusOption = this.defaultInventoryStatusOption;
  }

  getItemSubGroupLabel(id: number): string {
    const item = this.itemSubGroupOptions.find(m => m.value === id);
    return item ? (item.label) : id?.toString() || '';
  }

  getItemLabel(id: number): string {
    const item = this.itemOptions.find(m => m.value === id);
    return item ? (item.label) : id?.toString() || '';
  }
  getItemStatusLabel(id: number | string): string {
    const status = this.itemStatusOptions.find(m => m.value === id || m.value === Number(id));
    return status ? status.label : '';
  }
  getInventoryStatusLabel(id: number | string): string {
    const status = this.inventoryOptions.find(m => m.value === id || m.value === Number(id));
    return status ? status.label : '';
  }

  extractUom(uomVal: any): string {
    if (!uomVal) return '';
    if (typeof uomVal === 'string') return uomVal;
    if (typeof uomVal === 'object') {
      const nested = uomVal.codeValue || uomVal.nameCode || uomVal.name || uomVal.uomName || uomVal.uom || '';
      if (typeof nested === 'object') {
        return this.extractUom(nested);
      }
      return String(nested);
    }
    return String(uomVal);
  }

  getGsrnBasisLabel(id: number): string {
    if (this.selectedGsrnBasisOption && (this.selectedGsrnBasisOption.id === id || !id)) {
      return this.selectedGsrnBasisOption.codeValue || '';
    }
    const basis = this.gsrnBasisOptions.find(m => m.value === id);
    return basis ? (basis.label) : id?.toString() || '';
  }
  get isSaveDisabled(): boolean {
    if (!this.gsrnForm?.valid) return true;
    if (this.gsrnForm.get('isPo')?.value) {
      // For PO mode, all PO table rows must be valid
      return !this.poDetailsTable.controls.every(ctrl => ctrl.valid);
    } else if (this.isTyreOrderVisible) {
      // For Claim/Remould mode, must have tyre order lines and all must be valid
      return this.tyreOrderLines.length === 0 || !this.tyreOrderLines.controls.every(ctrl => ctrl.valid);
    } else if (this.isRO) {
      // For RO mode, must have repair order lines and all must be valid
      return this.repairOrderLines.length === 0 || !this.repairOrderLines.controls.every(ctrl => ctrl.valid);
    } else {
      // For non-PO, must have at least one detail row
      return this.gsrnDetails.length === 0;
    }
  }
}




