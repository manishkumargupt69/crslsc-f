import {
  Component, Input, ChangeDetectionStrategy, ChangeDetectorRef,
  OnInit, OnChanges, SimpleChanges, signal, TemplateRef, ViewChild,
  AfterViewInit, DestroyRef, inject, computed
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DecimalPipe } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

@Component({
  selector: 'app-ext-js-step3-work-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule, primeNgModules,
    LazyDropdownComponent, SortableFilterTableComponent, DecimalPipe
  ],
  templateUrl: './ext-js-step3-work-list.component.html',
})
export class ExtJsStep3WorkListComponent implements OnInit, OnChanges, AfterViewInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private cdr = inject(ChangeDetectorRef);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  @Input({ required: true }) formArray!: FormArray;
  @Input() isReadOnly = false;

  readonly tableData = signal<FormGroup[]>([]);

  // ── Dialog state for Add / Edit ───────────────────────────────────────────
  showDialog = false;
  editingIndex: number | null = null;
  laborForm!: FormGroup;

  selectedWorkGroupData: any = null;
  selectedItemData: any = null;

  readonly billToOptions = [
    { label: 'PAID', value: 'PAID' },
    { label: 'CUSTOMER', value: 'CUSTOMER' },
    { label: 'WARRANTY', value: 'WARRANTY' },
    { label: 'INSURANCE', value: 'INSURANCE' },
    { label: 'FOC', value: 'FOC' }
  ];

  // ── Cell templates ────────────────────────────────────────────────────────
  @ViewChild('lineNoCol',          { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('itemNameCol',        { static: false }) itemNameCol!: TemplateRef<any>;
  @ViewChild('laborCodeCol',       { static: false }) laborCodeCol!: TemplateRef<any>;
  @ViewChild('billToCol',          { static: false }) billToCol!: TemplateRef<any>;
  @ViewChild('hsnSacCol',          { static: false }) hsnSacCol!: TemplateRef<any>;
  @ViewChild('qtyCol',             { static: false }) qtyCol!: TemplateRef<any>;
  @ViewChild('uomCol',             { static: false }) uomCol!: TemplateRef<any>;
  @ViewChild('rateCol',            { static: false }) rateCol!: TemplateRef<any>;
  @ViewChild('discountCol',        { static: false }) discountCol!: TemplateRef<any>;
  @ViewChild('taxableCol',         { static: false }) taxableCol!: TemplateRef<any>;
  @ViewChild('cgstCol',            { static: false }) cgstCol!: TemplateRef<any>;
  @ViewChild('sgstCol',            { static: false }) sgstCol!: TemplateRef<any>;
  @ViewChild('igstCol',            { static: false }) igstCol!: TemplateRef<any>;
  @ViewChild('totalLaborAmountCol',{ static: false }) totalLaborAmountCol!: TemplateRef<any>;

  cellTemplates: Record<string, TemplateRef<any>> = {};

  // ── Endpoints & payloads ──────────────────────────────────────────────────
  readonly workGroupEndpoint = 'itemWorkSubGroup/search-itemWorkSubGroup';
  readonly workItemEndpoint  = 'item/search-item';

  readonly workGroupPayload = {
    page: 1, limit: 100,
    select: {
      id: true, itemWorkGroupMasterId: true,
      itemWorkSubGroup: { select: { id: true, codeType: true, codeValue: true } }
    },
    filters: { itemWorkGroupMaster: { itemWorkGroup: { codeValue: 'Fleet Maintenance' } } }
  };

  readonly columns: SortableFilterColumn[] = [
    { key: 'lineNo',          header: '#',                                                         sortable: false, filterable: false, minWidth: '3.5rem', align: 'center' },
    { key: 'item_name',       header: this.t('label.workItem', 'Work Item / Description') + ' *', minWidth: '16rem' },
    { key: 'laborCode',       header: this.t('label.laborCode', 'Labor Code'),                     minWidth: '8.5rem' },
    { key: 'billTo',          header: this.t('label.billTo', 'Bill To'),                           minWidth: '7rem',  align: 'center' },
    { key: 'hsn_sac',         header: this.t('label.hsnSacCode', 'HSN/SAC'),                       minWidth: '7rem',  align: 'center' },
    { key: 'quantity',        header: this.t('label.quantity', 'Qty'),                             minWidth: '5rem',  align: 'right' },
    { key: 'UOM_unit',        header: this.t('label.uom', 'UOM'),                                  minWidth: '5.5rem', align: 'center' },
    { key: 'price_per_unit',  header: this.t('label.unitRate', 'Rate'),                            minWidth: '7.5rem', align: 'right' },
    { key: 'discount_rebate', header: this.t('label.discountRebate', 'Discount'),                  minWidth: '6.5rem', align: 'right' },
    { key: 'taxableValue',    header: this.t('label.taxableAmount', 'Taxable Val'),                minWidth: '8rem',  align: 'right' },
    { key: 'cgstAmount',      header: this.t('label.cgstAmount', 'CGST'),                          minWidth: '6.5rem', align: 'right' },
    { key: 'sgstUtgstAmount', header: this.t('label.sgstAmount', 'SGST'),                          minWidth: '6.5rem', align: 'right' },
    { key: 'igstAmount',      header: this.t('label.igstAmount', 'IGST'),                          minWidth: '6.5rem', align: 'right' },
    { key: 'totalLaborAmount',header: this.t('label.totalLaborAmount', 'Total Amt'),               minWidth: '8.5rem', align: 'right' },
  ];

  readonly workGroupResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      label: item.itemWorkSubGroup?.codeValue || 'Unknown Group', value: item.id
    }));

  readonly workItemResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      label: item.nameCode || item.itemName || 'Unknown Item',
      value: item.id,
      fullData: item
    }));

  getItemPayload(): any {
    const wSubGroupId = this.laborForm?.get('workSubGroupId')?.value;
    return {
      page: 1, limit: 100, sortBy: 'nameCode', sortOrder: 'asc',
      select: { id: true, nameCode: true, itemName: true, itemCode: true, uom: true, hsnSacCode: true },
      filters: {
        ...(wSubGroupId ? { workSubGroupId: { equals: wSubGroupId } } : {}),
        goodsService: { codeValue: 'Services' }
      }
    };
  }

  // ── Computed Summary Totals ───────────────────────────────────────────────
  readonly totalQty = computed(() =>
    this.tableData().reduce((acc, row) => acc + (parseFloat(row.get('quantity')?.value) || 0), 0)
  );

  readonly totalTaxable = computed(() =>
    this.tableData().reduce((acc, row) => acc + (parseFloat(row.get('taxableValue')?.value) || 0), 0)
  );

  readonly totalTax = computed(() =>
    this.tableData().reduce((acc, row) => {
      const cgst = parseFloat(row.get('cgstAmount')?.value) || 0;
      const sgst = parseFloat(row.get('sgstUtgstAmount')?.value) || 0;
      const igst = parseFloat(row.get('igstAmount')?.value) || 0;
      return acc + cgst + sgst + igst;
    }, 0)
  );

  readonly grandTotal = computed(() =>
    this.tableData().reduce((acc, row) => acc + (parseFloat(row.get('totalLaborAmount')?.value) || 0), 0)
  );

  // ── Dialog Lifecycle ──────────────────────────────────────────────────────
  openAddDialog(): void {
    this.editingIndex = null;
    this.laborForm = this._buildLaborForm();
    this.selectedWorkGroupData = null;
    this.selectedItemData = null;
    this.showDialog = true;
    this.cdr.markForCheck();
  }

  openEditDialog(idx: number): void {
    const ctrl = this.formArray.at(idx) as FormGroup;
    const val = ctrl.getRawValue();
    this.editingIndex = idx;
    this.laborForm = this._buildLaborForm(val);

    const wSubGroupId = val.workSubGroupId || val.itemSupGroupId;
    this.selectedWorkGroupData = wSubGroupId ? { value: wSubGroupId, label: val.itemSupGroupName || wSubGroupId } : null;
    this.selectedItemData = val.itemId ? { value: val.itemId, label: val.item_name || val.workItemName || val.itemId } : null;

    this.showDialog = true;
    this.cdr.markForCheck();
  }

  cancelDialog(): void {
    this.showDialog = false;
    this.editingIndex = null;
    this.cdr.markForCheck();
  }

  saveDialog(): void {
    this.laborForm.markAllAsTouched();
    if (this.laborForm.invalid) return;

    this.recalculateAmounts();
    const val = this.laborForm.getRawValue();

    if (this.editingIndex !== null) {
      const ctrl = this.formArray.at(this.editingIndex) as FormGroup;
      ctrl.patchValue(val);
    } else {
      const sNo = String(this.formArray.length + 1);
      val['s.No'] = sNo;
      val.lineNo = this.formArray.length + 1;
      this.formArray.push(this._buildLaborForm(val));
    }

    this._refreshTableData();
    this.showDialog = false;
    this.editingIndex = null;
    this.cdr.markForCheck();
  }

  deleteRow(idx: number): void {
    this.formArray.removeAt(idx);
    // Renumber lines
    this.formArray.controls.forEach((ctrl: any, i: number) => {
      ctrl.get('s.No')?.setValue(String(i + 1), { emitEvent: false });
      ctrl.get('lineNo')?.setValue(i + 1, { emitEvent: false });
    });
    this._refreshTableData();
    this.cdr.markForCheck();
  }

  // ── Dropdown selection handlers in dialog ──────────────────────────────────
  onWorkGroupSelect(event: any): void {
    const label = event?.label || '';
    this.laborForm.get('itemSupGroupName')?.setValue(label, { emitEvent: false });
    this.laborForm.get('itemId')?.setValue(null);
    this.selectedItemData = null;
    this.cdr.markForCheck();
  }

  onItemSelect(event: any): void {
    const item = event?.fullData || event;
    const label = item?.nameCode || item?.itemName || event?.label || '';
    this.laborForm.get('item_name')?.setValue(label, { emitEvent: false });
    this.laborForm.get('workItemName')?.setValue(label, { emitEvent: false });

    if (item?.itemCode) {
      this.laborForm.get('laborCode')?.setValue(item.itemCode, { emitEvent: false });
    }
    if (item?.hsnSacCode) {
      this.laborForm.get('hsn_sac')?.setValue(item.hsnSacCode, { emitEvent: false });
    }
    if (item?.uom) {
      this.laborForm.get('UOM_unit')?.setValue(item.uom, { emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  // ── Real-time Financial Calculations ───────────────────────────────────────
  recalculateAmounts(): void {
    if (!this.laborForm) return;

    const qty = parseFloat(this.laborForm.get('quantity')?.value) || 0;
    const rate = parseFloat(this.laborForm.get('price_per_unit')?.value) || 0;
    const discount = parseFloat(this.laborForm.get('discount_rebate')?.value) || 0;

    const taxable = Math.max(0, +((qty * rate) - discount).toFixed(2));
    this.laborForm.get('taxableValue')?.setValue(taxable, { emitEvent: false });

    const cgstR = parseFloat(this.laborForm.get('cgstRate')?.value) || 0;
    const sgstR = parseFloat(this.laborForm.get('sgstUtgstRate')?.value) || 0;
    const igstR = parseFloat(this.laborForm.get('igstRate')?.value) || 0;

    const cgstA = +((taxable * cgstR) / 100).toFixed(2);
    const sgstA = +((taxable * sgstR) / 100).toFixed(2);
    const igstA = +((taxable * igstR) / 100).toFixed(2);

    this.laborForm.get('cgstAmount')?.setValue(cgstA, { emitEvent: false });
    this.laborForm.get('sgstUtgstAmount')?.setValue(sgstA, { emitEvent: false });
    this.laborForm.get('igstAmount')?.setValue(igstA, { emitEvent: false });

    const total = +(taxable + cgstA + sgstA + igstA).toFixed(2);
    this.laborForm.get('totalLaborAmount')?.setValue(total, { emitEvent: false });
  }

  private _buildLaborForm(val?: any): FormGroup {
    const sNo = val?.['s.No'] ?? val?.lineNo ?? '';
    const discount = val?.['discount/Rebate'] ?? val?.discount_rebate ?? 0;
    const wSubGroup = val?.workSubGroupId ?? val?.itemSupGroupId ?? null;
    const itemName = val?.item_name ?? val?.workItemName ?? '';

    return this.fb.group({
      's.No':             [sNo],
      lineNo:             [val?.lineNo ?? sNo],
      billTo:             [val?.billTo ?? 'PAID'],
      laborCode:          [val?.laborCode ?? ''],
      workSubGroupId:     [wSubGroup],
      itemSupGroupId:     [wSubGroup],
      itemSupGroupName:   [val?.itemSupGroupName ?? ''],
      itemId:             [val?.itemId ?? null],
      item_name:          [itemName, Validators.required],
      workItemName:       [itemName],
      hsn_sac:            [val?.hsn_sac ?? ''],
      quantity:           [val?.quantity ?? 1, [Validators.required, Validators.min(0)]],
      UOM_unit:           [val?.UOM_unit ?? 'Hours'],
      price_per_unit:     [val?.price_per_unit ?? 0, [Validators.required, Validators.min(0)]],
      'discount/Rebate':  [discount],
      discount_rebate:    [discount],
      taxableValue:       [val?.taxableValue ?? 0],
      cgstRate:           [val?.cgstRate ?? 0],
      cgstAmount:         [val?.cgstAmount ?? 0],
      sgstUtgstRate:      [val?.sgstUtgstRate ?? 0],
      sgstUtgstAmount:    [val?.sgstUtgstAmount ?? 0],
      igstRate:           [val?.igstRate ?? 0],
      igstAmount:         [val?.igstAmount ?? 0],
      totalLaborAmount:   [val?.totalLaborAmount ?? 0],
      remarks:            [val?.remarks ?? ''],
    });
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this._refreshTableData();
    this.formArray.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this._refreshTableData();
        this.cdr.markForCheck();
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['formArray'] && !changes['formArray'].firstChange) {
      this._refreshTableData();
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplates = {
      lineNo:           this.lineNoCol,
      item_name:        this.itemNameCol,
      laborCode:        this.laborCodeCol,
      billTo:           this.billToCol,
      hsn_sac:          this.hsnSacCol,
      quantity:         this.qtyCol,
      UOM_unit:         this.uomCol,
      price_per_unit:   this.rateCol,
      discount_rebate:  this.discountCol,
      taxableValue:     this.taxableCol,
      cgstAmount:       this.cgstCol,
      sgstUtgstAmount:  this.sgstCol,
      igstAmount:       this.igstCol,
      totalLaborAmount: this.totalLaborAmountCol,
    };
    this.cdr.markForCheck();
  }

  private _refreshTableData(): void {
    this.tableData.set([...(this.formArray.controls as FormGroup[])]);
  }
}
