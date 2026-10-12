import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, inject, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  ITEM_ENDPOINTS,
  ITEM_GROUP_ENDPOINTS,
  ITEM_SUB_GROUP_ENDPOINTS,
  LOCATION_ENDPOINTS,
  PAYMENT_TERMS_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  STORE_ENDPOINTS,
  VENDOR_ENDPOINTS
} from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { UtilityService } from '@/layout/service/utility.service';
import { ProcurementService } from '../../procurement.service';

interface Option {
  id: string;
  nameCode?: string;
  codeValue?: string;
  itemCode?: string;
  itemName?: string;
  uom?: string;
  hsnSacCode?: { hsnSacCode?: string; gstRate?: number | string };
  address1?: string;
  code?: string;
  name?: string;
  storeName?: string;
  branchName?: string;
  branchCode?: string;
  stateId?: string;
  itemGroupId?: string;
  itemSubGroupId?: string;
  preferredVendorId?: string;
  preferredVendor?: { id?: string };
}

@Component({
  selector: 'app-po-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    DatePickerModule,
    InputNumberModule,
    InputTextModule,
    TableModule,
    LazyDropdownComponent
  ],
  templateUrl: './po-form.component.html',
  styleUrl: './po-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PoFormComponent implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly service = inject(ProcurementService);
  private readonly utility = inject(UtilityService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly endpoints = {
    branch: LOCATION_ENDPOINTS.GET_ALL,
    deliveryStore: STORE_ENDPOINTS.GET_ALL,
    vendor: VENDOR_ENDPOINTS.GET_ALL,
    itemGroup: ITEM_GROUP_ENDPOINTS.GET_ALL,
    itemSubGroup: ITEM_SUB_GROUP_ENDPOINTS.GET_ALL,
    item: ITEM_ENDPOINTS.GET_ALL,
    paymentTerm: PAYMENT_TERMS_ENDPOINTS.GET_ALL,
    paymentMode: QUICK_CODE_ENDPOINTS.GET_ALL,
    deliveryMode: QUICK_CODE_ENDPOINTS.GET_ALL,
    poPaymentStatus: QUICK_CODE_ENDPOINTS.GET_ALL
  };

  readonly payloads = {
    branch: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true, branchName: true, branchCode: true, stateId: true } },
    deliveryStore: { sortBy: 'storeName', sortOrder: 'asc', select: { id: true, storeName: true } },
    vendor: {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, nameCode: true, name: true, address1: true, stateId: true, status: { select: { codeValue: true } } },
      filters: { status: { codeValue: 'Approved' } }
    },
    itemNature: { select: { id: true, codeValue: true } },
    itemGroup: { sortBy: 'nameCode', sortOrder: 'asc', select: { id: true, nameCode: true } },
    paymentTerm: { sortBy: 'name', sortOrder: 'asc', select: { id: true, name: true } },
    paymentMode: { filters: { codeType: 'PaymentMode' }, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeValue: true } },
    deliveryMode: { filters: { codeType: 'PODeliveryMode' }, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeValue: true } },
    poPaymentStatus: { filters: { codeType: 'PaymentStatus' }, sortBy: 'codeValue', sortOrder: 'asc', select: { id: true, codeValue: true } }
  };

  readonly form = this.fb.group({
    poDate: [null as Date | null, Validators.required],
    branchId: [null as string | null, Validators.required],
    deliveryStoreId: [null as string | null, Validators.required],
    vendorId: [null as string | null, Validators.required],
    vendorCode: [{ value: '', disabled: true }],
    vendoraddress: ['', Validators.required],
    itemGroupId: [null as string | null, Validators.required],
    itemNatureId: [null as string | null, Validators.required],
    expectedDeliveryDate: [null as Date | null, Validators.required],
    actualDeliveryDate: [null as Date | null],
    paymentTermId: [null as string | null, Validators.required],
    poAmount: [{ value: 0, disabled: true }],
    paymentModeId: [null as string | null, Validators.required],
    deliveryModeId: [null as string | null, Validators.required],
    poPaymentStatusId: [null as string | null, Validators.required],
    remarks: [''],
    PODetails: this.fb.array<FormGroup>([])
  });

  readonly detailForm = this.fb.group({
    id: [null],
    itemSubGroupId: [null as string | null, Validators.required],
    itemId: [null as string | null, Validators.required],
    itemSubGroupOption: [{ value: null as Option | null, disabled: true }],
    itemOption: [{ value: null as Option | null, disabled: true }],
    itemCode: [{ value: '', disabled: true }],
    itemName: [{ value: '', disabled: true }],
    Uom: [{ value: '', disabled: true }],
    hsnCode: [{ value: '', disabled: true }],
    orderedQuantity: [null as number | null, [Validators.required, Validators.min(1)]],
    make: [''],
    unitRate: [null as number | null, [Validators.required, Validators.min(1)]],
    amountWithoutTax: [{ value: 0, disabled: true }],
    taxRate: [{ value: 0, disabled: true }],
    igst: [{ value: 0, disabled: true }],
    cgst: [{ value: 0, disabled: true }],
    sgst: [{ value: 0, disabled: true }],
    totalAmount: [{ value: 0, disabled: true }]
  });

  // ── Inputs / outputs ───────────────────────────────────────────────
  /** ID of the PO to load (for edit or view modes) */
  @Input() editId: string | null = null;
  /** Alternate alias for PO ID */
  @Input() poId: string | null = null;
  /** Read-only view flag */
  @Input() viewOnly = false;
  /** Read-only flag */
  @Input() isReadOnly = false;
  /** When true the form is embedded in a dialog — disables router navigation */
  @Input() isModal = false;
  /** Whether to show form bottom action buttons (save, submit, cancel) */
  @Input() showActions = true;
  /** Emitted after a successful save/submit when running in modal mode */
  @Output() saved = new EventEmitter<void>();
  /** Emitted when the user cancels while in modal mode */
  @Output() cancelled = new EventEmitter<void>();

  showDetailForm = false;
  readonly minDate = new Date();
  editingDetailIndex: number | null = null;
  private returnUrl = '/procurement/po';

  selected = {
    branch: null as Option | null,
    deliveryStore: null as Option | null,
    vendor: null as Option | null,
    itemNature: null as Option | null,
    itemGroup: null as Option | null,
    paymentTerm: null as Option | null,
    paymentMode: null as Option | null,
    deliveryMode: null as Option | null,
    poPaymentStatus: null as Option | null
  };

  get PODetails(): FormArray<FormGroup> {
    return this.form.controls.PODetails;
  }

  ngOnInit(): void {
    const idFromInput = this.editId || this.poId;
    const readOnlyFromInput = this.isReadOnly || this.viewOnly;

    if (!this.isModal) {
      const info = (window.history.state?.info ?? {}) as { initialValue?: { id?: string }; returnUrl?: string; viewOnly?: boolean };
      this.poId = idFromInput || info.initialValue?.id || null;
      this.returnUrl = info.returnUrl || this.returnUrl;
      this.isReadOnly = readOnlyFromInput || Boolean(info.viewOnly);
    } else {
      this.poId = idFromInput || null;
      this.isReadOnly = readOnlyFromInput;
    }

    this.form.controls.itemGroupId.valueChanges.subscribe(() => this.clearItemGroupDependencies());
    this.detailForm.get('itemSubGroupId')?.valueChanges.subscribe(() => {
      this.detailForm.patchValue({ itemId: null, itemOption: null, itemCode: '', itemName: '', Uom: '', hsnCode: '' }, { emitEvent: false });
    });
    this.detailForm.get('orderedQuantity')?.valueChanges.subscribe(() => this.calculateDetailForm());
    this.detailForm.get('unitRate')?.valueChanges.subscribe(() => this.calculateDetailForm());

    if (this.poId) this.load(this.poId);
    if (this.isReadOnly) this.form.disable({ emitEvent: false });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const idChanged = changes['editId'] || changes['poId'];
    if (idChanged && !idChanged.firstChange) {
      const newId = this.editId || this.poId;
      if (newId && newId !== this.poId) {
        this.poId = newId;
        this.load(newId);
      }
    }
    if (changes['viewOnly'] || changes['isReadOnly']) {
      this.isReadOnly = this.isReadOnly || this.viewOnly;
      if (this.isReadOnly) {
        this.form.disable({ emitEvent: false });
      }
      this.cdr.markForCheck();
    }
  }

  itemSubGroupPayload(): Record<string, unknown> {
    return {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, nameCode: true },
      filters: { itemGroupId: this.form.controls.itemGroupId.value }
    };
  }

  itemPayload(): Record<string, unknown> {
    return {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true,
        itemCode: true,
        itemName: true,
        uom: true,
        hsnSacCode: { select: { hsnSacCode: true, gstRate: true } },
        preferredVendorId: true,
        preferredVendor: { select: { id: true } }
      },
      filters: {
        itemSubGroupId: this.detailForm.get('itemSubGroupId')?.value,
        goodsService: { codeValue: 'Goods' }
      }
    };
  }

  toggleDetailForm(): void {
    if (this.isReadOnly) return;
    if (this.showDetailForm) {
      this.cancelDetailEdit();
      return;
    }
    this.showDetailForm = true;
  }

  onItemSubGroupSelected(itemSubGroup: Option | null): void {
    this.detailForm.patchValue({ itemSubGroupOption: itemSubGroup }, { emitEvent: false });
  }

  onBranchSelected(branch: Option | null): void {
    this.selected.branch = branch;
    this.recalculateTaxes();
  }

  onVendorSelected(vendor: Option | null): void {
    this.selected.vendor = vendor;
    this.form.patchValue({
      vendorCode: vendor?.name ?? vendor?.code ?? '',
      vendoraddress: vendor?.address1 ?? ''
    }, { emitEvent: false });
    this.recalculateTaxes();
  }

  onItemSelected(item: Option | null): void {
    const gstRate = Number(item?.hsnSacCode?.gstRate ?? 0);
    this.detailForm.patchValue({
      itemOption: item,
      itemCode: item?.itemCode ?? '',
      itemName: item?.itemName ?? '',
      Uom: item?.uom ?? '',
      hsnCode: item?.hsnSacCode?.hsnSacCode ?? '',
      taxRate: gstRate
    }, { emitEvent: false });
    this.calculateDetailForm();
  }

  calculateDetailForm(): void {
    const qty = Number(this.detailForm.get('orderedQuantity')?.value ?? 0);
    const rate = Number(this.detailForm.get('unitRate')?.value ?? 0);
    const gstRate = Number(this.detailForm.get('taxRate')?.value ?? 0);
    const amountWithoutTax = qty * rate;

    const taxAmount = (amountWithoutTax * gstRate) / 100;
    const { igst, cgst, sgst } = this.splitTax(taxAmount);
    const totalAmount = amountWithoutTax + taxAmount;

    this.detailForm.patchValue({
      amountWithoutTax,
      igst,
      cgst,
      sgst,
      totalAmount
    }, { emitEvent: false });
  }

  saveDetail(): void {
    if (this.detailForm.invalid) {
      this.detailForm.markAllAsTouched();
      this.utility.showWarn(this.t('errorMessages.formInvalid'));
      return;
    }

    const value = this.detailForm.getRawValue();
    const row = this.createDetailRow({
      id: value.id ?? undefined,
      itemSubGroupId: value.itemSubGroupId,
      itemId: value.itemId,
      itemCode: value.itemCode,
      itemName: value.itemName,
      Uom: value.Uom,
      hsnCode: value.hsnCode,
      orderedQuantity: Number(value.orderedQuantity) || 0,
      make: value.make,
      unitRate: Number(value.unitRate) || 0,
      amountWithoutTax: Number(value.amountWithoutTax) || 0,
      taxRate: Number(value.taxRate) || 0,
      igst: Number(value.igst) || 0,
      cgst: Number(value.cgst) || 0,
      sgst: Number(value.sgst) || 0,
      totalAmount: Number(value.totalAmount) || 0,
      itemSubGroup: value.itemSubGroupOption ?? undefined,
      item: value.itemOption ?? undefined,
      hsnSacCode: { gstRate: Number(value.taxRate) || 0, hsnSacCode: value.hsnCode }
    });

    if (this.editingDetailIndex !== null) {
      this.PODetails.setControl(this.editingDetailIndex, row);
    } else {
      this.PODetails.push(row);
    }

    this.updateSrNumbers();
    this.calculateHeaderAmount();
    this.cancelDetailEdit();
  }

  startDetailEdit(index: number): void {
    const row = this.PODetails.at(index);
    if (!row) return;
    this.editingDetailIndex = index;
    this.showDetailForm = true;

    const value = row.getRawValue();
    this.detailForm.patchValue({
      id: value.id,
      itemSubGroupId: value.itemSubGroupId,
      itemId: value.itemId,
      itemSubGroupOption: value.itemSubGroupOption ?? null,
      itemOption: value.itemOption ?? null,
      itemCode: value.itemCode ?? '',
      itemName: value.itemName ?? '',
      Uom: value.Uom ?? '',
      hsnCode: value.hsnCode ?? '',
      orderedQuantity: value.orderedQuantity,
      make: value.make ?? '',
      unitRate: value.unitRate,
      amountWithoutTax: value.amountWithoutTax ?? 0,
      taxRate: value.taxRate ?? 0,
      igst: value.igst ?? 0,
      cgst: value.cgst ?? 0,
      sgst: value.sgst ?? 0,
      totalAmount: value.totalAmount ?? 0
    }, { emitEvent: false });
  }

  cancelDetailEdit(): void {
    this.editingDetailIndex = null;
    this.showDetailForm = false;
    this.detailForm.reset({
      id: null,
      itemSubGroupId: null,
      itemId: null,
      itemSubGroupOption: null,
      itemOption: null,
      itemCode: '',
      itemName: '',
      Uom: '',
      hsnCode: '',
      orderedQuantity: null,
      make: '',
      unitRate: null,
      amountWithoutTax: 0,
      taxRate: 0,
      igst: 0,
      cgst: 0,
      sgst: 0,
      totalAmount: 0
    }, { emitEvent: false });
  }

  removeDetail(index: number): void {
    if (this.editingDetailIndex === index) {
      this.cancelDetailEdit();
    }
    this.PODetails.removeAt(index);
    this.updateSrNumbers();
    this.calculateHeaderAmount();
  }

  createDetailRow(item?: any): FormGroup {
    const gstRate = Number(item?.taxRate ?? item?.item?.hsnSacCode?.gstRate ?? item?.hsnSacCode?.gstRate ?? 0);
    const row = this.fb.group({
      id: [item?.id ?? null],
      srNumber: [item?.srNumber ?? null],
      itemSubGroupId: [item?.itemSubGroupId ?? null, Validators.required],
      itemId: [item?.itemId ?? null, Validators.required],
      itemSubGroupOption: [{ value: item?.itemSubGroup ?? null, disabled: true }],
      itemOption: [{ value: item?.item ?? null, disabled: true }],
      itemCode: [{ value: item?.itemCode ?? item?.item?.itemCode ?? '', disabled: true }],
      itemName: [{ value: item?.itemName ?? item?.item?.itemName ?? '', disabled: true }],
      Uom: [{ value: item?.Uom ?? item?.item?.uom ?? '', disabled: true }],
      hsnCode: [{ value: item?.hsnCode ?? item?.item?.hsnSacCode?.hsnSacCode ?? '', disabled: true }],
      orderedQuantity: [item?.orderedQuantity ?? null, [Validators.required, Validators.min(1)]],
      make: [item?.make ?? ''],
      unitRate: [item?.unitRate ?? null, [Validators.required, Validators.min(1)]],
      amountWithoutTax: [{ value: item?.amountWithoutTax ?? 0, disabled: true }],
      taxRate: [{ value: gstRate, disabled: true }],
      igst: [{ value: item?.igst ?? 0, disabled: true }],
      cgst: [{ value: item?.cgst ?? 0, disabled: true }],
      sgst: [{ value: item?.sgst ?? 0, disabled: true }],
      totalAmount: [{ value: item?.totalAmount ?? 0, disabled: true }]
    });

    row.get('itemSubGroupId')?.valueChanges.subscribe(() => {
      row.patchValue({ itemId: null, itemOption: null, itemCode: '', itemName: '', Uom: '', hsnCode: '' }, { emitEvent: false });
    });
    row.get('orderedQuantity')?.valueChanges.subscribe(() => this.calculateRow(row));
    row.get('unitRate')?.valueChanges.subscribe(() => this.calculateRow(row));

    const qty = Number(row.get('orderedQuantity')?.value ?? 0);
    const rate = Number(row.get('unitRate')?.value ?? 0);
    row.patchValue({
      amountWithoutTax: qty * rate,
      taxRate: Number(row.get('taxRate')?.value ?? 0),
      igst: 0,
      cgst: 0,
      sgst: 0,
      totalAmount: 0
    }, { emitEvent: false });

    this.calculateRow(row);
    return row;
  }

  calculateRow(row: FormGroup): void {
    const qty = Number(row.get('orderedQuantity')?.value ?? 0);
    const rate = Number(row.get('unitRate')?.value ?? 0);
    const taxRate = Number(row.get('taxRate')?.value ?? 0);
    const amountWithoutTax = qty * rate;
    const taxAmount = (amountWithoutTax * taxRate) / 100;
    const { igst, cgst, sgst } = this.splitTax(taxAmount);
    const totalAmount = amountWithoutTax + taxAmount;

    row.patchValue({ amountWithoutTax, taxRate, igst, cgst, sgst, totalAmount }, { emitEvent: false });
    this.calculateHeaderAmount();
  }

  private splitTax(taxAmount: number): { igst: number; cgst: number; sgst: number } {
    if (this.selected.branch?.stateId && this.selected.branch.stateId === this.selected.vendor?.stateId) {
      return { igst: 0, cgst: taxAmount / 2, sgst: taxAmount / 2 };
    }

    return { igst: taxAmount, cgst: 0, sgst: 0 };
  }

  private recalculateTaxes(): void {
    this.calculateDetailForm();
    this.PODetails.controls.forEach((row) => this.calculateRow(row));
    this.cdr.markForCheck();
  }

  private updateSrNumbers(): void {
    this.PODetails.controls.forEach((row, index) => {
      row.patchValue({ srNumber: index + 1 }, { emitEvent: false });
    });
  }

  calculateHeaderAmount(): void {
    const total = this.PODetails.controls.reduce((sum, row) => {
      return sum + Number(row.get('totalAmount')?.value ?? 0);
    }, 0);

    this.form.patchValue({ poAmount: total }, { emitEvent: false });
  }

  clearItemGroupDependencies(): void {
    this.PODetails.controls.forEach((row) =>
      row.patchValue({ itemSubGroupId: null, itemSubGroupOption: null, itemId: null, itemOption: null, itemCode: '', itemName: '', Uom: '', hsnCode: '' }, { emitEvent: false })
    );
  }

  addDetail(data?: any): void {
    const row = this.createDetailRow(data);
    this.PODetails.push(row);
    if (this.isReadOnly) row.disable({ emitEvent: false });
  }

  resetForm(): void {
    this.cancelDetailEdit();
    if (this.poId) {
      this.load(this.poId);
      return;
    }

    this.form.reset({
      poDate: null,
      branchId: null,
      deliveryStoreId: null,
      vendorId: null,
      vendorCode: '',
      vendoraddress: '',
      itemGroupId: null,
      itemNatureId: null,
      expectedDeliveryDate: null,
      actualDeliveryDate: null,
      paymentTermId: null,
      poAmount: 0,
      paymentModeId: null,
      deliveryModeId: null,
      poPaymentStatusId: null,
      remarks: ''
    }, { emitEvent: false });
    this.PODetails.clear();
    this.selected = {
      branch: null,
      deliveryStore: null,
      vendor: null,
      itemNature: null,
      itemGroup: null,
      paymentTerm: null,
      paymentMode: null,
      deliveryMode: null,
      poPaymentStatus: null
    };
    this.cdr.markForCheck();
  }

  submit(isSubmit = false): void {
    if (this.isReadOnly) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.utility.showWarn(this.t('errorMessages.formInvalid'));
      return;
    }

    if (this.PODetails.length === 0) {
      this.utility.showWarn(this.t('errorMessages.required', 'At least one PO detail is required'));
      return;
    }

    const payload = { ...this.payload(), ...(isSubmit ? { submit: true } : {}) };
    const request = this.poId ? this.service.updatePo(this.poId, payload) : this.service.addPo(payload);

    request.subscribe({
      next: (res: any) => {
        this.utility.showSuccess(res?.message || (isSubmit ? 'Submitted successfully' : 'Saved successfully'));
        if (this.isModal) {
          this.saved.emit();
        } else {
          this.cancel();
        }
      },
      error: (err: any) => this.utility.showError(err?.error?.message || 'An error occurred while saving PO')
    });
  }

  cancel(): void {
    if (this.isModal) {
      this.cancelled.emit();
    } else {
      this.router.navigateByUrl(this.returnUrl);
    }
  }

  private load(id: string): void {
    this.service.detailPo(id, {
      include: {
        branch: { select: { id: true, nameCode: true, branchName: true, branchCode: true, stateId: true } },
        deliveryStore: { select: { id: true, storeName: true } },
        vendor: { select: { id: true, nameCode: true, name: true, address1: true, stateId: true } },
        itemNature: { select: { id: true, codeValue: true } },
        itemGroup: { select: { id: true, nameCode: true } },
        paymentTerm: { select: { id: true, name: true } },
        paymentMode: { select: { id: true, codeValue: true } },
        deliveryMode: { select: { id: true, codeValue: true } },
        poPaymentStatus: { select: { id: true, codeValue: true } },
        PODetails: {
          include: {
            itemSubGroup: { select: { id: true, nameCode: true } },
            item: { select: { id: true, nameCode: true, itemCode: true, itemName: true, uom: true, hsnSacCode: { select: { hsnSacCode: true, gstRate: true } } } }
          }
        }
      }
    }).subscribe({
      next: (response) => {
        this.patch(this.responseData(response));
        if (this.isReadOnly) {
          this.form.disable({ emitEvent: false });
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.utility.showError(this.t('errorMessages.formInvalid'));
        this.cdr.markForCheck();
      }
    });
  }

  private patch(data: any): void {
    if (!data) return;

    this.selected = {
      branch: data.branch ?? null,
      deliveryStore: data.deliveryStore ?? null,
      vendor: data.vendor ?? null,
      itemNature: data.itemNature ?? null,
      itemGroup: data.itemGroup ?? null,
      paymentTerm: data.paymentTerm ?? null,
      paymentMode: data.paymentMode ?? null,
      deliveryMode: data.deliveryMode ?? null,
      poPaymentStatus: data.poPaymentStatus ?? null
    };

    this.form.patchValue({
      poDate: this.date(data.poDate),
      branchId: data.branchId,
      deliveryStoreId: data.deliveryStoreId,
      vendorId: data.vendorId,
      vendorCode: data.vendorCode ?? data.vendor?.name ?? data.vendor?.code ?? '',
      vendoraddress: data.vendoraddress ?? data.vendorAddress ?? data.vendor?.address1 ?? '',
      itemGroupId: data.itemGroupId,
      itemNatureId: data.itemNatureId,
      expectedDeliveryDate: this.date(data.expectedDeliveryDate),
      actualDeliveryDate: this.date(data.actualDeliveryDate),
      paymentTermId: data.paymentTermId,
      poAmount: data.poAmount ?? 0,
      paymentModeId: data.paymentModeId,
      deliveryModeId: data.deliveryModeId,
      poPaymentStatusId: data.poPaymentStatusId,
      remarks: data.remarks ?? ''
    }, { emitEvent: false });

    this.PODetails.clear();
    (data.PODetails ?? []).forEach((row: any) => this.addDetail(row));
    this.updateSrNumbers();
    this.calculateHeaderAmount();
    this.cdr.markForCheck();
  }

  private payload(): any {
    const value = this.form.getRawValue();
    return {
      poDate: value.poDate,
      branchId: value.branchId,
      deliveryStoreId: value.deliveryStoreId,
      vendorId: value.vendorId,
      vendorCode: value.vendorCode,
      vendoraddress: value.vendoraddress,
      itemGroupId: value.itemGroupId,
      itemNatureId: value.itemNatureId,
      expectedDeliveryDate: value.expectedDeliveryDate,
      actualDeliveryDate: value.actualDeliveryDate,
      paymentTermId: value.paymentTermId,
      poAmount: Number(value.poAmount) || 0,
      paymentModeId: value.paymentModeId,
      deliveryModeId: value.deliveryModeId,
      poPaymentStatusId: value.poPaymentStatusId,
      remarks: value.remarks,
      PODetails: value.PODetails.map((row: any) => ({
        id: row.id ?? undefined,
        srNumber: Number(row.srNumber) || 0,
        itemSubGroupId: row.itemSubGroupId,
        itemId: row.itemId,
        itemCode: row.itemCode,
        itemName: row.itemName,
        Uom: row.Uom,
        hsnCode: row.hsnCode,
        orderedQuantity: Number(row.orderedQuantity) || 0,
        make: row.make,
        unitRate: Number(row.unitRate) || 0,
        amountWithoutTax: Number(row.amountWithoutTax) || 0,
        taxRate: Number(row.taxRate) || 0,
        igst: Number(row.igst) || 0,
        cgst: Number(row.cgst) || 0,
        sgst: Number(row.sgst) || 0,
        totalAmount: Number(row.totalAmount) || 0
      }))
    };
  }

  private responseData(response: unknown): any {
    const result = response as { data?: { data?: any } | any };
    const data = result.data;
    return data && typeof data === 'object' && 'data' in data ? data.data : data;
  }

  private date(value: string | Date | null): Date | null {
    return value ? new Date(value) : null;
  }
}

