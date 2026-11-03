import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  ViewEncapsulation,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  AbstractControl,
} from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CalendarModule } from 'primeng/calendar';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';

import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { ConfigService } from '../../config.service';

@Component({
  selector: 'app-stationary-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    InputNumberModule,
    CalendarModule,
    ButtonModule,
    DividerModule,
    LazyDropdownComponent,
  ],
  templateUrl: './stationary-form.component.html',
})
export class StationaryFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly configService = inject(ConfigService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  private readonly apiClient = inject(ApiClientService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();

  form!: FormGroup;
  isReadOnly = false;
  isSubmitting = false;
  addEditType: 'Save' | 'Update' = 'Save';

  private initialValue: any = {};
  returnUrl = '/master/config/stationary';

  /** Current Issue To label: 'Vendor' | 'Customer' | 'Party' | '' */
  currentBookForLabel = '';
  private readonly bookForLabelMap = new Map<string, string>();

  // Selected option data for lazy-dropdown pre-population on edit/view
  selectedBookType: any = null;
  selectedBookFor: any = null;
  selectedVendor: any = null;
  selectedCustomer: any = null;
  selectedParty: any = null;
  selectedBranch: any = null;
  selectedNature: any = null;
  selectedStatus: any = null;

  // ── Payloads ──────────────────────────────────────────────────────────────
  readonly bookTypePayload = {
    filters: { codeType: 'DocumentType' },
    sortBy: 'codeValue',
    sortOrder: 'asc',
  };

  readonly bookForPayload = {
    filters: { codeType: 'BookIssueTo' },
    sortBy: 'codeValue',
    sortOrder: 'asc',
  };

  readonly vendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    include: { status: { select: { codeValue: true } } },
    filters: { status: { codeValue: 'Approved' } },
  };

  readonly customerPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
  };

  readonly partyPayload = {
    sortBy: 'name',
    sortOrder: 'asc',
  };

  readonly branchPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
  };

  readonly naturePayload = {
    filters: { codeType: 'BookNature' },
    sortBy: 'codeValue',
    sortOrder: 'asc',
  };

  readonly statusPayload = {
    filters: { codeType: 'BookStatus' },
    sortBy: 'codeValue',
    sortOrder: 'asc',
  };

  // ─────────────────────────────────────────────────────────────────────────

  constructor() {
    const navigation = this.router.getCurrentNavigation();
    const info = navigation?.extras?.info ?? (history.state as any)?.info;
    if (info) {
      this.initialValue = info.initialValue ?? {};
      this.returnUrl = info.returnUrl ?? this.returnUrl;
      this.isReadOnly = !!info.viewOnly;
    }
  }

  ngOnInit(): void {
    this.buildForm();
    this.loadBookForGeneralCodes();

    if (this.initialValue?.id) {
      this.addEditType = 'Update';
      this.populateForm(this.initialValue);
      this.loadDetail(this.initialValue.id);
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }

    // Number range validation
    this.form.get('startNumber')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.validateNumberRange());

    this.form.get('endNumber')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.validateNumberRange());

    // Date range validation
    this.form.get('startDate')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.validateDateRange());

    this.form.get('endDate')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.validateDateRange());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Form ─────────────────────────────────────────────────────────────────

  private buildForm(): void {
    this.form = this.fb.group({
      // Basic Information
      bookName: [null, Validators.required],
      bookTypeId: [null, Validators.required],
      bookForId: [null, Validators.required],
      vendorId: [null],
      customerId: [null],
      partyId: [null],
      branchId: [null, Validators.required],
      natureId: [null, Validators.required],
      statusId: [null, Validators.required],

      // Numbering Details
      prefix: [null, Validators.required],
      suffix: [null],
      startNumber: [null, [Validators.required, Validators.min(0)]],
      endNumber: [null, [Validators.required, Validators.min(0)]],
      padding: [null, [Validators.min(0)]],

      // Validity Period
      startDate: [null, Validators.required],
      endDate: [null, Validators.required],
    });
  }

  ctrl(name: string): AbstractControl {
    return this.form.get(name)!;
  }

  isInvalid(name: string): boolean {
    const c = this.ctrl(name);
    return !!(c && c.invalid && c.touched);
  }

  // ── Book For Handling ─────────────────────────────────────────────────────

  private loadBookForGeneralCodes(): void {
    this.apiClient
      .post<any>('quick/search-generalCode', this.bookForPayload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          const items = res?.data?.data || res?.data || [];
          if (Array.isArray(items)) {
            items.forEach((item: any) => {
              if (item?.id && item?.codeValue) {
                this.bookForLabelMap.set(item.id, item.codeValue);
              }
            });

            const currentBookForId = this.form.get('bookForId')?.value;
            if (currentBookForId && !this.currentBookForLabel) {
              const matched = this.bookForLabelMap.get(currentBookForId);
              if (matched) {
                this.currentBookForLabel = matched;
                this.updateConditionalValidators(matched);
                this.cdr.markForCheck();
              }
            }
          }
        },
        error: () => {
          // Gracefully continue; user can still select from dropdown
        },
      });
  }

  onBookForOptionSelect(option: any): void {
    if (option?.codeValue) {
      this.selectedBookFor = option;
      this.setBookForType(option.codeValue);
    } else {
      this.selectedBookFor = null;
      this.setBookForType(null);
    }
  }

  onBookForValueChange(value: any): void {
    this.ctrl('bookForId').setValue(value);
    if (!value) {
      this.setBookForType(null);
    } else if (!this.currentBookForLabel) {
      const label = this.bookForLabelMap.get(value);
      if (label) {
        this.setBookForType(label);
      }
    }
  }

  private setBookForType(label: string | null): void {
    this.currentBookForLabel = label ?? '';
    const vendorCtrl = this.form.get('vendorId');
    const customerCtrl = this.form.get('customerId');
    const partyCtrl = this.form.get('partyId');

    if (this.currentBookForLabel === 'Vendor') {
      vendorCtrl?.setValidators([Validators.required]);
      customerCtrl?.clearValidators();
      customerCtrl?.setValue(null);
      partyCtrl?.clearValidators();
      partyCtrl?.setValue(null);
      this.selectedCustomer = null;
      this.selectedParty = null;
    } else if (this.currentBookForLabel === 'Customer') {
      customerCtrl?.setValidators([Validators.required]);
      vendorCtrl?.clearValidators();
      vendorCtrl?.setValue(null);
      partyCtrl?.clearValidators();
      partyCtrl?.setValue(null);
      this.selectedVendor = null;
      this.selectedParty = null;
    } else if (this.currentBookForLabel === 'Party') {
      partyCtrl?.setValidators([Validators.required]);
      vendorCtrl?.clearValidators();
      vendorCtrl?.setValue(null);
      customerCtrl?.clearValidators();
      customerCtrl?.setValue(null);
      this.selectedVendor = null;
      this.selectedCustomer = null;
    } else {
      vendorCtrl?.clearValidators();
      vendorCtrl?.setValue(null);
      customerCtrl?.clearValidators();
      customerCtrl?.setValue(null);
      partyCtrl?.clearValidators();
      partyCtrl?.setValue(null);
      this.selectedVendor = null;
      this.selectedCustomer = null;
      this.selectedParty = null;
    }

    vendorCtrl?.updateValueAndValidity();
    customerCtrl?.updateValueAndValidity();
    partyCtrl?.updateValueAndValidity();
    this.cdr.markForCheck();
  }

  private updateConditionalValidators(label: string | null): void {
    const vendorCtrl = this.form.get('vendorId');
    const customerCtrl = this.form.get('customerId');
    const partyCtrl = this.form.get('partyId');

    if (label === 'Vendor') {
      vendorCtrl?.setValidators([Validators.required]);
      customerCtrl?.clearValidators();
      partyCtrl?.clearValidators();
    } else if (label === 'Customer') {
      customerCtrl?.setValidators([Validators.required]);
      vendorCtrl?.clearValidators();
      partyCtrl?.clearValidators();
    } else if (label === 'Party') {
      partyCtrl?.setValidators([Validators.required]);
      vendorCtrl?.clearValidators();
      customerCtrl?.clearValidators();
    } else {
      vendorCtrl?.clearValidators();
      customerCtrl?.clearValidators();
      partyCtrl?.clearValidators();
    }

    vendorCtrl?.updateValueAndValidity({ emitEvent: false });
    customerCtrl?.updateValueAndValidity({ emitEvent: false });
    partyCtrl?.updateValueAndValidity({ emitEvent: false });
  }

  // ── Uppercase Inputs ──────────────────────────────────────────────────────

  onPrefixInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const upper = (input.value || '').toUpperCase();
    input.value = upper;
    this.form.get('prefix')?.setValue(upper, { emitEvent: false });
  }

  onSuffixInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const upper = (input.value || '').toUpperCase();
    input.value = upper;
    this.form.get('suffix')?.setValue(upper, { emitEvent: false });
  }

  // ── Range Validations ─────────────────────────────────────────────────────

  private validateNumberRange(): void {
    const start = this.form.get('startNumber')?.value;
    const end = this.form.get('endNumber')?.value;
    const endCtrl = this.form.get('endNumber');

    if (start != null && end != null && Number(end) < Number(start)) {
      endCtrl?.setErrors({ ...endCtrl?.errors, minEndNumber: true });
    } else if (endCtrl?.hasError('minEndNumber')) {
      const errors = { ...endCtrl?.errors };
      delete errors['minEndNumber'];
      endCtrl?.setErrors(Object.keys(errors).length ? errors : null);
    }
    this.cdr.markForCheck();
  }

  private validateDateRange(): void {
    const start: Date | null = this.ctrl('startDate').value;
    const end: Date | null = this.ctrl('endDate').value;
    const endCtrl = this.form.get('endDate');

    if (start instanceof Date && end instanceof Date && end < start) {
      endCtrl?.setErrors({ ...endCtrl?.errors, invalidEndDate: true });
    } else if (endCtrl?.hasError('invalidEndDate')) {
      const errors = { ...endCtrl?.errors };
      delete errors['invalidEndDate'];
      endCtrl?.setErrors(Object.keys(errors).length ? errors : null);
    }
    this.cdr.markForCheck();
  }

  // ── Detail Load ───────────────────────────────────────────────────────────

  private loadDetail(id: string): void {
    const payload = {
      include: {
        bookType: { select: { codeValue: true } },
        bookFor: { select: { codeValue: true } },
        nature: { select: { codeValue: true } },
        status: { select: { codeValue: true } },
        party: { select: { name: true, id: true } },
        vendor: { select: { nameCode: true, id: true } },
        customer: { select: { nameCode: true, id: true } },
        branch: { select: { nameCode: true, id: true } },
      },
    };

    this.configService
      .getStationaryDetail(id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const rawData = res?.data;
          const row = Array.isArray(rawData)
            ? rawData[0]
            : (rawData?.data ?? rawData ?? res);
          if (row) {
            this.populateForm(row);
          }
          this.cdr.markForCheck();
        },
        error: (err: any) =>
          this.utilityService.showError(
            err?.error?.message ??
            this.t('errorMessages.failedToLoadDetail', 'Failed to load record.')
          ),
      });
  }

  private populateForm(row: any): void {
    if (!row) return;

    // Resolve bookFor label
    const bfCode = typeof row.bookFor === 'object'
      ? row.bookFor?.codeValue
      : (row.bookFor || row.bookForCode);
    const bookForLabel = bfCode || (row.bookForId ? this.bookForLabelMap.get(row.bookForId) : null)
      || (row.vendorId ? 'Vendor' : row.customerId ? 'Customer' : row.partyId ? 'Party' : null);

    this.currentBookForLabel = bookForLabel || '';

    // Book Type
    const btCode = typeof row.bookType === 'object' ? row.bookType?.codeValue : row.bookType;
    if (row.bookTypeId || btCode) {
      this.selectedBookType = {
        id: row.bookTypeId,
        codeValue: btCode ?? row.bookTypeId,
      };
    }

    // Book For
    if (row.bookForId || bfCode) {
      this.selectedBookFor = {
        id: row.bookForId,
        codeValue: bfCode ?? row.bookForId,
      };
    }

    // Vendor
    const vName = typeof row.vendor === 'object' ? (row.vendor?.nameCode || row.vendor?.name) : row.vendor;
    if (row.vendorId || vName) {
      this.selectedVendor = {
        id: row.vendorId,
        nameCode: vName ?? row.vendorId,
      };
    }

    // Customer
    const cName = typeof row.customer === 'object' ? (row.customer?.nameCode || row.customer?.name) : row.customer;
    if (row.customerId || cName) {
      this.selectedCustomer = {
        id: row.customerId,
        nameCode: cName ?? row.customerId,
      };
    }

    // Party
    const pName = typeof row.party === 'object' ? (row.party?.name || row.party?.nameCode) : row.party;
    if (row.partyId || pName) {
      this.selectedParty = {
        id: row.partyId,
        name: pName ?? row.partyId,
      };
    }

    // Branch
    const brName = typeof row.branch === 'object'
      ? (row.branch?.nameCode || row.branch?.name)
      : (row.branch || row.location?.nameCode);
    if (row.branchId || brName) {
      this.selectedBranch = {
        id: row.branchId,
        nameCode: brName ?? row.branchId,
      };
    }

    // Nature
    const natCode = typeof row.nature === 'object' ? row.nature?.codeValue : row.nature;
    if (row.natureId || natCode) {
      this.selectedNature = {
        id: row.natureId,
        codeValue: natCode ?? row.natureId,
      };
    }

    // Status
    const stCode = typeof row.status === 'object' ? row.status?.codeValue : row.status;
    if (row.statusId || stCode) {
      this.selectedStatus = {
        id: row.statusId,
        codeValue: stCode ?? row.statusId,
      };
    }

    const startDate = row.startDate ? new Date(row.startDate) : null;
    const endDate = row.endDate ? new Date(row.endDate) : null;

    this.form.patchValue({
      bookName: row.bookName ?? null,
      bookTypeId: row.bookTypeId ?? null,
      bookForId: row.bookForId ?? null,
      vendorId: row.vendorId ?? null,
      customerId: row.customerId ?? null,
      partyId: row.partyId ?? null,
      branchId: row.branchId ?? null,
      natureId: row.natureId ?? null,
      statusId: row.statusId ?? null,
      prefix: row.prefix ?? null,
      suffix: row.suffix ?? null,
      startNumber: row.startNumber != null ? Number(row.startNumber) : null,
      endNumber: row.endNumber != null ? Number(row.endNumber) : null,
      padding: row.padding != null ? Number(row.padding) : null,
      startDate: startDate,
      endDate: endDate,
    });

    this.updateConditionalValidators(this.currentBookForLabel);

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  getFormTitle(): string {
    if (this.isReadOnly) return this.t('label.viewStationary', 'View Stationary');
    return this.addEditType === 'Save'
      ? this.t('label.addStationary', 'Add Stationary')
      : this.t('label.editStationary', 'Edit Stationary');
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  resetForm(): void {
    this.form.reset();
    this.currentBookForLabel = '';
    this.selectedBookType = null;
    this.selectedBookFor = null;
    this.selectedVendor = null;
    this.selectedCustomer = null;
    this.selectedParty = null;
    this.selectedBranch = null;
    this.selectedNature = null;
    this.selectedStatus = null;
    this.updateConditionalValidators(null);
    if (this.initialValue?.id) {
      this.loadDetail(this.initialValue.id);
    }
  }

  onSubmit(): void {
    this.validateNumberRange();
    this.validateDateRange();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload: any = {
      bookName: raw.bookName?.trim(),
      bookTypeId: raw.bookTypeId,
      bookForId: raw.bookForId,
      branchId: raw.branchId,
      natureId: raw.natureId,
      statusId: raw.statusId,
      prefix: raw.prefix ? raw.prefix.trim().toUpperCase() : null,
      suffix: raw.suffix ? raw.suffix.trim().toUpperCase() : null,
      startNumber: raw.startNumber != null ? Number(raw.startNumber) : null,
      endNumber: raw.endNumber != null ? Number(raw.endNumber) : null,
      padding: raw.padding != null ? Number(raw.padding) : null,
      startDate: raw.startDate instanceof Date ? raw.startDate.toISOString() : raw.startDate,
      endDate: raw.endDate instanceof Date ? raw.endDate.toISOString() : raw.endDate,
    };

    if (this.currentBookForLabel === 'Vendor') {
      payload.vendorId = raw.vendorId;
      if (this.addEditType === 'Update') {
        payload.customerId = null;
        payload.partyId = null;
      }
    } else if (this.currentBookForLabel === 'Customer') {
      payload.customerId = raw.customerId;
      if (this.addEditType === 'Update') {
        payload.vendorId = null;
        payload.partyId = null;
      }
    } else if (this.currentBookForLabel === 'Party') {
      payload.partyId = raw.partyId;
      if (this.addEditType === 'Update') {
        payload.vendorId = null;
        payload.customerId = null;
      }
    }

    this.isSubmitting = true;
    const request$ = this.addEditType === 'Update'
      ? this.configService.updateStationary(this.initialValue.id, payload)
      : this.configService.addStationary(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message ?? this.t('info.savedSuccessfully', 'Saved successfully.')
        );
        this.router.navigateByUrl(this.returnUrl);
      },
      error: (err: any) => {
        this.isSubmitting = false;
        this.utilityService.showError(
          err?.error?.message ?? this.t('errorMessages.saveFailed', 'Save failed.')
        );
        this.cdr.markForCheck();
      },
    });
  }
}
