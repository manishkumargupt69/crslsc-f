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
  selector: 'app-ext-js-step4-material-used',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule, primeNgModules,
    LazyDropdownComponent, SortableFilterTableComponent, DecimalPipe
  ],
  templateUrl: './ext-js-step4-material-used.component.html',
})
export class ExtJsStep4MaterialUsedComponent implements OnInit, OnChanges, AfterViewInit {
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
  materialForm!: FormGroup;

  selectedItemData: any = null;

  readonly billToOptions = [
    { label: 'PAID', value: 'PAID' },
    { label: 'CUSTOMER', value: 'CUSTOMER' },
    { label: 'WARRANTY', value: 'WARRANTY' },
    { label: 'INSURANCE', value: 'INSURANCE' },
    { label: 'FOC', value: 'FOC' }
  ];

  // ── Cell templates ────────────────────────────────────────────────────────
  @ViewChild('lineNoCol',           { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('partNoCol',           { static: false }) partNoCol!: TemplateRef<any>;
  @ViewChild('itemNameCol',         { static: false }) itemNameCol!: TemplateRef<any>;
  @ViewChild('billToCol',           { static: false }) billToCol!: TemplateRef<any>;
  @ViewChild('hsnSacCol',           { static: false }) hsnSacCol!: TemplateRef<any>;
  @ViewChild('qtyCol',              { static: false }) qtyCol!: TemplateRef<any>;
  @ViewChild('uomCol',              { static: false }) uomCol!: TemplateRef<any>;
  @ViewChild('rateCol',             { static: false }) rateCol!: TemplateRef<any>;
  @ViewChild('discountCol',         { static: false }) discountCol!: TemplateRef<any>;
  @ViewChild('taxableCol',          { static: false }) taxableCol!: TemplateRef<any>;
  @ViewChild('gstPercentCol',       { static: false }) gstPercentCol!: TemplateRef<any>;
  @ViewChild('gstAmountCol',        { static: false }) gstAmountCol!: TemplateRef<any>;
  @ViewChild('totalPartsAmountCol', { static: false }) totalPartsAmountCol!: TemplateRef<any>;

  cellTemplates: Record<string, TemplateRef<any>> = {};

  // ── Item Master Lookup Endpoint & Payload ──────────────────────────────────
  readonly itemEndpoint = 'item/search-item';

  getItemPayload(): any {
    return {
      page: 1, limit: 100, sortBy: 'nameCode', sortOrder: 'asc',
      select: { id: true, nameCode: true, itemName: true, itemCode: true, uom: true, hsnSacCode: true, standardCost: true }
    };
  }

  readonly itemResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      label: item.nameCode || item.itemName || item.itemCode || 'Unknown Item',
      value: item.id,
      fullData: item
    }));

  readonly columns: SortableFilterColumn[] = [
    { key: 'lineNo',           header: '#',                                                         sortable: false, filterable: false, minWidth: '3.5rem', align: 'center' },
    { key: 'partNo',           header: this.t('label.partNo', 'Part No'),                           minWidth: '9rem' },
    { key: 'item_name',        header: this.t('label.item', 'Part Description') + ' *',             minWidth: '16rem' },
    { key: 'billTo',           header: this.t('label.billTo', 'Bill To'),                           minWidth: '7rem',  align: 'center' },
    { key: 'hsn_sac',          header: this.t('label.hsnSacCode', 'HSN/SAC'),                       minWidth: '7rem',  align: 'center' },
    { key: 'quantity',         header: this.t('label.quantity', 'Qty'),                             minWidth: '5rem',  align: 'right' },
    { key: 'UOM_unit',         header: this.t('label.uom', 'UOM'),                                  minWidth: '5.5rem', align: 'center' },
    { key: 'price_per_unit',   header: this.t('label.unitRate', 'Rate'),                            minWidth: '7.5rem', align: 'right' },
    { key: 'discount_rebate',  header: this.t('label.discountRebate', 'Discount'),                  minWidth: '6.5rem', align: 'right' },
    { key: 'taxableValue',     header: this.t('label.taxableAmount', 'Taxable Val'),                minWidth: '8rem',  align: 'right' },
    { key: 'gst_tax_percent',  header: this.t('label.gstTaxPercent', 'GST %'),                      minWidth: '5.5rem', align: 'right' },
    { key: 'gst_amount',       header: this.t('label.gstAmount', 'GST Amt'),                        minWidth: '7.5rem', align: 'right' },
    { key: 'totalPartsAmount', header: this.t('label.totalPartsAmount', 'Total Amt'),               minWidth: '8.5rem', align: 'right' },
  ];

  // ── Computed Summary Totals ───────────────────────────────────────────────
  readonly totalItems = computed(() => this.tableData().length);

  readonly totalQty = computed(() =>
    this.tableData().reduce((acc, row) => {
      const q = parseFloat(row.get('quantity')?.value) || parseFloat(row.get('usedQty')?.value) || 0;
      return acc + q;
    }, 0)
  );

  readonly totalTaxable = computed(() =>
    this.tableData().reduce((acc, row) => acc + (parseFloat(row.get('taxableValue')?.value) || 0), 0)
  );

  readonly totalTax = computed(() =>
    this.tableData().reduce((acc, row) => {
      const gst = parseFloat(row.get('gst_amount')?.value);
      if (!isNaN(gst) && gst > 0) return acc + gst;
      const cgst = parseFloat(row.get('cgstAmount')?.value) || 0;
      const sgst = parseFloat(row.get('sgst_UtgstAmount')?.value) || 0;
      const igst = parseFloat(row.get('igstAmount')?.value) || 0;
      return acc + cgst + sgst + igst;
    }, 0)
  );

  readonly grandTotal = computed(() =>
    this.tableData().reduce((acc, row) => {
      const total = parseFloat(row.get('totalPartsAmount')?.value) || parseFloat(row.get('amount')?.value) || 0;
      return acc + total;
    }, 0)
  );

  // ── Dialog Lifecycle ──────────────────────────────────────────────────────
  openAddDialog(): void {
    this.editingIndex = null;
    this.materialForm = this._buildMaterialForm();
    this.selectedItemData = null;
    this.showDialog = true;
    this.cdr.markForCheck();
  }

  openEditDialog(idx: number): void {
    const ctrl = this.formArray.at(idx) as FormGroup;
    const val = ctrl.getRawValue();
    this.editingIndex = idx;
    this.materialForm = this._buildMaterialForm(val);
    this.selectedItemData = val.itemId ? { value: val.itemId, label: val.item_name || val.itemName || val.itemId } : null;
    this.showDialog = true;
    this.cdr.markForCheck();
  }

  cancelDialog(): void {
    this.showDialog = false;
    this.editingIndex = null;
    this.cdr.markForCheck();
  }

  saveDialog(): void {
    this.materialForm.markAllAsTouched();
    if (this.materialForm.invalid) return;

    this.recalculateAmounts();
    const val = this.materialForm.getRawValue();

    if (this.editingIndex !== null) {
      const ctrl = this.formArray.at(this.editingIndex) as FormGroup;
      ctrl.patchValue(val);
    } else {
      const sNo = String(this.formArray.length + 1);
      val['s.No'] = sNo;
      val.lineNo = this.formArray.length + 1;
      this.formArray.push(this._buildMaterialForm(val));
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

  // ── Dropdown Selection Handler ────────────────────────────────────────────
  onItemSelect(event: any): void {
    const item = event?.fullData || event;
    const label = item?.nameCode || item?.itemName || event?.label || '';
    this.materialForm.get('item_name')?.setValue(label, { emitEvent: false });
    this.materialForm.get('itemName')?.setValue(label, { emitEvent: false });

    if (item?.itemCode) {
      this.materialForm.get('partNo')?.setValue(item.itemCode, { emitEvent: false });
    }
    if (item?.hsnSacCode) {
      this.materialForm.get('hsn_sac')?.setValue(item.hsnSacCode, { emitEvent: false });
    }
    if (item?.uom) {
      this.materialForm.get('UOM_unit')?.setValue(item.uom, { emitEvent: false });
      this.materialForm.get('uom')?.setValue(item.uom, { emitEvent: false });
    }
    if (item?.standardCost != null || item?.rate != null) {
      const cost = item.standardCost ?? item.rate;
      this.materialForm.get('price_per_unit')?.setValue(cost, { emitEvent: false });
      this.materialForm.get('unitRetailPrice')?.setValue(cost, { emitEvent: false });
    }
    this.recalculateAmounts();
    this.cdr.markForCheck();
  }

  // ── Real-time Financial Calculations ───────────────────────────────────────
  recalculateAmounts(): void {
    if (!this.materialForm) return;

    const qty = parseFloat(this.materialForm.get('quantity')?.value) || 0;
    const rate = parseFloat(this.materialForm.get('price_per_unit')?.value) || 0;
    const discount = parseFloat(this.materialForm.get('discount_rebate')?.value) || 0;

    // Synchronize aliases
    this.materialForm.get('usedQty')?.setValue(qty, { emitEvent: false });
    this.materialForm.get('unitRetailPrice')?.setValue(rate, { emitEvent: false });
    this.materialForm.get('discount/Rebate')?.setValue(discount, { emitEvent: false });

    // Taxable = (Qty * Rate) - Discount
    const taxable = Math.max(0, +((qty * rate) - discount).toFixed(2));
    this.materialForm.get('taxableValue')?.setValue(taxable, { emitEvent: false });

    const gstPct = parseFloat(this.materialForm.get('gst_tax_percent')?.value) || 0;
    const cgstR = parseFloat(this.materialForm.get('cgstRate')?.value) || 0;
    const sgstR = parseFloat(this.materialForm.get('sgstUtgstRate')?.value) || 0;
    const igstR = parseFloat(this.materialForm.get('igstRate')?.value) || 0;

    let cgstA = 0;
    let sgstA = 0;
    let igstA = 0;
    let totalGst = 0;

    if (cgstR > 0 || sgstR > 0 || igstR > 0) {
      cgstA = +((taxable * cgstR) / 100).toFixed(2);
      sgstA = +((taxable * sgstR) / 100).toFixed(2);
      igstA = +((taxable * igstR) / 100).toFixed(2);
      totalGst = +(cgstA + sgstA + igstA).toFixed(2);
      const effectiveRate = +(cgstR + sgstR + igstR).toFixed(2);
      this.materialForm.get('gst_tax_percent')?.setValue(effectiveRate, { emitEvent: false });
    } else if (gstPct > 0) {
      totalGst = +((taxable * gstPct) / 100).toFixed(2);
      const existingIgst = parseFloat(this.materialForm.get('igstAmount')?.value) || 0;
      if (existingIgst > 0) {
        igstA = totalGst;
      } else {
        cgstA = +(totalGst / 2).toFixed(2);
        sgstA = +(totalGst - cgstA).toFixed(2);
      }
    } else {
      totalGst = parseFloat(this.materialForm.get('gst_amount')?.value) || 0;
      cgstA = parseFloat(this.materialForm.get('cgstAmount')?.value) || 0;
      sgstA = parseFloat(this.materialForm.get('sgst_UtgstAmount')?.value) || 0;
      igstA = parseFloat(this.materialForm.get('igstAmount')?.value) || 0;
    }

    this.materialForm.get('cgstAmount')?.setValue(cgstA, { emitEvent: false });
    this.materialForm.get('sgst_UtgstAmount')?.setValue(sgstA, { emitEvent: false });
    this.materialForm.get('igstAmount')?.setValue(igstA, { emitEvent: false });
    this.materialForm.get('gst_amount')?.setValue(totalGst, { emitEvent: false });

    const total = +(taxable + totalGst).toFixed(2);
    this.materialForm.get('totalPartsAmount')?.setValue(total, { emitEvent: false });
    this.materialForm.get('amount')?.setValue(total, { emitEvent: false });
  }

  private _buildMaterialForm(val?: any): FormGroup {
    const sNo = val?.['s.No'] ?? val?.lineNo ?? '';
    const discount = val?.['discount/Rebate'] ?? val?.discount_rebate ?? 0;
    const price = val?.price_per_unit ?? val?.unitRetailPrice ?? 0;
    const totalAmt = val?.totalPartsAmount ?? val?.amount ?? 0;
    const itemName = val?.item_name ?? val?.itemName ?? '';
    const qty = val?.quantity != null ? parseFloat(val.quantity) : (val?.usedQty != null ? parseFloat(val.usedQty) : 1);

    return this.fb.group({
      's.No':             [sNo],
      lineNo:             [val?.lineNo ?? sNo],
      billTo:             [val?.billTo ?? 'PAID'],
      partNo:             [val?.partNo ?? ''],
      itemId:             [val?.itemId ?? null],
      item_name:          [itemName, Validators.required],
      itemName:           [itemName],
      hsn_sac:            [val?.hsn_sac ?? ''],
      quantity:           [qty, [Validators.required, Validators.min(0.01)]],
      usedQty:            [qty],
      UOM_unit:           [val?.UOM_unit ?? val?.uom ?? 'Piece'],
      uom:                [val?.UOM_unit ?? val?.uom ?? 'Piece'],
      price_per_unit:     [price != null ? parseFloat(price) : 0, [Validators.required, Validators.min(0)]],
      unitRetailPrice:    [val?.unitRetailPrice != null ? parseFloat(val.unitRetailPrice) : (price != null ? parseFloat(price) : 0)],
      'discount/Rebate':  [discount != null ? parseFloat(discount) : 0],
      discount_rebate:    [discount != null ? parseFloat(discount) : 0],
      taxableValue:       [val?.taxableValue != null ? parseFloat(val.taxableValue) : 0],
      cgstRate:           [val?.cgstRate != null ? parseFloat(val.cgstRate) : 0],
      cgstAmount:         [val?.cgstAmount != null ? parseFloat(val.cgstAmount) : 0],
      sgstUtgstRate:      [val?.sgstUtgstRate != null ? parseFloat(val.sgstUtgstRate) : 0],
      sgst_UtgstAmount:   [val?.sgst_UtgstAmount != null ? parseFloat(val.sgst_UtgstAmount) : (val?.sgstUtgstAmount != null ? parseFloat(val.sgstUtgstAmount) : 0)],
      igstRate:           [val?.igstRate != null ? parseFloat(val.igstRate) : 0],
      igstAmount:         [val?.igstAmount != null ? parseFloat(val.igstAmount) : 0],
      gst_tax_percent:    [val?.gst_tax_percent != null ? parseFloat(val.gst_tax_percent) : 0],
      gst_amount:         [val?.gst_amount != null ? parseFloat(val.gst_amount) : 0],
      totalPartsAmount:   [totalAmt != null ? parseFloat(totalAmt) : 0],
      amount:             [totalAmt != null ? parseFloat(totalAmt) : 0],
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
      partNo:           this.partNoCol,
      item_name:        this.itemNameCol,
      billTo:           this.billToCol,
      hsn_sac:          this.hsnSacCol,
      quantity:         this.qtyCol,
      UOM_unit:         this.uomCol,
      price_per_unit:   this.rateCol,
      discount_rebate:  this.discountCol,
      taxableValue:     this.taxableCol,
      gst_tax_percent:  this.gstPercentCol,
      gst_amount:       this.gstAmountCol,
      totalPartsAmount: this.totalPartsAmountCol,
    };
    this.cdr.markForCheck();
  }

  private _refreshTableData(): void {
    this.tableData.set([...(this.formArray.controls as FormGroup[])]);
  }
}
