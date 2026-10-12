import {
  Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule, FormsModule
} from '@angular/forms';
import { Router } from '@angular/router';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { StepperComponent } from '@/shared/components/stepper/stepper.component';
import type { StepChangeEvent, StepItem } from '@/shared/components/stepper/stepper.interfaces';

import { ExternalJobSheetService } from '../external-job-sheet.service';
import { ExtJsStep1BasicInfoComponent } from './steps/step1-basic-info/ext-js-step1-basic-info.component';
import { ExtJsStep3WorkListComponent } from './steps/step3-work-list/ext-js-step3-work-list.component';
import { ExtJsStep4MaterialUsedComponent } from './steps/step4-material-used/ext-js-step4-material-used.component';
import { ExtJsStep5DocumentUploadComponent } from './steps/step5-document-upload/ext-js-step5-document-upload.component';
import { ExtJsStep6ReviewComponent } from './steps/step6-review/ext-js-step6-review.component';

@Component({
  selector: 'app-external-job-sheet-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule, primeNgModules,
    StepperComponent,
    ExtJsStep1BasicInfoComponent,
    ExtJsStep3WorkListComponent,
    ExtJsStep4MaterialUsedComponent,
    ExtJsStep5DocumentUploadComponent,
    ExtJsStep6ReviewComponent,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './external-job-sheet-form.component.html',
  styleUrl: './external-job-sheet-form.component.scss',
})
export class ExternalJobSheetFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private service = inject(ExternalJobSheetService);
  private cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  // ── State ─────────────────────────────────────────────────────────────────
  currentStep = 1;
  readonly totalSteps = 5;
  isReadOnly = false;
  isEditMode = false;
  isSaving = false;
  jobSheetId: string | null = null;
  initialValue: any = null;
  returnUrl = '/fleet-maintenance/external-job-sheet';
  existingFiles: any[] = [];

  /** Pre-selected option objects for lazy dropdowns (vendor, vehicle, service type) */
  selectedVendorOption: any = null;
  selectedVehicleOption: any = null;
  selectedServiceTypeOption: any = null;

  // ── Steps Config ──────────────────────────────────────────────────────────
  readonly steps: StepItem[] = [
    { label: this.t('label.basicInfo', 'Basic Information'),     icon: 'pi pi-truck' },
    { label: this.t('label.workList', 'Work List'),              icon: 'pi pi-shield' },
    { label: this.t('label.materialUsed', 'Material Used'),      icon: 'pi pi-box' },
    { label: this.t('label.documents', 'Documents'),             icon: 'pi pi-file' },
    { label: this.t('label.reviewAndSubmit', 'Review & Submit'), icon: 'pi pi-check-circle' },
  ];

  // ── Main Form ─────────────────────────────────────────────────────────────
  mainForm!: FormGroup;

  get basicInfoGroup(): FormGroup { return this.mainForm.get('basic_info') as FormGroup; }
  get workItems(): FormArray      { return this.mainForm.get('step_work_list.workItems') as FormArray; }
  get materials(): FormArray      { return this.mainForm.get('step_material.materials') as FormArray; }
  get documentGroup(): FormGroup  { return this.mainForm.get('step_document') as FormGroup; }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this._buildForm();

    const navInfo = (this.router as any)?.lastSuccessfulNavigation?.extras?.info
      ?? history.state?.info;

    if (navInfo) {
      this.initialValue = navInfo.initialValue || null;
      this.returnUrl    = navInfo.returnUrl    || this.returnUrl;
      this.isReadOnly   = navInfo.viewOnly     === true;
    }

    if (this.initialValue?.id) {
      this.isEditMode = true;
      this.jobSheetId = this.initialValue.id;
      this._loadDetail(this.initialValue.id);
    } else if (this.initialValue && Object.keys(this.initialValue).length) {
      // PDF prefill or passed-in data (no id yet)
      this._patchForm(this.initialValue);
    }

    this.cdr.markForCheck();
  }

  // ── Form Builder ──────────────────────────────────────────────────────────
  private _buildForm(): void {
    this.mainForm = this.fb.group({
      basic_info: this.fb.group({
        // Vendor / Workshop
        vendorId:              [null, Validators.required],
        vendor_name:           [''],
        vendor_address:        [''],
        vendor_phone:          [''],
        vendor_email:          [''],
        vendor_gstin:          [''],
        vendor_state:          [''],

        // Customer
        customerId:            [null],
        customer_name:         [''],
        customer_address:      [''],
        customer_state:        [''],
        customer_stateCode:    [''],
        customer_gstin:        [''],
        customer_email:        [''],
        customer_mobile:       [''],

        // Vehicle
        vehicleId:               [null, Validators.required],
        vehicle_vin:             [''],
        vehicle_engine_no:       [''],
        vehicle_model:           [''],
        vehicle_make:            [''],
        vehicle_registration_no: [''],
        vehicle_odometer_kms:    [null],
        vehicle_odometer_hours:  [null],
        vehicle_date_of_sale:    [null],
        vehicleInDate:           [null, Validators.required],

        // Invoice
        invoice_no:   [''],
        invoice_date: [null],
        job_card_no:  [''],
        job_card_date:[null],

        // Service
        serviceTypeId: [null],
        serviceType:   [''],

        // Bank Details
        bank_name:                 [''],
        bank_account_no:           [''],
        bank_ifsc_code:            [''],
        bank_account_holders_name: [''],

        // Misc
        remarks: [''],
      }),
      step_work_list: this.fb.group({
        workItems: this.fb.array([]),
      }),
      step_material: this.fb.group({
        materials: this.fb.array([]),
      }),
      step_document: this.fb.group({
        attachments: [[]],
      }),
    });
  }

  // ── Load Detail for Edit/View ─────────────────────────────────────────────
  private _loadDetail(id: string): void {
    this.service.getDetail(id).subscribe({
      next: (res: any) => {
        const data = res?.data || res;
        this._patchForm(data);
        this.cdr.markForCheck();
      },
      error: () => this.utilityService.showError(this.t('errorMessages.loadFailed', 'Failed to load details.'))
    });
  }

  private _patchForm(data: any): void {
    const toDate = (val: any): Date | null => {
      if (!val) return null;
      const d = val instanceof Date ? val : new Date(val);
      return isNaN(d.getTime()) ? null : d;
    };

    // Vendor values with support for both vendor_* and vandor_* spelling
    const vendorName    = data.vendor_name || data.vandor_name || '';
    const vendorAddress = data.vendor_address || data.vandor_address || '';
    const vendorPhone   = data.vendor_phone || data.vandor_phone || '';
    const vendorEmail   = data.vendor_email || data.vandor_email || '';
    const vendorGstin   = data.vendor_gstin || data.vandor_gstin || '';
    const vendorState   = data.vendor_state || data.vandor_state || '';
    const vendorId      = data.vendorId || null;

    this.basicInfoGroup.patchValue({
      // Vendor
      vendorId:           vendorId,
      vendor_name:        vendorName,
      vendor_address:     vendorAddress,
      vendor_phone:       vendorPhone,
      vendor_email:       vendorEmail,
      vendor_gstin:       vendorGstin,
      vendor_state:       vendorState,

      // Customer
      customerId:         data.customerId         ?? null,
      customer_name:      data.customer_name      ?? '',
      customer_address:   data.customer_address   ?? '',
      customer_state:     data.customer_state     ?? '',
      customer_stateCode: data.customer_stateCode ?? '',
      customer_gstin:     data.customer_gstin     ?? '',
      customer_email:     data.customer_email     ?? '',
      customer_mobile:    data.customer_mobile    ?? '',

      // Vehicle
      vehicleId:               data.vehicleId               ?? null,
      vehicle_vin:             data.vehicle_vin             ?? '',
      vehicle_engine_no:       data.vehicle_engine_no       ?? data.vehicle_eingne_no ?? '',
      vehicle_model:           data.vehicle_model           ?? '',
      vehicle_make:            data.vehicle_make            ?? '',
      vehicle_registration_no: data.vehicle_registration_no ?? '',
      vehicle_odometer_kms:    data.vehicle_odometer_kms    ?? null,
      vehicle_odometer_hours:  data.vehicle_odometer_hours  ?? null,
      vehicle_date_of_sale:    toDate(data.vehicle_date_of_sale),
      vehicleInDate:           toDate(data.vehicleInDate ?? data.vehicle_date_of_sale),

      // Invoice
      invoice_no:   data.invoice_no  ?? '',
      invoice_date: toDate(data.invoice_date),
      job_card_no:  data.job_card_no ?? '',
      job_card_date:toDate(data.job_card_date),

      // Service
      serviceTypeId: data.serviceTypeId ?? null,
      serviceType:   data.serviceType   ?? '',

      // Bank Details
      bank_name:                 data.bank_name ?? '',
      bank_account_no:           data.bank_account_no ?? '',
      bank_ifsc_code:            data.bank_ifsc_code ?? '',
      bank_account_holders_name: data.bank_account_holders_name ?? '',

      // Misc
      remarks: data.remarks ?? '',
    }, { emitEvent: false });

    // ── Pre-selected dropdown options ────────────────────────────────────
    if (vendorId || vendorName) {
      this.selectedVendorOption = {
        value: vendorId,
        label: vendorName || vendorId || ''
      };
    }
    if (data.vehicleId || data.vehicle_registration_no) {
      this.selectedVehicleOption = {
        value: data.vehicleId,
        label: data.vehicle_registration_no || data.vehicleId || ''
      };
    }
    if (data.serviceTypeId || data.serviceType) {
      this.selectedServiceTypeOption = {
        value: data.serviceTypeId,
        label: data.serviceType || data.serviceTypeId || ''
      };
    }

    // ── Work Labour Items (job_work_labour_work) ─────────────────────────
    const workItemsArr = this.workItems;
    while (workItemsArr.length) workItemsArr.removeAt(0);
    const labourList = data.job_work_labour_work || data.workItems || [];
    labourList.forEach((w: any, index: number) => {
      const sNo = w['s.No'] ?? w.sNo ?? w.lineNo ?? (index + 1);
      const discount = w['discount/Rebate'] ?? w.discount_rebate ?? 0;
      const wSubGroup = w.workSubGroupId ?? w.itemSupGroupId ?? null;
      const itemName = w.item_name ?? w.workItemName ?? '';

      workItemsArr.push(this.fb.group({
        's.No':             [String(sNo)],
        lineNo:             [typeof sNo === 'number' ? sNo : parseInt(sNo, 10) || (index + 1)],
        billTo:             [w.billTo ?? 'PAID'],
        laborCode:          [w.laborCode ?? ''],
        workSubGroupId:     [wSubGroup],
        itemSupGroupId:     [wSubGroup],
        itemSupGroupName:   [w.itemSupGroupName ?? ''],
        itemId:             [w.itemId ?? null],
        item_name:          [itemName, Validators.required],
        workItemName:       [itemName],
        hsn_sac:            [w.hsn_sac ?? ''],
        quantity:           [w.quantity != null ? parseFloat(w.quantity) : 1],
        UOM_unit:           [w.UOM_unit ?? 'Hours'],
        price_per_unit:     [w.price_per_unit != null ? parseFloat(w.price_per_unit) : 0],
        'discount/Rebate':  [discount != null ? parseFloat(discount) : 0],
        discount_rebate:    [discount != null ? parseFloat(discount) : 0],
        taxableValue:       [w.taxableValue != null ? parseFloat(w.taxableValue) : 0],
        cgstRate:           [w.cgstRate != null ? parseFloat(w.cgstRate) : 0],
        cgstAmount:         [w.cgstAmount != null ? parseFloat(w.cgstAmount) : 0],
        sgstUtgstRate:      [w.sgstUtgstRate != null ? parseFloat(w.sgstUtgstRate) : 0],
        sgstUtgstAmount:    [w.sgstUtgstAmount != null ? parseFloat(w.sgstUtgstAmount) : 0],
        igstRate:           [w.igstRate != null ? parseFloat(w.igstRate) : 0],
        igstAmount:         [w.igstAmount != null ? parseFloat(w.igstAmount) : 0],
        totalLaborAmount:   [w.totalLaborAmount != null ? parseFloat(w.totalLaborAmount) : 0],
        remarks:            [w.remarks ?? ''],
      }));
    });

    // ── Parts / Materials ─────────────────────────────────────────────────
    const materialsArr = this.materials;
    while (materialsArr.length) materialsArr.removeAt(0);
    const partsList = data['item-parts'] || data.materialUsed || [];
    partsList.forEach((m: any, index: number) => {
      const sNo = m['s.No'] ?? m.sNo ?? String(index + 1);
      const discount = m['discount/Rebate'] ?? m.discount_rebate ?? 0;
      const price = m.price_per_unit ?? m.unitRetailPrice ?? 0;
      const totalAmt = m.totalPartsAmount ?? m.amount ?? 0;
      const qty = m.quantity != null ? parseFloat(m.quantity) : (m.usedQty != null ? parseFloat(m.usedQty) : 1);
      const itemName = m.item_name ?? m.itemName ?? '';

      materialsArr.push(this.fb.group({
        's.No':             [sNo],
        lineNo:             [m.lineNo ?? index + 1],
        billTo:             [m.billTo ?? 'PAID'],
        partNo:             [m.partNo ?? ''],
        itemId:             [m.itemId || null],
        item_name:          [itemName],
        itemName:           [itemName],
        hsn_sac:            [m.hsn_sac ?? ''],
        quantity:           [qty],
        usedQty:            [qty],
        UOM_unit:           [m.UOM_unit ?? m.uom ?? 'Piece'],
        uom:                [m.UOM_unit ?? m.uom ?? 'Piece'],
        price_per_unit:     [price != null ? parseFloat(price) : 0],
        unitRetailPrice:    [m.unitRetailPrice != null ? parseFloat(m.unitRetailPrice) : (price != null ? parseFloat(price) : 0)],
        'discount/Rebate':  [discount != null ? parseFloat(discount) : 0],
        discount_rebate:    [discount != null ? parseFloat(discount) : 0],
        taxableValue:       [m.taxableValue != null ? parseFloat(m.taxableValue) : 0],
        cgstRate:           [m.cgstRate != null ? parseFloat(m.cgstRate) : 0],
        cgstAmount:         [m.cgstAmount != null ? parseFloat(m.cgstAmount) : 0],
        sgstUtgstRate:      [m.sgstUtgstRate != null ? parseFloat(m.sgstUtgstRate) : 0],
        sgst_UtgstAmount:   [m.sgst_UtgstAmount != null ? parseFloat(m.sgst_UtgstAmount) : (m.sgstUtgstAmount != null ? parseFloat(m.sgstUtgstAmount) : 0)],
        igstRate:           [m.igstRate != null ? parseFloat(m.igstRate) : 0],
        igstAmount:         [m.igstAmount != null ? parseFloat(m.igstAmount) : 0],
        gst_amount:         [m.gst_amount != null ? parseFloat(m.gst_amount) : 0],
        gst_tax_percent:    [m.gst_tax_percent != null ? parseFloat(m.gst_tax_percent) : 0],
        totalPartsAmount:   [totalAmt != null ? parseFloat(totalAmt) : 0],
        amount:             [totalAmt != null ? parseFloat(totalAmt) : 0],
        remarks:            [m.remarks ?? ''],
      }));
    });

    this.existingFiles = data.attachments || [];
  }

  // ── Dropdown Handlers (wired from step1 outputs) ─────────────────────────
  onVendorSelect(option: any): void {
    const vendor = option?.fullData || option;
    this.selectedVendorOption = { value: option?.value, label: option?.label };
    this.basicInfoGroup.patchValue({
      vendor_name:    vendor?.nameCode    || vendor?.name    || '',
      vendor_address: vendor?.address    || '',
      vendor_phone:   vendor?.phone      || '',
      vendor_email:   vendor?.email      || '',
      vendor_gstin:   vendor?.gstin      || '',
      vendor_state:   vendor?.state      || '',
    }, { emitEvent: false });
    this.cdr.markForCheck();
  }

  onVehicleSelect(option: any): void {
    const vehicle = option?.fullData || option;
    this.selectedVehicleOption = { value: option?.value, label: option?.label };
    this.basicInfoGroup.patchValue({
      vehicle_registration_no: vehicle?.vehicleNumber       || '',
      vehicle_make:            vehicle?.make?.nameCode      || '',
      vehicle_model:           vehicle?.model?.modelName    || '',
    }, { emitEvent: false });
    this.cdr.markForCheck();
  }

  onServiceTypeSelect(option: any): void {
    this.selectedServiceTypeOption = { value: option?.value, label: option?.label };
    this.basicInfoGroup.patchValue({
      serviceType: option?.label || '',
    }, { emitEvent: false });
    this.cdr.markForCheck();
  }

  // ── Step Navigation ───────────────────────────────────────────────────────
  onStepChange(event: StepChangeEvent): void {
    if (event.to < event.from) {
      event.proceed(true);
      this.currentStep = event.to;
      this.cdr.markForCheck();
      return;
    }
    if (this._validateCurrentStep()) {
      event.proceed(true);
      this.currentStep = event.to;
    } else {
      event.proceed(false);
    }
    this.cdr.markForCheck();
  }

  private _validateCurrentStep(): boolean {
    switch (this.currentStep) {
      case 1:
        this.basicInfoGroup.markAllAsTouched();
        return this.basicInfoGroup.valid;
      default:
        return true;
    }
  }

  onBack(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.cdr.markForCheck();
    } else {
      this.router.navigateByUrl(this.returnUrl);
    }
  }

  onNext(): void {
    if (this.currentStep < this.totalSteps) {
      if (this._validateCurrentStep()) {
        this.currentStep++;
        this.cdr.markForCheck();
      }
    }
  }

  // ── Submit ────────────────────────────────────────────────────────────────
  onSubmit(): void {
    this.mainForm.markAllAsTouched();
    this.basicInfoGroup.markAllAsTouched();
    if (this.basicInfoGroup.invalid) {
      this.utilityService.showWarn(
        this.t('errorMessages.pleaseFillRequiredFields', 'Please fill all required fields in Step 1.')
      );
      this.currentStep = 1;
      this.cdr.markForCheck();
      return;
    }

    this.isSaving = true;
    this.cdr.markForCheck();

    const payload  = this._buildPayload();
    const request$ = this.isEditMode && this.jobSheetId
      ? this.service.update(this.jobSheetId, payload)
      : this.service.add(payload);

    request$.subscribe({
      next: () => {
        this.utilityService.showSuccess(
          this.isEditMode
            ? this.t('successMessages.recordUpdated', 'External Job Sheet updated successfully.')
            : this.t('successMessages.recordCreated', 'External Job Sheet created successfully.')
        );
        this.router.navigateByUrl(this.returnUrl);
      },
      error: () => {
        this.utilityService.showError(this.t('errorMessages.saveFailed', 'Failed to save. Please try again.'));
        this.isSaving = false;
        this.cdr.markForCheck();
      }
    });
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  private _buildPayload(): any {
    const bi = this.basicInfoGroup.getRawValue();

    const fmt = (d: any): string | null => {
      if (!d) return null;
      return d instanceof Date ? d.toISOString() : d;
    };

    return {
      // Vendor
      vendorId:       bi.vendorId       || null,
      vendor_name:    bi.vendor_name    || null,
      vandor_name:    bi.vendor_name    || null,
      vendor_address: bi.vendor_address || null,
      vandor_address: bi.vendor_address || null,
      vendor_phone:   bi.vendor_phone   || null,
      vandor_phone:   bi.vendor_phone   || null,
      vendor_email:   bi.vendor_email   || null,
      vandor_email:   bi.vendor_email   || null,
      vendor_gstin:   bi.vendor_gstin   || null,
      vandor_gstin:   bi.vendor_gstin   || null,
      vendor_state:   bi.vendor_state   || null,
      vandor_state:   bi.vendor_state   || null,

      // Customer
      customerId:         bi.customerId         || null,
      customer_name:      bi.customer_name      || null,
      customer_address:   bi.customer_address   || null,
      customer_state:     bi.customer_state     || null,
      customer_stateCode: bi.customer_stateCode || null,
      customer_gstin:     bi.customer_gstin     || null,
      customer_email:     bi.customer_email     || null,
      customer_mobile:    bi.customer_mobile    || null,

      // Vehicle
      vehicleId:               bi.vehicleId               || null,
      vehicle_vin:             bi.vehicle_vin             || null,
      vehicle_engine_no:       bi.vehicle_engine_no       || null,
      vehicle_model:           bi.vehicle_model           || null,
      vehicle_make:            bi.vehicle_make            || null,
      vehicle_registration_no: bi.vehicle_registration_no || null,
      vehicle_odometer_kms:    bi.vehicle_odometer_kms    ?? null,
      vehicle_odometer_hours:  bi.vehicle_odometer_hours  ?? null,
      vehicle_date_of_sale:    fmt(bi.vehicle_date_of_sale),
      vehicleInDate:           fmt(bi.vehicleInDate),

      // Invoice
      invoice_no:   bi.invoice_no   || null,
      invoice_date: fmt(bi.invoice_date),
      job_card_no:  bi.job_card_no  || null,
      job_card_date:fmt(bi.job_card_date),

      // Service
      serviceTypeId: bi.serviceTypeId || null,
      serviceType:   bi.serviceType   || null,

      // Bank Details
      bank_name:                 bi.bank_name || null,
      bank_account_no:           bi.bank_account_no || null,
      bank_ifsc_code:            bi.bank_ifsc_code || null,
      bank_account_holders_name: bi.bank_account_holders_name || null,

      // Misc
      remarks: bi.remarks || null,

      // Work Labour (job_work_labour_work)
      job_work_labour_work: this.workItems.getRawValue().map((w: any, i: number) => ({
        's.No':             String(w['s.No'] || (i + 1)),
        billTo:             w.billTo          || 'PAID',
        laborCode:          w.laborCode       || '',
        workSubGroupId:     w.workSubGroupId  || w.itemSupGroupId || '',
        itemId:             w.itemId          || '',
        item_name:          w.item_name       || w.workItemName || '',
        hsn_sac:            w.hsn_sac         || '',
        quantity:           String(w.quantity ?? 1),
        UOM_unit:           w.UOM_unit        || 'Hours',
        price_per_unit:     String(w.price_per_unit ?? 0),
        'discount/Rebate':  String(w['discount/Rebate'] ?? w.discount_rebate ?? 0),
        taxableValue:       String(w.taxableValue ?? 0),
        cgstRate:           String(w.cgstRate ?? 0),
        cgstAmount:         String(w.cgstAmount ?? 0),
        sgstUtgstRate:      String(w.sgstUtgstRate ?? 0),
        sgstUtgstAmount:    String(w.sgstUtgstAmount ?? 0),
        igstRate:           String(w.igstRate ?? 0),
        igstAmount:         String(w.igstAmount ?? 0),
        totalLaborAmount:   String(w.totalLaborAmount ?? 0),
        remarks:            w.remarks         || '',
      })),

      // Parts
      'item-parts': this.materials.getRawValue().map((m: any, i: number) => ({
        's.No':             String(m['s.No'] ?? m.lineNo ?? (i + 1)),
        lineNo:             i + 1,
        billTo:             m.billTo           || 'PAID',
        partNo:             m.partNo           || null,
        itemId:             m.itemId           || null,
        item_name:          m.item_name        || m.itemName || null,
        hsn_sac:            m.hsn_sac          || null,
        quantity:           m.quantity != null ? String(m.quantity) : null,
        UOM_unit:           m.UOM_unit         || m.uom || null,
        price_per_unit:     m.price_per_unit != null ? String(m.price_per_unit) : null,
        unitRetailPrice:    m.unitRetailPrice != null ? String(m.unitRetailPrice) : (m.price_per_unit != null ? String(m.price_per_unit) : null),
        'discount/Rebate':  String(m['discount/Rebate'] ?? m.discount_rebate ?? 0),
        discount_rebate:    String(m.discount_rebate ?? m['discount/Rebate'] ?? 0),
        taxableValue:       m.taxableValue != null ? String(m.taxableValue) : null,
        cgstAmount:         m.cgstAmount != null ? String(m.cgstAmount) : '0',
        sgst_UtgstAmount:   m.sgst_UtgstAmount != null ? String(m.sgst_UtgstAmount) : '0',
        igstAmount:         m.igstAmount != null ? String(m.igstAmount) : '0',
        gst_amount:         m.gst_amount != null ? String(m.gst_amount) : null,
        gst_tax_percent:    m.gst_tax_percent != null ? String(m.gst_tax_percent) : null,
        totalPartsAmount:   m.totalPartsAmount != null ? String(m.totalPartsAmount) : (m.amount != null ? String(m.amount) : null),
        amount:             m.amount != null ? String(m.amount) : (m.totalPartsAmount != null ? String(m.totalPartsAmount) : null),
        remarks:            m.remarks          || '',
      })),

      attachments: this.documentGroup.get('attachments')?.value || [],
    };
  }
}
