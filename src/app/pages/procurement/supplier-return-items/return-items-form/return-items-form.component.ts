import {
  Component, inject, OnInit, OnDestroy, AfterViewInit,
  ChangeDetectionStrategy, ChangeDetectorRef, ViewChild, TemplateRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, FormArray, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { DropdownModule } from 'primeng/dropdown';
import { DialogModule } from 'primeng/dialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import {
  SortableFilterTableComponent,
  SortableFilterColumn
} from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { VENDOR_ENDPOINTS, GSRN_ENDPOINTS, LOCATION_ENDPOINTS } from '@/apiEndPoint';
import { ProcurementService } from '../../procurement.service';

export interface ReturnTableRow {
  control: FormGroup;
  index: number;
  srNo: number;
  sheetId: string;
  gsrnId: string;
  gsrnNumber: string;
  gsrnDetailId: string;
  deliveryChallan: string;
  invoice: string;
  itemGroupId: string;
  itemSubGroupId: string;
  itemId: string;
  itemCode: string;
  itemLabel: string;
  itemDescription: string;
  itemSubGroupName: string;
  make: string;
  onHandQty: number;
  gsrnQty: number;
  returnQty: number;
  gsrnUom: string;
  uom: string;
  gsrnRate: number;
  rate: number;
  amount: number;
  stockStatus: string;
  defectReason: string;
  remarks: string;
  serialNo: string[];
  serialNos: string[];
  isSerialized: boolean;
  item?: any;
}

export interface AvailableGSRNItem {
  gsrnDetailId: string;
  itemId: string;
  itemGroupId?: string;
  itemSubGroupId?: string;
  itemLabel: string;
  itemCode: string;
  itemDescription: string;
  deliveryChallan?: string;
  invoice?: string;
  itemSubGroupName?: string;
  isSerialized: boolean;
  totalGsrnQty: number;
  uom: string;
  rate: number;
  make: string;
  item?: any;
  gsrnNumbers: string[];
  existingSerials: string[];
}

export interface GsrnSheet {
  id: string;
  gsrnNumber: string;
  branchId?: string;
  itemGroupId?: string;
  deliveryChallan?: string;
  invoice?: string;
  poNumber?: string;
  gsrnDate?: string;
  formattedDate?: string;
  branchName?: string;
  storeName?: string;
  isCollapsed: boolean;
  isLoading: boolean;

  // Available items in this document / GSRN
  availableItems: AvailableGSRNItem[];
  availableItemOptions: { label: string; value: string; data: AvailableGSRNItem }[];

  // Add-item controls state for this sheet
  selectedItemId: string | null;
  selectedGSRNItem: AvailableGSRNItem | null;
  onHandStockQty: number | null;
  onHandUom: string;
  isLoadingOnHand: boolean;
  newItemReturnQty: number | null;
  newItemDefectReason: string;
  newItemSerials: string[];

  // Items added to return for this sheet
  tableRows: ReturnTableRow[];
  isAllSelected: boolean;
  editingRow?: ReturnTableRow | null;
}

@Component({
  selector: 'app-return-items-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CardModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    DatePickerModule,
    CheckboxModule,
    ToastModule,
    TooltipModule,
    TagModule,
    DropdownModule,
    DialogModule,
    ProgressSpinnerModule,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './return-items-form.component.html',
  styleUrl: './return-items-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReturnItemsFormComponent implements OnInit, AfterViewInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private procurementService = inject(ProcurementService);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  readonly t = this.translationService.translate.bind(this.translationService);

  returnForm!: FormGroup;
  isEditMode = false;
  isReadOnly = false;
  isSubmitting = false;

  recordId: string | null = null;
  selectedBranchId: string | null = null;
  returnUrl = '/procurement/return-items';

  // Vendor lazy dropdown config
  readonly vendorEndpoint = VENDOR_ENDPOINTS.GET_ALL;
  readonly vendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true },
    include: { status: { select: { codeValue: true } } },
    filters: { status: { codeValue: 'Approved' } }
  };
  selectedVendorOption: any = null;

  // Branch lazy dropdown config
  readonly branchEndpoint = LOCATION_ENDPOINTS.GET_ALL;
  readonly branchPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    select: { id: true, nameCode: true }
  };
  selectedBranchOption: any = null;

  // GSRN lazy multiselect config
  readonly gsrnEndpoint = GSRN_ENDPOINTS.GET_ALL;
  selectedGsrns: any[] = [];
  selectedGsrnIds: string[] = [];

  gsrnPayload: any = {
    sortBy: 'id',
    sortOrder: 'desc',
    select: {
      id: true,
      gsrnNumber: true,
      gsrnDate: true,
      vendorId: true,
      itemGroupId: true,
      deliveryChallan: true,
      invoice: true,
      po: {
        select: {
          id: true,
          poNumber: true
        }
      }
    },
    filters: {}
  };

  gsrnCustomSearchFilter = (searchTerm: string): any => {
    const term = (searchTerm || '').trim();
    if (!term) return {};

    return {
      OR: [
        {
          deliveryChallan: {
            contains: term,
            mode: 'insensitive'
          }
        },
        {
          invoice: {
            contains: term,
            mode: 'insensitive'
          }
        },
        {
          po: {
            poNumber: {
              contains: term,
              mode: 'insensitive'
            }
          }
        },
        {
          gsrnNumber: {
            contains: term,
            mode: 'insensitive'
          }
        }
      ]
    };
  };

  gsrnClientFilter = (option: any, searchTerm: string): boolean => {
    if (!searchTerm) return true;
    const lower = searchTerm.toLowerCase();
    const label = String(option?.label ?? '').toLowerCase();
    const challan = String(option?.deliveryChallan ?? '').toLowerCase();
    const invoice = String(option?.invoice ?? '').toLowerCase();
    const poNum = String(option?.po?.poNumber ?? option?.poNumber ?? '').toLowerCase();
    const gsrnNum = String(option?.gsrnNumber ?? '').toLowerCase();

    return (
      label.includes(lower) ||
      challan.includes(lower) ||
      invoice.includes(lower) ||
      poNum.includes(lower) ||
      gsrnNum.includes(lower)
    );
  };

  formatDocumentLabel(doc: any, withDate: boolean = false): string {
    if (!doc) return '';
    const parts: string[] = [];
    const dc = doc.deliveryChallan || doc.gsrn?.deliveryChallan;
    const inv = doc.invoice || doc.gsrn?.invoice;
    const poNum = doc.po?.poNumber || doc.poNumber || doc.gsrn?.po?.poNumber;

    if (dc) {
      parts.push(`Delivery Challan: ${dc}`);
    }
    if (inv) {
      parts.push(`Invoice: ${inv}`);
    }
    if (poNum) {
      parts.push(`PO: ${poNum}`);
    }

    let dateStr = '';
    const rawDate = doc.gsrnDate || doc.gsrn?.gsrnDate;
    if (withDate && rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        dateStr = d.toLocaleDateString();
      }
    }

    if (parts.length > 0) {
      const base = parts.join(' | ');
      return dateStr ? `${base} (${dateStr})` : base;
    }

    // Only fallback if none of Delivery Challan, Invoice, or PO are present
    const num = doc.gsrnNumber || doc.gsrnNo || doc.documentNumber || (doc.id || doc.value ? `Doc #${doc.id || doc.value}` : '');
    return dateStr ? `${num} (${dateStr})` : `${num}`;
  }

  gsrnResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    return list.map((item: any) => {
      const label = this.formatDocumentLabel(item, true);
      return {
        ...item,
        label,
        value: item.id
      };
    });
  };

  // Dedicated Collapsible Sheets for each selected GSRN
  gsrnSheets: GsrnSheet[] = [];

  // Sortable filter table column definitions
  tableColumns: SortableFilterColumn[] = [
    { key: 'select', header: '', sortable: false, filterable: false, minWidth: '3.5rem', align: 'center' },
    { key: 'srNo', header: '#', sortable: true, filterable: true, minWidth: '3.5rem', align: 'center' },
    { key: 'itemLabel', header: 'Item', sortable: true, filterable: true, minWidth: '12rem' },
    { key: 'itemCode', header: 'Item Code', sortable: true, filterable: true, minWidth: '8rem' },
    { key: 'itemSubGroupName', header: 'Item Sub Group', sortable: true, filterable: true, minWidth: '10rem' },
    { key: 'onHandQty', header: 'Available Stock (AVL)', sortable: true, filterable: true, minWidth: '9rem', align: 'center' },
    { key: 'returnQty', header: 'Return Qty', sortable: false, filterable: false, minWidth: '7.5rem', align: 'center' },
    { key: 'gsrnUom', header: 'UOM', sortable: true, filterable: true, minWidth: '5rem', align: 'center' },
    { key: 'gsrnRate', header: 'Rate', sortable: true, filterable: true, minWidth: '6rem', align: 'right' },
    { key: 'amount', header: 'Return Amount', sortable: true, filterable: true, minWidth: '8rem', align: 'right' },
    { key: 'defectReason', header: 'Defect Reason / Remarks', sortable: true, filterable: true, minWidth: '12rem' },
    { key: 'serialNo', header: 'Serial Numbers', sortable: false, filterable: false, minWidth: '10rem', align: 'center' }
  ];

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  @ViewChild('selectCol', { static: true }) selectCol!: TemplateRef<any>;
  @ViewChild('srNoCol', { static: true }) srNoCol!: TemplateRef<any>;
  @ViewChild('onHandQtyCol', { static: true }) onHandQtyCol!: TemplateRef<any>;
  @ViewChild('returnQtyCol', { static: true }) returnQtyCol!: TemplateRef<any>;
  @ViewChild('amountCol', { static: true }) amountCol!: TemplateRef<any>;
  @ViewChild('stockStatusCol', { static: true }) stockStatusCol!: TemplateRef<any>;
  @ViewChild('defectReasonCol', { static: true }) defectReasonCol!: TemplateRef<any>;
  @ViewChild('serialNoCol', { static: true }) serialNoCol!: TemplateRef<any>;
  @ViewChild('actionCol', { static: true }) actionCol!: TemplateRef<any>;

  // Serial dialog state (Modal only)
  serialDialogVisible = false;
  activeSerialSheet: GsrnSheet | null = null;
  activeSerialRow: ReturnTableRow | null = null;
  activeSerialIsNewItem = false;
  serialQty = 0;
  initialSerials: string[] = [];

  // Dedicated View Serials Dialog state
  viewSerialDialogVisible = false;
  viewingSerialRow: ReturnTableRow | null = null;
  viewingSerialSearchText = '';

  // On-Hand Inventory serial selection state
  isLoadingOnHandSerials = false;
  availableOnHandSerials: {
    serialNo: string;
    storeName?: string;
    locationName?: string;
    stockStatus?: string;
    itemName?: string;
  }[] = [];
  selectedSerials: string[] = [];
  serialSearchText = '';

  get gsrnDetails(): FormArray {
    return this.returnForm.get('gsrnDetails') as FormArray;
  }

  get totalReturnedItemsCount(): number {
    return this.gsrnSheets.reduce((sum, sheet) => sum + sheet.tableRows.length, 0);
  }

  get totalSelectedCount(): number {
    return this.gsrnSheets.reduce(
      (sum, sheet) => sum + sheet.tableRows.filter(r => r.control.get('isSelected')?.value).length,
      0
    );
  }

  get totalReturnQty(): number {
    return this.gsrnSheets.reduce(
      (sum, sheet) =>
        sum +
        sheet.tableRows
          .filter(r => r.control.get('isSelected')?.value)
          .reduce((s, r) => s + (Number(r.control.get('returnQty')?.value) || 0), 0),
      0
    );
  }

  get totalReturnAmount(): number {
    return this.gsrnSheets.reduce(
      (sum, sheet) =>
        sum +
        sheet.tableRows
          .filter(r => r.control.get('isSelected')?.value)
          .reduce((s, r) => s + (Number(r.control.get('amount')?.value) || 0), 0),
      0
    );
  }

  getSheetReturnQty(sheet: GsrnSheet): number {
    return sheet.tableRows
      .filter(r => r.control.get('isSelected')?.value)
      .reduce((sum, r) => sum + (Number(r.control.get('returnQty')?.value) || 0), 0);
  }

  getSheetMaxReturnQty(sheet: GsrnSheet): number {
    const stock = sheet.onHandStockQty !== null && sheet.onHandStockQty !== undefined ? sheet.onHandStockQty : 999999;
    const gsrn = sheet.selectedGSRNItem?.totalGsrnQty ? sheet.selectedGSRNItem.totalGsrnQty : 999999;
    return Math.max(0, Math.min(stock, gsrn));
  }

  getRowMaxReturnQty(row: ReturnTableRow): number {
    const stock = row.onHandQty !== null && row.onHandQty !== undefined && row.onHandQty > 0 ? row.onHandQty : 999999;
    const gsrn = row.gsrnQty !== null && row.gsrnQty !== undefined && row.gsrnQty > 0 ? row.gsrnQty : 999999;
    return Math.max(0, Math.min(stock, gsrn));
  }

  getSheetReturnAmount(sheet: GsrnSheet): number {
    return sheet.tableRows
      .filter(r => r.control.get('isSelected')?.value)
      .reduce((sum, r) => sum + (Number(r.control.get('amount')?.value) || 0), 0);
  }

  getSheetTitle(sheet: GsrnSheet): string {
    return this.formatDocumentLabel(sheet);
  }

  getSheetShortTitle(sheet: GsrnSheet): string {
    return this.formatDocumentLabel(sheet);
  }

  trackBySheetId(_index: number, sheet: GsrnSheet): string {
    return sheet.id;
  }

  ngOnInit(): void {
    this.initForm();
    this.handleRouteAndState();
    this.initCellTemplates();
  }

  ngAfterViewInit(): void {
    this.initCellTemplates();
    this.cdr.markForCheck();
  }

  private initCellTemplates(): void {
    this.cellTemplatesMap = {
      select: this.selectCol,
      srNo: this.srNoCol,
      onHandQty: this.onHandQtyCol,
      returnQty: this.returnQtyCol,
      amount: this.amountCol,
      stockStatus: this.stockStatusCol,
      defectReason: this.defectReasonCol,
      serialNo: this.serialNoCol,
      action: this.actionCol
    };
  }

  private initForm(): void {
    this.returnForm = this.fb.group({
      vendorId: [null, Validators.required],
      branchId: [null, Validators.required],
      itemGroupId: [null],
      gsrnIds: [{ value: [], disabled: true }, Validators.required],
      returnDate: [new Date(), Validators.required],
      returnReason: ['', Validators.required],
      description: [''],
      gsrnDetails: this.fb.array([])
    });
  }

  private handleRouteAndState(): void {
    const navigation = (window as any).history.state;
    const info = navigation?.info;
    if (info?.returnUrl) {
      this.returnUrl = info.returnUrl;
    }

    if (info?.viewOnly) {
      this.isReadOnly = true;
    }
    const initialStatus =
      info?.initialValue?.status?.codeValue ||
      info?.initialValue?.status?.nameCode ||
      (typeof info?.initialValue?.status === 'string' ? info?.initialValue?.status : '') ||
      info?.initialValue?.statusCode ||
      info?.initialValue?.statusName ||
      info?.initialValue?.codeValue ||
      '';
    if (String(initialStatus).trim().toLowerCase() === 'submitted') {
      this.isReadOnly = true;
    }

    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.recordId = id;
        this.isEditMode = true;
        this.loadExistingReturn(id);
      } else if (info?.initialValue) {
        this.recordId = info.initialValue.id;
        this.isEditMode = true;
        this.loadExistingReturn(info.initialValue.id, info.initialValue);
      }
    });
  }

  onVendorOptionSelect(option: any): void {
    const prevVendorId = this.returnForm.get('vendorId')?.value;
    this.selectedVendorOption = option;
    const vendorId = option?.id ?? null;

    if (prevVendorId !== vendorId) {
      this.selectedBranchOption = null;
      this.selectedBranchId = null;
      this.returnForm.patchValue({ vendorId, branchId: null, gsrnIds: [] });
    } else {
      this.returnForm.patchValue({ vendorId, gsrnIds: [] });
    }

    // Update GSRN payload filter and check both vendor and branch
    this.updateGsrnFilters();
    this.resetGsrnAndSheets();
  }

  onBranchOptionSelect(option: any): void {
    this.selectedBranchOption = option;
    const branchId = option?.id ?? null;
    this.selectedBranchId = branchId;
    this.returnForm.patchValue({ branchId, gsrnIds: [] });

    // Update GSRN payload filter and check both vendor and branch
    this.updateGsrnFilters();
    this.resetGsrnAndSheets();
  }

  private updateGsrnFilters(): void {
    const vendorId = this.returnForm.get('vendorId')?.value;
    const branchId = this.returnForm.get('branchId')?.value;
    const gsrnControl = this.returnForm.get('gsrnIds');

    const bothSelected = Boolean(vendorId && branchId);

    const filters: any = {
      OR: [
        {
          gsrnType: {
            codeValue: {
              contains: 'PO',
              mode: 'insensitive'
            }
          }
        },
        {
          gsrnType: {
            codeValue: {
              contains: 'Manual',
              mode: 'insensitive'
            }
          }
        }
      ]
    };

    if (vendorId) {
      filters.vendorId = vendorId;
    }
    if (branchId) {
      filters.branchId = branchId;
    }

    this.gsrnPayload = {
      ...this.gsrnPayload,
      filters
    };

    if (bothSelected && !this.isReadOnly && !this.isEditMode) {
      gsrnControl?.enable();
    } else {
      gsrnControl?.disable();
    }

    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  private resetGsrnAndSheets(): void {
    this.selectedGsrns = [];
    this.selectedGsrnIds = [];
    this.gsrnSheets = [];
    this.gsrnDetails.clear();
    this.returnForm.patchValue({ gsrnIds: [], itemGroupId: null });
    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  onGsrnOptionsSelect(options: any[]): void {
    this.selectedGsrns = options || [];
    const ids = (options || []).map(o => o.id || o.value).filter(Boolean);
    const itemGroupId = (options || []).find(o => o.itemGroupId)?.itemGroupId || null;
    this.selectedGsrnIds = ids;
    this.returnForm.patchValue({ gsrnIds: ids, ...(itemGroupId ? { itemGroupId } : {}) });
    this.returnForm.get('gsrnIds')?.updateValueAndValidity();
    this.returnForm.updateValueAndValidity();
    this.syncGsrnSheetsWithSelectedIds(ids, options);
  }

  onGsrnValuesChange(values: any[]): void {
    const ids = (values || []).map(v => typeof v === 'object' ? v.id || v.value : v).filter(Boolean);
    this.selectedGsrnIds = ids;
    const itemGroupId = this.selectedGsrns.find(o => o.itemGroupId)?.itemGroupId || null;
    this.returnForm.patchValue({ gsrnIds: ids, ...(itemGroupId ? { itemGroupId } : {}) });
    this.returnForm.get('gsrnIds')?.updateValueAndValidity();
    this.returnForm.updateValueAndValidity();
    this.syncGsrnSheetsWithSelectedIds(ids, this.selectedGsrns);
  }

  private syncGsrnSheetsWithSelectedIds(ids: string[], optionsData?: any[]): void {
    const currentSheetIds = new Set(this.gsrnSheets.map(s => s.id));
    const newSelectedIdsSet = new Set(ids);

    // Filter out removed sheets and cleanup their form controls in gsrnDetails
    this.gsrnSheets = this.gsrnSheets.filter(sheet => {
      const keep = newSelectedIdsSet.has(sheet.id);
      if (!keep) {
        sheet.tableRows.forEach(row => {
          const idx = this.gsrnDetails.controls.findIndex(ctrl => ctrl === row.control);
          if (idx >= 0) {
            this.gsrnDetails.removeAt(idx);
          }
        });
      }
      return keep;
    });

    // Identify newly added IDs
    const newIds = ids.filter(id => !currentSheetIds.has(id));

    if (newIds.length > 0) {
      newIds.forEach(id => {
        const opt = (optionsData || []).find(o => (o.id || o.value) === id);
        const poNum = opt?.po?.poNumber || opt?.poNumber || '';
        const deliveryChallan = opt?.deliveryChallan || '';
        const invoice = opt?.invoice || '';
        const label = this.formatDocumentLabel(opt) || `Doc #${id}`;
        const itemGroupId = opt?.itemGroupId || '';
        const newSheet: GsrnSheet = {
          id,
          gsrnNumber: opt?.gsrnNumber || label,
          itemGroupId,
          deliveryChallan,
          invoice,
          poNumber: poNum,
          gsrnDate: opt?.gsrnDate,
          formattedDate: this.formatDate(opt?.gsrnDate),
          branchName: opt?.branch?.nameCode || '',
          storeName: opt?.store?.storeName || '',
          isCollapsed: false,
          isLoading: true,
          availableItems: [],
          availableItemOptions: [],
          selectedItemId: null,
          selectedGSRNItem: null,
          onHandStockQty: null,
          onHandUom: '',
          isLoadingOnHand: false,
          newItemReturnQty: null,
          newItemDefectReason: 'Defective item return',
          newItemSerials: [],
          tableRows: [],
          isAllSelected: true,
          editingRow: null
        };
        this.gsrnSheets.push(newSheet);
      });

      this.fetchDetailsForSheets(newIds);
    }

    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  private fetchDetailsForSheets(ids: string[]): void {
    const payload = {
      page: 1,
      limit: 100,
      filters: {
        id: { in: ids }
      },
      include: {
        gsrnDetails: {
          include: {
            item: {
              select: {
                id: true,
                nameCode: true,
                itemCode: true,
                serialNumber: true,
                itemGroupId: true,
                itemSubGroupId: true,
                make: true
              }
            },
            itemSubGroup: { select: { id: true, nameCode: true } },
            itemGroup: { select: { id: true, nameCode: true } },
            itemStatus: { select: { id: true, status: true, code: true, nameCode: true } },
            invStatus: { select: { id: true, nameCode: true } },
            gsrnSerial: true
          }
        },
        gsrnSerial: {
          include: {
            item: { select: { id: true, nameCode: true } }
          }
        },
        vendor: { select: { id: true, nameCode: true } },
        branch: { select: { id: true, nameCode: true } },
        store: { select: { id: true, storeName: true } },
        po: { select: { id: true, poNumber: true } }
      }
    };

    this.procurementService.getGsrn(payload).subscribe({
      next: (res: any) => {
        const gsrnList = res?.data?.data || res?.data || [];
        for (const gsrn of gsrnList) {
          const sheet = this.gsrnSheets.find(s => String(s.id) === String(gsrn.id));
          if (sheet) {
            sheet.isLoading = false;
            sheet.branchId = gsrn.branchId || gsrn.branch?.id || '';
            sheet.itemGroupId = gsrn.itemGroupId || sheet.itemGroupId || '';
            sheet.gsrnNumber = gsrn.gsrnNumber || sheet.gsrnNumber;
            sheet.deliveryChallan = gsrn.deliveryChallan || sheet.deliveryChallan;
            sheet.invoice = gsrn.invoice || sheet.invoice;
            sheet.poNumber = gsrn.po?.poNumber || gsrn.poNumber || sheet.poNumber;
            sheet.gsrnDate = gsrn.gsrnDate;
            sheet.formattedDate = this.formatDate(gsrn.gsrnDate);
            sheet.branchName = gsrn.branch?.nameCode || sheet.branchName;
            sheet.storeName = gsrn.store?.storeName || sheet.storeName;
            sheet.availableItems = this.extractItemsFromSingleGsrn(gsrn);
            sheet.availableItemOptions = sheet.availableItems.map(item => ({
              label: `${item.itemLabel} (${item.itemCode || 'No Code'}) — Received Qty: ${item.totalGsrnQty} ${item.uom}`,
              value: item.itemId,
              data: item
            }));

            if (!this.selectedBranchId && sheet.branchId) {
              this.selectedBranchId = sheet.branchId;
            }
          }
        }
        ids.forEach(id => {
          const s = this.gsrnSheets.find(sheet => String(sheet.id) === String(id));
          if (s && s.isLoading) {
            s.isLoading = false;
          }
        });
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      },
      error: () => {
        ids.forEach(id => {
          const s = this.gsrnSheets.find(sheet => String(sheet.id) === String(id));
          if (s) {
            s.isLoading = false;
          }
        });
        this.utilityService.showError('Failed to fetch details for selected GSRN(s).');
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      }
    });
  }

  private extractItemsFromSingleGsrn(gsrn: any): AvailableGSRNItem[] {
    const itemMap = new Map<string, AvailableGSRNItem>();
    const gsrnNumber = gsrn.gsrnNumber || `GSRN #${gsrn.id}`;
    const details = gsrn.gsrnDetails || [];
    const rootGsrnSerials: any[] = Array.isArray(gsrn.gsrnSerial) ? gsrn.gsrnSerial : [];

    for (const detail of details) {
      const itemId = detail.itemId || detail.item?.id;
      if (!itemId) continue;

      const key = String(itemId);
      const gsrnDetailId = detail.id || '';
      const gsrnQty = Number(detail.gsrnQty ?? detail.receivedQty ?? 1);
      const rate = Number(detail.gsrnRate ?? detail.unitRate ?? detail.rate ?? 0);
      const uom = detail.gsrnUom || detail.poUom || detail.uom || 'Each';
      const make = detail.make || detail.item?.make?.nameCode || detail.item?.make || '';
      const itemGroupId = detail.itemGroupId || detail.item?.itemGroupId || detail.itemGroup?.id || gsrn.itemGroupId || '';
      const itemSubGroupId = detail.itemSubGroupId || detail.item?.itemSubGroupId || detail.itemSubGroup?.id || '';
      const itemSubGroupName = detail.itemSubGroup?.nameCode || '';
      const itemLabel = detail.itemLabel || detail.item?.nameCode || detail.itemDescription || 'Unknown Item';
      const itemCode = detail.itemCode || detail.item?.itemCode || '';
      const itemDescription = detail.itemDescription || detail.item?.nameCode || itemLabel;
      const deliveryChallan = gsrn.deliveryChallan || '';
      const invoice = gsrn.invoice || '';

      const detailSerials = this.extractSerialNumbers(detail);
      const matchingRootSerials = rootGsrnSerials
        .filter((s: any) => {
          const sItemId = s.itemId || s.item?.id;
          const sDetailId = s.gsrnDetailId || s.detailId;
          if (sDetailId && gsrnDetailId) {
            return String(sDetailId) === String(gsrnDetailId);
          }
          if (sItemId && itemId) {
            return String(sItemId) === String(itemId);
          }
          return details.length === 1;
        })
        .map((s: any) => s?.serialNo ?? s?.serialNumber ?? s)
        .filter(Boolean)
        .map((s: any) => String(s).trim());

      const serials = Array.from(new Set([...detailSerials, ...matchingRootSerials]));

      const isSerialized = Boolean(
        detail.item?.serialNumber === true ||
        detail.serialNumber === true ||
        detail.isSerialized === true ||
        (Array.isArray(detail.gsrnSerial) && detail.gsrnSerial.length > 0) ||
        matchingRootSerials.length > 0 ||
        serials.length > 0
      );

      if (itemMap.has(key)) {
        const existing = itemMap.get(key)!;
        existing.totalGsrnQty += gsrnQty;
        if (serials.length > 0) {
          existing.existingSerials = Array.from(new Set([...existing.existingSerials, ...serials]));
        }
        if (isSerialized) {
          existing.isSerialized = true;
        }
        if (rate > 0 && existing.rate === 0) {
          existing.rate = rate;
        }
        if (!existing.gsrnDetailId && gsrnDetailId) {
          existing.gsrnDetailId = gsrnDetailId;
        }
        if (!existing.itemGroupId && itemGroupId) {
          existing.itemGroupId = itemGroupId;
        }
        if (!existing.itemSubGroupId && itemSubGroupId) {
          existing.itemSubGroupId = itemSubGroupId;
        }
      } else {
        itemMap.set(key, {
          gsrnDetailId,
          itemId: String(itemId),
          itemGroupId,
          itemSubGroupId,
          itemLabel,
          itemCode,
          itemDescription,
          deliveryChallan,
          invoice,
          itemSubGroupName,
          isSerialized,
          totalGsrnQty: gsrnQty,
          uom,
          rate,
          make,
          item: detail.item,
          gsrnNumbers: [gsrnNumber],
          existingSerials: serials
        });
      }
    }

    return Array.from(itemMap.values());
  }

  private formatDate(dateVal: any): string {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString();
  }

  // --- Per-Sheet Collapsible Actions ---
  toggleSheetCollapse(sheet: GsrnSheet): void {
    sheet.isCollapsed = !sheet.isCollapsed;
    this.cdr.markForCheck();
  }

  expandAllSheets(): void {
    this.gsrnSheets.forEach(s => (s.isCollapsed = false));
    this.cdr.markForCheck();
  }

  collapseAllSheets(): void {
    this.gsrnSheets.forEach(s => (s.isCollapsed = true));
    this.cdr.markForCheck();
  }

  // --- Per-Sheet Add Item Flow ---
  onSheetItemSelect(sheet: GsrnSheet, itemId: string): void {
    sheet.selectedItemId = itemId;
    const item = sheet.availableItems.find(i => i.itemId === itemId);
    sheet.selectedGSRNItem = item || null;
    sheet.onHandStockQty = null;
    sheet.onHandUom = item?.uom || 'Each';
    sheet.newItemReturnQty = null;
    sheet.newItemSerials = [];

    if (itemId) {
      this.checkSheetOnHandStock(sheet, itemId);
    }
    this.cdr.markForCheck();
  }

  checkSheetOnHandStock(sheet: GsrnSheet, itemId: string): void {
    sheet.isLoadingOnHand = true;
    this.cdr.markForCheck();

    const payload = {
      page: 1,
      limit: 50,
      filters: {
        itemId: itemId,
        stockStatus: {
          nameCode: 'Available (AVL)'
        }
      },
      select: {
        id: true,
        stockQty: true,
        uom: true,
        stockStatus: { select: { id: true, nameCode: true } }
      }
    };

    this.procurementService.getOnHandInventory(payload).subscribe({
      next: (res: any) => {
        sheet.isLoadingOnHand = false;
        const list = res?.data?.data || res?.data || [];
        const totalStock = list.reduce((sum: number, rec: any) => sum + (Number(rec.stockQty) || 0), 0);
        sheet.onHandStockQty = totalStock;
        if (list.length > 0 && list[0].uom) {
          sheet.onHandUom = list[0].uom;
        }
        this.cdr.markForCheck();
      },
      error: () => {
        sheet.isLoadingOnHand = false;
        sheet.onHandStockQty = 0;
        this.utilityService.showWarn('Could not load onhand stock availability.');
        this.cdr.markForCheck();
      }
    });
  }

  // Modal Dialog trigger for new item serial numbers
  openSheetItemSerialDialog(sheet: GsrnSheet): void {
    if (!sheet.selectedGSRNItem && sheet.selectedItemId) {
      sheet.selectedGSRNItem = sheet.availableItems.find(i => i.itemId === sheet.selectedItemId) || null;
    }
    if (!sheet.selectedGSRNItem) {
      this.utilityService.showWarn('Please select an item first.');
      return;
    }
    const qty = Number(sheet.newItemReturnQty) || 0;
    this.activeSerialSheet = sheet;
    this.activeSerialRow = sheet.editingRow || null;
    this.activeSerialIsNewItem = !sheet.editingRow;
    this.serialQty = qty;
    this.initialSerials = [...sheet.newItemSerials];
    this.selectedSerials = [...sheet.newItemSerials];
    this.serialSearchText = '';
    this.serialDialogVisible = true;
    this.cdr.markForCheck();

    this.loadOnHandInventorySerials(sheet, sheet.selectedGSRNItem, this.initialSerials, sheet.selectedGSRNItem.itemId);
  }

  addItemToSheet(sheet: GsrnSheet): void {
    if (!sheet.selectedGSRNItem) {
      this.utilityService.showWarn('Please select an item to return.');
      return;
    }

    const returnQty = Number(sheet.newItemReturnQty);
    if (!returnQty || returnQty <= 0) {
      this.utilityService.showWarn('Please enter a valid return quantity (greater than 0).');
      return;
    }

    if (sheet.onHandStockQty !== null && sheet.onHandStockQty <= 0) {
      this.utilityService.showWarn('Cannot return item: No Available (AVL) stock on hand.');
      return;
    }

    if (sheet.onHandStockQty !== null && returnQty > sheet.onHandStockQty) {
      this.utilityService.showWarn(
        `Return quantity (${returnQty}) cannot exceed Available stock on hand (${sheet.onHandStockQty}).`
      );
      return;
    }

    if (sheet.selectedGSRNItem.totalGsrnQty && returnQty > sheet.selectedGSRNItem.totalGsrnQty) {
      this.utilityService.showWarn(
        `Return quantity (${returnQty}) cannot exceed GSRN quantity (${sheet.selectedGSRNItem.totalGsrnQty}).`
      );
      return;
    }

    // Modal-based serial validation
    if (sheet.selectedGSRNItem.isSerialized) {
      if (sheet.newItemSerials.length !== returnQty) {
        this.utilityService.showWarn(
          `Please enter exactly ${returnQty} serial number(s) using the "Enter Serials" button. Currently entered: ${sheet.newItemSerials.length}.`
        );
        this.openSheetItemSerialDialog(sheet);
        return;
      }
    }

    const existingIndex = sheet.tableRows.findIndex(
      row => row.control.get('itemId')?.value === sheet.selectedGSRNItem!.itemId
    );
    if (existingIndex >= 0) {
      this.utilityService.showWarn(
        `Item "${sheet.selectedGSRNItem.itemLabel}" is already added to ${this.getSheetShortTitle(sheet)}. You can adjust its quantity directly in the table.`
      );
      return;
    }

    const rate = Number(sheet.selectedGSRNItem.rate) || 0;
    const amount = returnQty * rate;
    const gsrnDetailId = sheet.selectedGSRNItem.gsrnDetailId || '';
    const itemGroupId = sheet.selectedGSRNItem.itemGroupId || sheet.itemGroupId || this.returnForm.get('itemGroupId')?.value || '';
    const itemSubGroupId = sheet.selectedGSRNItem.itemSubGroupId || '';
    const deliveryChallan = sheet.deliveryChallan || sheet.selectedGSRNItem.deliveryChallan || '';
    const invoice = sheet.invoice || sheet.selectedGSRNItem.invoice || '';
    const itemDescription = sheet.selectedGSRNItem.itemDescription || sheet.selectedGSRNItem.itemLabel;
    const remarks = sheet.newItemDefectReason || 'Defective item return';
    const serials = [...sheet.newItemSerials];
    const maxAllowed = this.getSheetMaxReturnQty(sheet);

    const group = this.fb.group({
      isSelected: [true],
      id: [null],
      sheetId: [sheet.id],
      gsrnId: [sheet.id],
      gsrnNumber: [sheet.gsrnNumber],
      gsrnDetailId: [gsrnDetailId],
      deliveryChallan: [deliveryChallan],
      invoice: [invoice],
      itemGroupId: [itemGroupId],
      itemSubGroupId: [itemSubGroupId],
      itemId: [sheet.selectedGSRNItem.itemId, Validators.required],
      itemLabel: [sheet.selectedGSRNItem.itemLabel],
      itemCode: [sheet.selectedGSRNItem.itemCode],
      itemDescription: [itemDescription],
      itemSubGroupName: [sheet.selectedGSRNItem.itemSubGroupName || ''],
      make: [sheet.selectedGSRNItem.make || ''],
      onHandQty: [sheet.onHandStockQty || 0],
      gsrnQty: [sheet.selectedGSRNItem.totalGsrnQty || 0],
      returnQty: [returnQty, [Validators.required, Validators.min(1), Validators.max(maxAllowed)]],
      gsrnUom: [sheet.onHandUom || sheet.selectedGSRNItem.uom || 'Each'],
      uom: [sheet.onHandUom || sheet.selectedGSRNItem.uom || 'Each'],
      gsrnRate: [rate],
      rate: [rate],
      amount: [amount],
      stockStatus: ['Available (AVL)'],
      defectReason: [remarks],
      remarks: [remarks],
      isSerialized: [sheet.selectedGSRNItem.isSerialized],
      serialNo: this.fb.control<string[]>(serials),
      serialNos: this.fb.control<string[]>(serials),
      item: [sheet.selectedGSRNItem.item]
    });

    this.gsrnDetails.push(group);

    const newIndex = sheet.tableRows.length;
    const newRow: ReturnTableRow = {
      control: group,
      index: newIndex,
      srNo: newIndex + 1,
      sheetId: sheet.id,
      gsrnId: sheet.id,
      gsrnNumber: sheet.gsrnNumber,
      gsrnDetailId: gsrnDetailId,
      deliveryChallan: deliveryChallan,
      invoice: invoice,
      itemGroupId: itemGroupId,
      itemSubGroupId: itemSubGroupId,
      itemId: sheet.selectedGSRNItem.itemId,
      itemLabel: sheet.selectedGSRNItem.itemLabel,
      itemCode: sheet.selectedGSRNItem.itemCode,
      itemDescription: itemDescription,
      itemSubGroupName: sheet.selectedGSRNItem.itemSubGroupName || '',
      make: sheet.selectedGSRNItem.make || '',
      onHandQty: sheet.onHandStockQty || 0,
      gsrnQty: sheet.selectedGSRNItem.totalGsrnQty || 0,
      returnQty: returnQty,
      gsrnUom: sheet.onHandUom || sheet.selectedGSRNItem.uom || 'Each',
      uom: sheet.onHandUom || sheet.selectedGSRNItem.uom || 'Each',
      gsrnRate: rate,
      rate: rate,
      amount: amount,
      stockStatus: 'Available (AVL)',
      defectReason: remarks,
      remarks: remarks,
      serialNo: serials,
      serialNos: serials,
      isSerialized: sheet.selectedGSRNItem.isSerialized,
      item: sheet.selectedGSRNItem.item
    };

    // CRITICAL: Immutable array update so SortableFilterTableComponent detects the new data
    sheet.tableRows = [...sheet.tableRows, newRow];
    sheet.isAllSelected = sheet.tableRows.every(r => r.control.get('isSelected')?.value);

    // Reset sheet add item inputs
    sheet.editingRow = null;
    sheet.selectedItemId = null;
    sheet.selectedGSRNItem = null;
    sheet.onHandStockQty = null;
    sheet.onHandUom = '';
    sheet.newItemReturnQty = null;
    sheet.newItemDefectReason = 'Defective item return';
    sheet.newItemSerials = [];

    this.returnForm.updateValueAndValidity();
    this.utilityService.showSuccess(`Added item to ${this.getSheetShortTitle(sheet)}`);
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  updateSheetItem(sheet: GsrnSheet): void {
    const row = sheet.editingRow;
    if (!row) return;

    const returnQty = Number(sheet.newItemReturnQty);
    if (!returnQty || returnQty <= 0) {
      this.utilityService.showWarn('Please enter a valid return quantity (greater than 0).');
      return;
    }

    if (sheet.onHandStockQty !== null && returnQty > sheet.onHandStockQty) {
      this.utilityService.showWarn(
        `Return quantity (${returnQty}) cannot exceed Available stock on hand (${sheet.onHandStockQty}).`
      );
      return;
    }

    if (sheet.selectedGSRNItem?.totalGsrnQty && returnQty > sheet.selectedGSRNItem.totalGsrnQty) {
      this.utilityService.showWarn(
        `Return quantity (${returnQty}) cannot exceed GSRN quantity (${sheet.selectedGSRNItem.totalGsrnQty}).`
      );
      return;
    }

    // Modal-based serial validation
    if (row.isSerialized || sheet.selectedGSRNItem?.isSerialized) {
      if (sheet.newItemSerials.length !== returnQty) {
        this.utilityService.showWarn(
          `Please select exactly ${returnQty} serial number(s) using the "Enter Serials" button. Currently selected: ${sheet.newItemSerials.length}.`
        );
        this.openSheetItemSerialDialog(sheet);
        return;
      }
    }

    const rate = Number(row.control.get('rate')?.value ?? row.rate ?? sheet.selectedGSRNItem?.rate) || 0;
    const amount = returnQty * rate;
    const remarks = sheet.newItemDefectReason || 'Defective item return';
    const serials = [...sheet.newItemSerials];

    // Update form control group
    row.control.patchValue({
      returnQty: returnQty,
      rate: rate,
      amount: amount,
      defectReason: remarks,
      remarks: remarks,
      serialNo: serials,
      serialNos: serials
    });

    // Update row object
    row.returnQty = returnQty;
    row.rate = rate;
    row.amount = amount;
    row.defectReason = remarks;
    row.remarks = remarks;
    row.serialNo = serials;
    row.serialNos = serials;

    // Trigger change detection and update table rows immutably
    sheet.tableRows = [...sheet.tableRows];

    // Reset sheet editing state
    sheet.editingRow = null;
    sheet.selectedItemId = null;
    sheet.selectedGSRNItem = null;
    sheet.onHandStockQty = null;
    sheet.onHandUom = '';
    sheet.newItemReturnQty = null;
    sheet.newItemDefectReason = 'Defective item return';
    sheet.newItemSerials = [];

    this.returnForm.updateValueAndValidity();
    this.utilityService.showSuccess(`Updated item in ${this.getSheetShortTitle(sheet)}`);
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  cancelEditSheetItem(sheet: GsrnSheet): void {
    sheet.editingRow = null;
    sheet.selectedItemId = null;
    sheet.selectedGSRNItem = null;
    sheet.onHandStockQty = null;
    sheet.onHandUom = '';
    sheet.newItemReturnQty = null;
    sheet.newItemDefectReason = 'Defective item return';
    sheet.newItemSerials = [];
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  editSheetRowByRow(row: ReturnTableRow): void {
    const sheet = this.gsrnSheets.find(s => s.id === row.sheetId);
    if (!sheet) return;
    this.editSheetRow(sheet, row);
  }

  editSheetRow(sheet: GsrnSheet, row: ReturnTableRow): void {
    sheet.isCollapsed = false;
    sheet.editingRow = row;
    sheet.selectedItemId = row.itemId;

    let item = sheet.availableItems.find(i => i.itemId === row.itemId);
    if (!item) {
      item = {
        gsrnDetailId: row.gsrnDetailId,
        itemId: row.itemId,
        itemGroupId: row.itemGroupId,
        itemSubGroupId: row.itemSubGroupId,
        itemLabel: row.itemLabel,
        itemCode: row.itemCode,
        itemDescription: row.itemDescription,
        deliveryChallan: row.deliveryChallan,
        invoice: row.invoice,
        itemSubGroupName: row.itemSubGroupName,
        isSerialized: row.isSerialized,
        totalGsrnQty: row.gsrnQty,
        uom: row.uom || row.gsrnUom || 'Each',
        rate: row.rate,
        make: row.make,
        item: row.item,
        gsrnNumbers: [sheet.gsrnNumber],
        existingSerials: []
      };
    }
    sheet.selectedGSRNItem = item;
    sheet.onHandStockQty = row.onHandQty !== null && row.onHandQty !== undefined ? row.onHandQty : null;
    sheet.onHandUom = row.uom || row.gsrnUom || 'Each';
    sheet.newItemReturnQty = Number(row.control.get('returnQty')?.value) || row.returnQty;
    sheet.newItemDefectReason = row.control.get('defectReason')?.value || row.control.get('remarks')?.value || row.defectReason || '';
    
    const rowSerials = row.control.get('serialNos')?.value || row.control.get('serialNo')?.value || row.serialNos || row.serialNo || [];
    sheet.newItemSerials = Array.isArray(rowSerials) ? [...rowSerials] : [];

    // Also fetch live on-hand stock for this item
    this.checkSheetOnHandStock(sheet, row.itemId);

    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  getRowSerials(row: ReturnTableRow): string[] {
    const s = row.control.get('serialNos')?.value || row.control.get('serialNo')?.value || row.serialNos || row.serialNo || [];
    return Array.isArray(s) ? s : (s ? [String(s)] : []);
  }

  deleteSheetTableRow(sheet: GsrnSheet, rowIndex: number): void {
    const row = sheet.tableRows[rowIndex];
    if (!row) return;

    if (sheet.editingRow === row) {
      this.cancelEditSheetItem(sheet);
    }

    const formIndex = this.gsrnDetails.controls.findIndex(ctrl => ctrl === row.control);
    if (formIndex >= 0) {
      this.gsrnDetails.removeAt(formIndex);
    }

    const updatedRows = sheet.tableRows.filter((_, i) => i !== rowIndex);
    updatedRows.forEach((r, idx) => {
      r.index = idx;
      r.srNo = idx + 1;
    });

    // Immutable update
    sheet.tableRows = updatedRows;
    sheet.isAllSelected = sheet.tableRows.length > 0 && sheet.tableRows.every(r => r.control.get('isSelected')?.value);

    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  deleteSheetRow(row: ReturnTableRow): void {
    const sheet = this.gsrnSheets.find(s => s.id === row.sheetId);
    if (!sheet) return;
    const idx = sheet.tableRows.findIndex(r => r === row);
    if (idx >= 0) {
      this.deleteSheetTableRow(sheet, idx);
    }
  }

  // --- Row Checkbox & Input Helpers ---
  toggleSheetSelectAll(sheet: GsrnSheet, checked: boolean): void {
    sheet.isAllSelected = checked;
    sheet.tableRows.forEach(row => {
      row.control.patchValue({ isSelected: checked });
    });
    sheet.tableRows = [...sheet.tableRows];
    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  onSheetRowSelectToggle(sheet: GsrnSheet, _row: ReturnTableRow): void {
    sheet.isAllSelected = sheet.tableRows.every(r => r.control.get('isSelected')?.value);
    sheet.tableRows = [...sheet.tableRows];
    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  onRowSelectToggleByRow(row: ReturnTableRow): void {
    const sheet = this.gsrnSheets.find(s => s.id === row.sheetId);
    if (sheet) {
      this.onSheetRowSelectToggle(sheet, row);
    }
  }

  onSheetReturnQtyInput(sheet: GsrnSheet, row: ReturnTableRow): void {
    let qty = Number(row.control.get('returnQty')?.value) || 0;
    const maxAllowed = this.getRowMaxReturnQty(row);
    if (qty > maxAllowed) {
      qty = maxAllowed;
      row.control.patchValue({ returnQty: qty });
      this.utilityService.showWarn(
        `Return quantity cannot exceed available stock (${row.onHandQty}) and GSRN quantity (${row.gsrnQty}). Maximum allowed is ${maxAllowed}.`
      );
    }
    const rate = Number(row.control.get('rate')?.value ?? row.control.get('gsrnRate')?.value) || 0;
    const amount = qty * rate;
    row.control.patchValue({ amount, returnQty: qty }, { emitEvent: false });
    row.amount = amount;
    row.returnQty = qty;
    sheet.tableRows = [...sheet.tableRows];
    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  onSheetReturnQtyInputByRow(row: ReturnTableRow): void {
    const sheet = this.gsrnSheets.find(s => s.id === row.sheetId);
    if (sheet) {
      this.onSheetReturnQtyInput(sheet, row);
    }
  }

  // --- Serial Number Modal Helpers ---
  getSerialCount(row: ReturnTableRow): number {
    const list = row.control.get('serialNos')?.value || row.control.get('serialNo')?.value || row.serialNos || row.serialNo || [];
    return Array.isArray(list) ? list.length : 0;
  }

  get filteredOnHandSerials(): {
    serialNo: string;
    storeName?: string;
    locationName?: string;
    stockStatus?: string;
    itemName?: string;
  }[] {
    if (!this.serialSearchText || !this.serialSearchText.trim()) {
      return this.availableOnHandSerials;
    }
    const q = this.serialSearchText.trim().toLowerCase();
    return this.availableOnHandSerials.filter(s =>
      String(s.serialNo || '').toLowerCase().includes(q) ||
      String(s.storeName || '').toLowerCase().includes(q) ||
      String(s.locationName || '').toLowerCase().includes(q) ||
      String(s.itemName || '').toLowerCase().includes(q)
    );
  }

  onSearchInput(): void {
    this.cdr.markForCheck();
  }

  clearSearch(): void {
    this.serialSearchText = '';
    this.cdr.markForCheck();
  }

  isSerialSelected(serialNo: string): boolean {
    return this.selectedSerials.includes(serialNo);
  }

  toggleSerialSelection(serialNo: string): void {
    if (this.isReadOnly) return;
    const idx = this.selectedSerials.indexOf(serialNo);
    if (idx >= 0) {
      this.selectedSerials = this.selectedSerials.filter(s => s !== serialNo);
    } else {
      const maxAllowed = this.activeSerialSheet
        ? (this.activeSerialRow ? this.getRowMaxReturnQty(this.activeSerialRow) : this.getSheetMaxReturnQty(this.activeSerialSheet))
        : Infinity;
      if (maxAllowed > 0 && this.selectedSerials.length >= maxAllowed) {
        this.utilityService.showWarn(`Cannot select more than the available stock / GSRN quantity (${maxAllowed}).`);
        return;
      }
      this.selectedSerials = [...this.selectedSerials, serialNo];
    }
    this.cdr.markForCheck();
  }

  selectAllSerials(): void {
    if (this.isReadOnly) return;
    const available = this.filteredOnHandSerials.map(s => s.serialNo);
    const targetQty = this.serialQty || 0;
    const maxAllowed = this.activeSerialSheet
      ? (this.activeSerialRow ? this.getRowMaxReturnQty(this.activeSerialRow) : this.getSheetMaxReturnQty(this.activeSerialSheet))
      : Infinity;
    const limit = Math.min(targetQty > 0 ? targetQty : available.length, maxAllowed);

    this.selectedSerials = Array.from(new Set([...this.selectedSerials, ...available.slice(0, limit)]));
    this.cdr.markForCheck();
  }

  clearAllSelectedSerials(): void {
    if (this.isReadOnly) return;
    this.selectedSerials = [];
    this.cdr.markForCheck();
  }

  confirmSelectedSerials(): void {
    if (this.selectedSerials.length === 0) {
      this.utilityService.showWarn('Please select at least one serial number.');
      return;
    }

    const count = this.selectedSerials.length;

    if (this.activeSerialIsNewItem && this.activeSerialSheet) {
      this.activeSerialSheet.newItemSerials = [...this.selectedSerials];
      this.activeSerialSheet.newItemReturnQty = count;
    } else if (this.activeSerialRow) {
      this.activeSerialRow.control.patchValue({
        serialNo: this.selectedSerials,
        serialNos: this.selectedSerials,
        returnQty: count
      });
      this.activeSerialRow.serialNo = [...this.selectedSerials];
      this.activeSerialRow.serialNos = [...this.selectedSerials];
      this.activeSerialRow.returnQty = count;
      if (this.activeSerialSheet) {
        this.onSheetReturnQtyInput(this.activeSerialSheet, this.activeSerialRow);
      }
    }

    this.closeSerialDialog();
    this.utilityService.showSuccess(`Applied ${count} serial number(s).`);
    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  loadOnHandInventorySerials(
    sheet: GsrnSheet,
    gsrnItem: AvailableGSRNItem | null,
    existingSelectedSerials: string[],
    fallbackItemId?: string
  ): void {
    const itemId = gsrnItem?.itemId || fallbackItemId || '';
    let gsrnSerials = [...(gsrnItem?.existingSerials || [])];

    if (gsrnSerials.length === 0 && sheet) {
      const matchInSheet = sheet.availableItems?.find(i => String(i.itemId) === String(itemId));
      if (matchInSheet?.existingSerials?.length) {
        gsrnSerials = [...matchInSheet.existingSerials];
      }
    }
    if (gsrnSerials.length === 0 && existingSelectedSerials?.length) {
      gsrnSerials = [...existingSelectedSerials];
    }
    if (gsrnSerials.length === 0 && sheet?.newItemSerials?.length) {
      gsrnSerials = [...sheet.newItemSerials];
    }

    this.isLoadingOnHandSerials = true;
    this.availableOnHandSerials = [];
    this.selectedSerials = [...existingSelectedSerials];
    this.serialSearchText = '';
    this.cdr.markForCheck();

    const serialFilters = gsrnSerials.map((s: string) => ({
      serialNo: { contains: s }
    }));
    const serialWhereFilters = gsrnSerials.map((s: string) => ({
      serialNo: { contains: s, mode: 'insensitive' }
    }));

    const orFilter: any = {
      stockStatus: {
        nameCode: {
          contains: 'AVL'
        }
      }
    };

    if (itemId) {
      orFilter.itemId = itemId;
    } else if (serialFilters.length > 0) {
      orFilter.onHandInventorySerial = {
        some: {
          OR: serialFilters
        }
      };
    }

    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: {
        OR: [orFilter]
      },
      include: {
        onHandInventorySerial: {
          ...(!itemId && serialWhereFilters.length > 0 ? {
            where: {
              OR: serialWhereFilters
            }
          } : {}),
          include: {
            item: { select: { nameCode: true } },
            location: { select: { nameCode: true } },
            inventoryStatus: { select: { nameCode: true } },
            stockStatus: { select: { nameCode: true } },
            store: { select: { storeName: true } }
          }
        }
      }
    };

    this.procurementService.getOnHandInventory(payload).subscribe({
      next: (res: any) => {
        this.isLoadingOnHandSerials = false;
        const records: any[] = Array.isArray(res?.data?.data)
          ? res.data.data
          : (Array.isArray(res?.data) ? res.data : []);

        const serialMap = new Map<string, {
          serialNo: string;
          storeName?: string;
          locationName?: string;
          stockStatus?: string;
          itemName?: string;
        }>();

        records.forEach((rec: any) => {
          const serials = Array.isArray(rec.onHandInventorySerial) ? rec.onHandInventorySerial : [];
          serials.forEach((s: any) => {
            const sNo = String(s.serialNo || s.serialNumber || '').trim();
            if (sNo && !serialMap.has(sNo)) {
              serialMap.set(sNo, {
                serialNo: sNo,
                storeName: s.store?.storeName || rec.store?.storeName || '',
                locationName: s.location?.nameCode || rec.location?.nameCode || '',
                stockStatus: s.stockStatus?.nameCode || rec.stockStatus?.nameCode || 'AVL',
                itemName: s.item?.nameCode || rec.item?.nameCode || ''
              });
            }
          });
        });

        // Ensure previously selected serials remain in the list so selections aren't dropped
        existingSelectedSerials.forEach(sNo => {
          if (sNo && !serialMap.has(sNo)) {
            serialMap.set(sNo, {
              serialNo: sNo,
              stockStatus: 'Selected'
            });
          }
        });

        this.availableOnHandSerials = Array.from(serialMap.values());
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingOnHandSerials = false;
        this.utilityService.showWarn('Could not load on-hand serial numbers.');
        const fallback = Array.from(new Set([...existingSelectedSerials, ...gsrnSerials]));
        this.availableOnHandSerials = fallback.map(s => ({
          serialNo: s,
          stockStatus: 'AVL'
        }));
        this.cdr.markForCheck();
      }
    });
  }

  openRowSerialDialog(sheet: GsrnSheet, row: ReturnTableRow): void {
    this.activeSerialSheet = sheet;
    this.activeSerialRow = row;
    this.activeSerialIsNewItem = false;
    this.serialQty = Number(row.control.get('returnQty')?.value) || 1;
    this.initialSerials = row.control.get('serialNos')?.value || row.control.get('serialNo')?.value || [];
    this.selectedSerials = [...this.initialSerials];
    this.serialSearchText = '';
    this.serialDialogVisible = true;
    this.cdr.markForCheck();

    const gsrnItem = sheet.availableItems?.find(i => i.itemId === row.itemId) || null;
    this.loadOnHandInventorySerials(sheet, gsrnItem, this.initialSerials, row.itemId);
  }

  openRowSerialDialogByRow(row: ReturnTableRow): void {
    const sheet = this.gsrnSheets.find(s => s.id === row.sheetId);
    if (sheet) {
      this.openRowSerialDialog(sheet, row);
    }
  }

  saveSerials(serials: string[]): void {
    if (this.activeSerialRow) {
      this.activeSerialRow.control.patchValue({ serialNo: serials, serialNos: serials });
      this.activeSerialRow.serialNo = serials;
      this.activeSerialRow.serialNos = serials;
      if (this.activeSerialSheet) {
        this.activeSerialSheet.tableRows = [...this.activeSerialSheet.tableRows];
      }
      if (this.activeSerialSheet?.editingRow === this.activeSerialRow) {
        this.activeSerialSheet.newItemSerials = [...serials];
      }
    } else if (this.activeSerialSheet) {
      this.activeSerialSheet.newItemSerials = [...serials];
    }
    this.closeSerialDialog();
    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  closeSerialDialog(): void {
    this.serialDialogVisible = false;
    this.activeSerialSheet = null;
    this.activeSerialRow = null;
    this.activeSerialIsNewItem = false;
    this.availableOnHandSerials = [];
    this.selectedSerials = [];
    this.serialSearchText = '';
    this.cdr.markForCheck();
  }

  // --- Dedicated View Serial Numbers Modal Helpers ---
  viewRowSerials(row: ReturnTableRow): void {
    this.viewingSerialRow = row;
    this.viewingSerialSearchText = '';
    this.viewSerialDialogVisible = true;
    this.cdr.markForCheck();
  }

  closeViewSerialDialog(): void {
    this.viewSerialDialogVisible = false;
    this.viewingSerialRow = null;
    this.viewingSerialSearchText = '';
    this.cdr.markForCheck();
  }

  getViewingSerials(): string[] {
    if (!this.viewingSerialRow) return [];
    const list = this.getRowSerials(this.viewingSerialRow);
    if (!this.viewingSerialSearchText || !this.viewingSerialSearchText.trim()) {
      return list;
    }
    const q = this.viewingSerialSearchText.trim().toLowerCase();
    return list.filter(s => s.toLowerCase().includes(q));
  }

  copyToClipboard(text: string): void {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(
      () => this.utilityService.showSuccess(`Copied "${text}" to clipboard.`),
      () => this.utilityService.showWarn('Could not copy to clipboard.')
    );
  }

  copyAllViewingSerials(): void {
    if (!this.viewingSerialRow) return;
    const list = this.getRowSerials(this.viewingSerialRow);
    if (list.length === 0) return;
    const text = list.join(', ');
    navigator.clipboard?.writeText(text).then(
      () => this.utilityService.showSuccess(`Copied all ${list.length} serial numbers.`),
      () => this.utilityService.showWarn('Could not copy to clipboard.')
    );
  }

  editSerialsFromView(): void {
    const row = this.viewingSerialRow;
    this.closeViewSerialDialog();
    if (row) {
      this.editSheetRowByRow(row);
    }
  }

  private extractSerialNumbers(detail: any): string[] {
    if (!detail) return [];
    const list: string[] = [];

    const append = (val: any) => {
      if (!val) return;
      if (Array.isArray(val)) {
        val.forEach(item => append(item));
      } else if (typeof val === 'object') {
        const s = val.serialNo ?? val.serialNumber ?? val.serial ?? val.no;
        if (s) list.push(String(s).trim());
      } else if (typeof val === 'string' && val.trim() !== '') {
        list.push(val.trim());
      }
    };

    append(detail.gsrnSerial);
    append(detail.gsrnSerials);
    append(detail.serialNos);
    append(detail.serialNo);
    append(detail.serialNumber);
    append(detail.serials);
    append(detail.itemSerial);
    append(detail.itemSerials);
    append(detail.returnSerials);
    append(detail.returnSerial);

    return Array.from(new Set(list.filter(Boolean)));
  }

  private createGsrnDetailFormGroup(row: any, _index: number): FormGroup {
    const returnQty = Number(row.returnQty ?? row.gsrnQty ?? row.receivedQty ?? 1);
    const gsrnQty = Number(row.gsrnQty ?? returnQty);
    const onHandQty = Number(row.onHandQty ?? gsrnQty);
    const rate = Number(row.rate ?? row.gsrnRate ?? row.unitRate ?? (returnQty > 0 ? Number(row.amount ?? 0) / returnQty : 0));
    const amount = Number(row.amount ?? (returnQty * rate));
    const serialArray = Array.isArray(row.serialNos) && row.serialNos.length > 0
      ? row.serialNos
      : this.extractSerialNumbers(row);

    let itemLabel = row.itemLabel || row.item?.nameCode || '';
    if (!itemLabel && row.itemDescription) {
      itemLabel = row.itemDescription;
    }
    const itemDescription = row.itemDescription || itemLabel;
    const remarks = row.remarks || row.defectReason || 'Defective item return';

    const isSerialized = Boolean(
      row.item?.serialNumber === true ||
      row.serialNumber === true ||
      row.isSerialized === true ||
      (Array.isArray(row.gsrnSerial) && row.gsrnSerial.length > 0) ||
      (Array.isArray(row.serialNo) && row.serialNo.length > 0) ||
      (Array.isArray(row.serialNos) && row.serialNos.length > 0) ||
      (Array.isArray(row.returnSerials) && row.returnSerials.length > 0) ||
      (Array.isArray(serialArray) && serialArray.length > 0)
    );

    const group = this.fb.group({
      isSelected: [row.isSelected !== undefined ? Boolean(row.isSelected) : true],
      id: [row.id || null],
      sheetId: [row.sheetId || row.gsrnId || null],
      gsrnId: [row.gsrnId || row.sheetId || null],
      gsrnNumber: [row.gsrnNumber || row.gsrn?.gsrnNumber || ''],
      gsrnDetailId: [row.gsrnDetailId || row.id || ''],
      deliveryChallan: [row.deliveryChallan || row.gsrn?.deliveryChallan || ''],
      invoice: [row.invoice || row.gsrn?.invoice || ''],
      itemGroupId: [row.itemGroupId || row.itemGroup?.id || row.item?.itemGroupId || this.gsrnSheets.find(s => s.id === (row.sheetId || row.gsrnId))?.itemGroupId || this.returnForm.get('itemGroupId')?.value || ''],
      itemSubGroupId: [row.itemSubGroupId || row.itemSubGroup?.id || row.item?.itemSubGroupId || ''],
      itemId: [row.itemId || row.item?.id || null, Validators.required],
      itemLabel: [itemLabel],
      itemCode: [row.itemCode || row.item?.itemCode || ''],
      itemDescription: [itemDescription],
      itemSubGroupName: [row.itemSubGroup?.nameCode || row.itemSubGroupName || ''],
      make: [row.make || row.item?.make?.nameCode || ''],
      onHandQty: [onHandQty],
      gsrnQty: [gsrnQty],
      returnQty: [returnQty, [Validators.required, Validators.min(1)]],
      gsrnUom: [row.uom || row.gsrnUom || row.poUom || 'Each'],
      uom: [row.uom || row.gsrnUom || row.poUom || 'Each'],
      gsrnRate: [rate],
      rate: [rate],
      amount: [amount],
      stockStatus: [row.stockStatus || 'Available (AVL)'],
      defectReason: [remarks],
      remarks: [remarks],
      isSerialized: [isSerialized],
      serialNo: this.fb.control<string[]>(serialArray),
      serialNos: this.fb.control<string[]>(serialArray),
      item: [row.item || null]
    });

    if (this.isReadOnly) {
      group.disable();
    }

    return group;
  }

  loadExistingReturn(id: string, cachedData?: any): void {
    const detailsPayload = {
      include: {
        vendor: {
          select: {
            id: true,
            nameCode: true
          }
        },
        branch: {
          select: {
            id: true,
            nameCode: true
          }
        },
        status: {
          select: {
            codeValue: true
          }
        },
        returnDetails: {
          include: {
            gsrn: {
              select: {
                deliveryChallan: true,
                invoice: true,
                gsrnDate: true,
                po: {
                  select: {
                    poNumber: true,
                    poDate: true
                  }
                }
              }
            },
            itemSubGroup: {
              select: {
                nameCode: true
              }
            },
            itemGroup: {
              select: {
                nameCode: true
              }
            },
            returnSerials: {
              select: {
                serialNo: true
              }
            }
          }
        }
      }
    };

    if (cachedData && (cachedData.returnDetails?.length || cachedData.returnItems?.length)) {
      this.patchExistingData(cachedData);
      return;
    }

    this.procurementService.detailSupplierReturn(id, detailsPayload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data;
        if (data) {
          this.patchExistingData(data);
        }
      },
      error: () => {
        this.utilityService.showError('Failed to load return details.');
      }
    });
  }

  private patchExistingData(data: any): void {
    const status =
      data?.status?.codeValue ||
      data?.status?.nameCode ||
      (typeof data?.status === 'string' ? data?.status : '') ||
      data?.statusCode ||
      data?.statusName ||
      data?.codeValue ||
      '';
    if (String(status).trim().toLowerCase() === 'submitted') {
      this.isReadOnly = true;
    }

    const vendorObj = data.vendor || (data.vendorId ? { id: data.vendorId, nameCode: data.vendor?.nameCode } : null);
    this.selectedVendorOption = vendorObj;

    const branchObj = data.branch || (data.branchId ? { id: data.branchId, nameCode: data.branch?.nameCode } : null);
    this.selectedBranchOption = branchObj;
    this.selectedBranchId = data.branchId || branchObj?.id || null;

    const details: any[] = data.returnDetails || data.returnItems || data.returnedDetails || data.gsrnDetails || [];
    const gsrnIdsFromDetails = details.map((d: any) => d.gsrnId || d.gsrn?.id).filter(Boolean);
    const gsrnIds = Array.from(new Set([...(data.gsrnIds || (data.gsrnId ? [data.gsrnId] : [])), ...gsrnIdsFromDetails])) as string[];

    this.selectedGsrnIds = gsrnIds;
    this.selectedGsrns = (data.gsrns || []).map((g: any) => ({
      id: g.id,
      label: this.formatDocumentLabel(g, true),
      deliveryChallan: g.deliveryChallan,
      invoice: g.invoice,
      poNumber: g.po?.poNumber || g.poNumber,
      ...g
    }));
    if (this.selectedGsrns.length === 0 && gsrnIds.length > 0) {
      this.selectedGsrns = gsrnIds.map((id: any) => {
        const itemWithGsrn = details.find((d: any) => (d.gsrnId || d.gsrn?.id) === id);
        const gsrnData = itemWithGsrn?.gsrn || {};
        const docObj = {
          id,
          deliveryChallan: itemWithGsrn?.deliveryChallan || gsrnData.deliveryChallan || '',
          invoice: itemWithGsrn?.invoice || gsrnData.invoice || '',
          gsrnDate: gsrnData.gsrnDate || itemWithGsrn?.gsrnDate,
          po: gsrnData.po || (itemWithGsrn?.poNumber ? { poNumber: itemWithGsrn.poNumber } : undefined),
          poNumber: gsrnData.po?.poNumber || itemWithGsrn?.poNumber || ''
        };
        return {
          ...docObj,
          label: this.formatDocumentLabel(docObj, true) || `Doc #${id}`
        };
      });
    }

    if (!this.isReadOnly) {
      this.returnForm.get('branchId')?.enable();
      this.returnForm.get('gsrnIds')?.enable();
    }

    this.returnForm.patchValue({
      vendorId: data.vendorId || vendorObj?.id || null,
      branchId: data.branchId || branchObj?.id || null,
      itemGroupId: data.itemGroupId || null,
      gsrnIds: gsrnIds,
      returnDate: data.returnDate ? new Date(data.returnDate) : new Date(),
      returnReason: data.returnReason || '',
      description: data.description || ''
    });

    const filters: any = {
      gsrnType: { codeValue: { contains: 'PO', mode: 'insensitive' } }
    };
    if (data.vendorId || vendorObj?.id) {
      filters.vendorId = data.vendorId || vendorObj?.id;
    }
    if (data.branchId || branchObj?.id) {
      filters.branchId = data.branchId || branchObj?.id;
    }

    this.gsrnPayload = {
      ...this.gsrnPayload,
      filters
    };

    // Initialize sheets
    this.syncGsrnSheetsWithSelectedIds(gsrnIds, this.selectedGsrns);

    // Existing returned items
    this.gsrnDetails.clear();

    details.forEach((row: any, index: number) => {
      const gsrnId = String(row.gsrnId || row.gsrn?.id || (gsrnIds.length === 1 ? gsrnIds[0] : ''));
      const group = this.createGsrnDetailFormGroup(row, index);
      this.gsrnDetails.push(group);

      let sheet = this.gsrnSheets.find(s => String(s.id) === gsrnId);
      if (!sheet && this.gsrnSheets.length > 0) {
        sheet = this.gsrnSheets[0];
      }
      if (sheet) {
        const val = group.getRawValue();
        const newIndex = sheet.tableRows.length;
        const serials = val.serialNos || val.serialNo || [];
        const newRow: ReturnTableRow = {
          control: group,
          index: newIndex,
          srNo: row.srNo || (newIndex + 1),
          sheetId: sheet.id,
          gsrnId: sheet.id,
          gsrnNumber: sheet.gsrnNumber,
          gsrnDetailId: val.gsrnDetailId || row.gsrnDetailId || row.id || '',
          deliveryChallan: val.deliveryChallan || sheet.deliveryChallan || row.deliveryChallan || row.gsrn?.deliveryChallan || '',
          invoice: val.invoice || sheet.invoice || row.invoice || row.gsrn?.invoice || '',
          itemGroupId: val.itemGroupId || sheet.itemGroupId || row.itemGroupId || row.itemGroup?.id || data.itemGroupId || '',
          itemSubGroupId: val.itemSubGroupId || row.itemSubGroupId || '',
          itemId: val.itemId,
          itemLabel: val.itemLabel || val.itemDescription || '',
          itemCode: val.itemCode || '',
          itemDescription: val.itemDescription || val.itemLabel || '',
          itemSubGroupName: val.itemSubGroupName || row.itemSubGroup?.nameCode || '',
          make: val.make || '',
          onHandQty: Number(val.onHandQty) || 0,
          gsrnQty: Number(val.gsrnQty) || 0,
          returnQty: Number(val.returnQty) || 0,
          gsrnUom: val.uom || val.gsrnUom || val.poUom || 'Each',
          uom: val.uom || val.gsrnUom || val.poUom || 'Each',
          gsrnRate: Number(val.rate ?? val.gsrnRate) || 0,
          rate: Number(val.rate ?? val.gsrnRate) || 0,
          amount: Number(val.amount) || 0,
          stockStatus: val.stockStatus || 'Available (AVL)',
          defectReason: val.remarks || val.defectReason || '',
          remarks: val.remarks || val.defectReason || '',
          serialNo: serials,
          serialNos: serials,
          isSerialized: Boolean(val.isSerialized),
          item: val.item
        };
        sheet.tableRows = [...sheet.tableRows, newRow];
      }
    });

    if (this.isReadOnly) {
      this.returnForm.disable();
      this.gsrnDetails.disable();
    }

    this.returnForm.updateValueAndValidity();
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  onSubmit(submitStatus: boolean = true): void {
    if (this.returnForm.invalid) {
      this.returnForm.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.formInvalid', 'Please fill all required fields correctly.'));
      return;
    }

    let srCounter = 1;
    const returnItems: any[] = [];

    for (const sheet of this.gsrnSheets) {
      for (const row of sheet.tableRows) {
        if (row.control.get('isSelected')?.value) {
          const val = row.control.getRawValue();
          const returnQty = Number(val.returnQty) || 0;
          const rate = Number(val.rate ?? val.gsrnRate) || 0;
          const amount = Number(val.amount ?? (returnQty * rate)) || 0;
          const serials = Array.isArray(val.serialNos) && val.serialNos.length > 0
            ? val.serialNos
            : (Array.isArray(val.serialNo) ? val.serialNo : []);

          if (returnQty <= 0) {
            this.utilityService.showWarn(`Return quantity for ${val.itemLabel || val.itemDescription || 'item'} must be greater than 0.`);
            return;
          }

          const onHandQty = Number(val.onHandQty);
          const gsrnQty = Number(val.gsrnQty);
          if (onHandQty > 0 && returnQty > onHandQty) {
            this.utilityService.showWarn(
              `Return quantity (${returnQty}) for ${val.itemLabel || 'item'} cannot exceed Available stock (${onHandQty}).`
            );
            return;
          }
          if (gsrnQty > 0 && returnQty > gsrnQty) {
            this.utilityService.showWarn(
              `Return quantity (${returnQty}) for ${val.itemLabel || 'item'} cannot exceed GSRN quantity (${gsrnQty}).`
            );
            return;
          }

          if (val.isSerialized && serials.length !== returnQty) {
            this.utilityService.showWarn(
              `Please enter exactly ${returnQty} serial number(s) for ${val.itemLabel || val.itemDescription || 'serialized item'}.`
            );
            return;
          }

          const rowItemGroupId = val.itemGroupId
            || sheet.itemGroupId
            || this.returnForm.get('itemGroupId')?.value
            || this.selectedGsrns.find(g => g.itemGroupId)?.itemGroupId
            || '';

          returnItems.push({
            srNo: srCounter++,
            gsrnId: sheet.id || val.gsrnId,
            gsrnNumber: sheet.gsrnNumber || val.gsrnNumber || '',
            gsrnDetailId: val.gsrnDetailId || '',
            deliveryChallan: val.deliveryChallan || sheet.deliveryChallan || '',
            invoice: val.invoice || sheet.invoice || '',
            itemGroupId: rowItemGroupId,
            itemSubGroupId: val.itemSubGroupId || '',
            itemId: val.itemId,
            itemCode: val.itemCode || '',
            itemDescription: val.itemDescription || val.itemLabel || '',
            make: val.make || '',
            uom: val.uom || val.gsrnUom || 'Each',
            gsrnQty: Number(val.gsrnQty) || 0,
            returnQty: returnQty,
            rate: rate,
            amount: amount,
            remarks: val.remarks || val.defectReason || '',
            serialNos: serials
          });
        }
      }
    }

    if (returnItems.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.atLeastOneItemRequiredInSheets', 'Please add and select at least one item to return in the return sheets.')
      );
      return;
    }

    const formRaw = this.returnForm.getRawValue();
    const branchId = formRaw.branchId
      || this.selectedBranchId
      || this.gsrnSheets.find(s => s.branchId)?.branchId
      || localStorage.getItem('selectBranchId')
      || localStorage.getItem('branchId')
      || localStorage.getItem('branch')
      || '';

    const returnDateISO = formRaw.returnDate ? new Date(formRaw.returnDate).toISOString() : new Date().toISOString();

    const payload: any = {
      vendorId: formRaw.vendorId,
      branchId: branchId,
      returnDate: returnDateISO,
      returnReason: formRaw.returnReason || '',
      description: formRaw.description || '',
      submit: submitStatus,
      returnItems: returnItems
    };

    this.isSubmitting = true;
    this.cdr.markForCheck();

    const request$ = this.isEditMode && this.recordId
      ? this.procurementService.updateSupplierReturn(this.recordId, payload)
      : this.procurementService.addSupplierReturn(payload);

    request$.subscribe({
      next: () => {
        this.isSubmitting = false;
        this.router.navigateByUrl(this.returnUrl);
      },
      error: () => {
        this.isSubmitting = false;
        this.cdr.markForCheck();
      }
    });
  }

  onReset(): void {
    this.selectedVendorOption = null;
    this.selectedBranchOption = null;
    this.selectedBranchId = null;
    this.selectedGsrns = [];
    this.selectedGsrnIds = [];
    this.gsrnSheets = [];
    this.returnForm.reset({
      returnDate: new Date(),
      vendorId: null,
      branchId: null,
      itemGroupId: null,
      gsrnIds: []
    });
    this.returnForm.get('branchId')?.enable();
    this.returnForm.get('gsrnIds')?.disable();
    this.gsrnDetails.clear();
    this.gsrnPayload = {
      ...this.gsrnPayload,
      filters: {}
    };
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
