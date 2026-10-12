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
import { CheckboxModule } from 'primeng/checkbox';
import { CalendarModule } from 'primeng/calendar';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';
import { DropdownModule } from 'primeng/dropdown';

import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { ConfigService } from '../../config.service';

@Component({
  selector: 'app-schedule-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    InputNumberModule,
    CheckboxModule,
    CalendarModule,
    ButtonModule,
    DividerModule,
    DropdownModule,
    LazyDropdownComponent,
  ],
  templateUrl: './schedule-form.component.html',
})
export class ScheduleFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly configService = inject(ConfigService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();

  form!: FormGroup;
  isReadOnly = false;
  isSubmitting = false;
  addEditType: 'Save' | 'Update' = 'Save';

  /** Static Yes/No options for the Preferred field */
  readonly preferredOptions = [
    { label: 'Yes', value: true },
    { label: 'No', value: false },
  ];

  private initialValue: any = {};
  returnUrl = '/master/config/schedule';

  // Selected option data for lazy-dropdown pre-population on edit/view
  selectedTransportMode: any = null;
  selectedCarrier: any = null;
  selectedScheduleType: any = null;
  selectedVehicleType: any = null;
  selectedVendor: any = null;
  selectedUom: any = null;
  selectedFromShipPoint: any = null;
  selectedToShipPoint: any = null;

  readonly today = new Date();
  get minDate(): Date | null {
    return this.addEditType === 'Save' ? this.today : null;
  }

  // ── Payloads ──────────────────────────────────────────────────────────────
  readonly transportModePayload = {
    sortBy: 'codeValue', sortOrder: 'asc',
    filters: { codeType: 'TransportMode' },
  };

  readonly carrierPayload = { sortBy: 'nameCode', sortOrder: 'asc' };

  readonly scheduleTypePayload = {
    sortBy: 'codeValue', sortOrder: 'asc',
    filters: { codeType: 'ScheduleType' },
  };

  readonly vehicleTypePayload = { sortBy: 'vehicleType', sortOrder: 'asc' };

  readonly vendorPayload = {
    sortBy: 'nameCode', sortOrder: 'asc',
    include: { status: { select: { codeValue: true } } },
    filters: { status: { codeValue: 'Approved' } },
  };

  readonly uomPayload = {
    select: {
      id: true, typeId: true, description: true,
      type: { select: { codeType: true, id: true } },
      options: true,
    },
    sortBy: 'options', sortOrder: 'asc',
  };

  readonly shipPointPayload = { page: 1, limit: 50, sortBy: 'nameCode', sortOrder: 'asc' };

  // UOM items are returned as nested option details — flatten to { label, value }
  readonly uomResponseTransform = (res: any): any[] =>
    (res?.data?.data?.flatMap((i: any) => i.optionDetails ?? []) ?? [])
      .map((o: any) => ({ label: o.aliasName || o.value, value: o.value }))
      .sort((a: any, b: any) => a.label.localeCompare(b.label));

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

    if (this.initialValue?.id) {
      this.addEditType = 'Update';
      this.populateForm(this.initialValue);
      this.loadDetail(this.initialValue.id);
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }

    // Auto-compute daysDifference whenever either date changes
    this.form.get('scheduleFromDate')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.recalcDaysDiff());

    this.form.get('scheduleToDate')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.recalcDaysDiff());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Form ─────────────────────────────────────────────────────────────────

  private buildForm(): void {
    this.form = this.fb.group({
      // Basic Information
      transportModeId: [null, Validators.required],
      carrierId: [null, Validators.required],
      scheduleTypeId: [null, Validators.required],
      vehicleTypeId: [null, Validators.required],
      vendorId: [null],
      preferred: [null],
      uom: [null, Validators.required],
      remarks: [null],

      // Capacity Information
      capacity: [null, [Validators.required, Validators.min(0)]],
      capacityAvailable: [null, [Validators.required, Validators.min(0)]],
      bookedCapacity: [null, [Validators.required, Validators.min(0)]],
      bookedRate: [null, [Validators.required, Validators.min(0)]],

      // Schedule Days
      monday: [false],
      tuesday: [false],
      wednesday: [false],
      thursday: [false],
      friday: [false],
      saturday: [false],
      sunday: [false],

      // Route and Timing
      fromShipPointId: [null, Validators.required],
      scheduleFromDate: [null, Validators.required],
      toShipPointId: [null, Validators.required],
      scheduleToDate: [null, Validators.required],
      daysDifferance: [{ value: null, disabled: true }],
      transitTimeHours: [null, Validators.required],
    });
  }

  ctrl(name: string): AbstractControl {
    return this.form.get(name)!;
  }

  isInvalid(name: string): boolean {
    const c = this.ctrl(name);
    return c.invalid && c.touched;
  }

  // ── Detail Load ───────────────────────────────────────────────────────────

  private loadDetail(id: string): void {
    const payload = {
      include: {
        scheduleType: { select: { codeValue: true } },
        vehicleType: { select: { vehicleType: true } },
        transportMode: { select: { codeValue: true } },
        carrier: { select: { nameCode: true, id: true } },
        fromShipPoint: { select: { nameCode: true } },
        toShipPoint: { select: { nameCode: true } },
        vendor: { select: { nameCode: true } },
      },
    };

    this.configService
      .getScheduleDetail(id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          const rawData = res?.data;
          const row = Array.isArray(rawData)
            ? rawData[0]
            : (rawData?.data ?? rawData ?? res);
          if (row) {
            this.populateForm(row);
          }
          this.cdr.markForCheck();
        },
        error: (err) =>
          this.utilityService.showError(
            err?.error?.message ??
            this.t('errorMessages.failedToLoadDetail', 'Failed to load record.')
          ),
      });
  }

  private populateForm(row: any): void {
    if (!row) return;

    // Transport Mode
    const tmCode = typeof row.transportMode === 'object'
      ? row.transportMode?.codeValue
      : (row.transportMode || row.transportModeCode);
    if (row.transportModeId || tmCode) {
      this.selectedTransportMode = {
        id: row.transportModeId,
        codeValue: tmCode ?? row.transportModeId,
      };
    }

    // Carrier
    const carrierName = typeof row.carrier === 'object'
      ? (row.carrier?.nameCode || row.carrier?.name)
      : (row.carrier || row.carrierName);
    if (row.carrierId || carrierName) {
      this.selectedCarrier = {
        id: row.carrierId,
        nameCode: carrierName ?? row.carrierId,
      };
    }

    // Schedule Type
    const stCode = typeof row.scheduleType === 'object'
      ? row.scheduleType?.codeValue
      : (row.scheduleType || row.scheduleTypeCode);
    if (row.scheduleTypeId || stCode) {
      this.selectedScheduleType = {
        id: row.scheduleTypeId,
        codeValue: stCode ?? row.scheduleTypeId,
      };
    }

    // Vehicle Type
    const vtName = typeof row.vehicleType === 'object'
      ? (row.vehicleType?.vehicleType || row.vehicleType?.name)
      : (row.vehicleType || row.vehicleTypeName);
    if (row.vehicleTypeId || vtName) {
      this.selectedVehicleType = {
        id: row.vehicleTypeId,
        vehicleType: vtName ?? row.vehicleTypeId,
      };
    }

    // Vendor
    const vendorName = typeof row.vendor === 'object'
      ? (row.vendor?.nameCode || row.vendor?.name)
      : (row.vendor || row.vendorName);
    if (row.vendorId || vendorName) {
      this.selectedVendor = {
        id: row.vendorId,
        nameCode: vendorName ?? row.vendorId,
      };
    }

    // From Ship Point
    const fromName = typeof row.fromShipPoint === 'object'
      ? (row.fromShipPoint?.nameCode || row.fromShipPoint?.name)
      : (row.fromShipPoint || row.fromShipPointName);
    if (row.fromShipPointId || fromName) {
      this.selectedFromShipPoint = {
        id: row.fromShipPointId,
        nameCode: fromName ?? row.fromShipPointId,
      };
    }

    // To Ship Point
    const toName = typeof row.toShipPoint === 'object'
      ? (row.toShipPoint?.nameCode || row.toShipPoint?.name)
      : (row.toShipPoint || row.toShipPointName);
    if (row.toShipPointId || toName) {
      this.selectedToShipPoint = {
        id: row.toShipPointId,
        nameCode: toName ?? row.toShipPointId,
      };
    }

    // UOM
    if (row.uom) {
      this.selectedUom = { label: row.uom, value: row.uom };
    }

    // Dates
    const fromDate = row.scheduleFromDate ? new Date(row.scheduleFromDate) : null;
    const toDate = row.scheduleToDate ? new Date(row.scheduleToDate) : null;

    // Preferred
    let preferredVal: boolean | null = null;
    if (row.preferred === true || row.preferred === 'true') preferredVal = true;
    else if (row.preferred === false || row.preferred === 'false') preferredVal = false;

    // Days difference
    const diffVal = row.daysDifferance ?? row.daysDiffrance ?? null;

    this.form.patchValue({
      transportModeId: row.transportModeId ?? null,
      carrierId: row.carrierId ?? null,
      scheduleTypeId: row.scheduleTypeId ?? null,
      vehicleTypeId: row.vehicleTypeId ?? null,
      vendorId: row.vendorId ?? null,
      preferred: preferredVal,
      uom: row.uom ?? null,
      remarks: row.remarks ?? null,
      capacity: row.capacity ?? null,
      capacityAvailable: row.capacityAvailable ?? null,
      bookedCapacity: row.bookedCapacity ?? null,
      bookedRate: row.bookedRate ?? null,
      monday: !!row.monday,
      tuesday: !!row.tuesday,
      wednesday: !!row.wednesday,
      thursday: !!row.thursday,
      friday: !!row.friday,
      saturday: !!row.saturday,
      sunday: !!row.sunday,
      fromShipPointId: row.fromShipPointId ?? null,
      scheduleFromDate: fromDate,
      toShipPointId: row.toShipPointId ?? null,
      scheduleToDate: toDate,
      daysDifferance: diffVal,
      transitTimeHours: row.transitTimeHours ?? null,
    });

    if (fromDate && toDate) {
      this.recalcDaysDiff();
    } else if (diffVal != null) {
      this.form.get('daysDifferance')?.setValue(diffVal, { emitEvent: false });
    }

    if (this.isReadOnly) {
      this.form.disable({ emitEvent: false });
    }
  }

  // ── Computed Days Diff ────────────────────────────────────────────────────

  private recalcDaysDiff(): void {
    const from: Date | null = this.ctrl('scheduleFromDate').value;
    const to: Date | null = this.ctrl('scheduleToDate').value;
    if (from instanceof Date && to instanceof Date) {
      // Inclusive: same day = 1, consecutive = 2, etc.
      const diff = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
      this.form.get('daysDifferance')?.setValue(diff >= 1 ? diff : null, { emitEvent: false });
    } else {
      this.form.get('daysDifferance')?.setValue(null, { emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  getFormTitle(): string {
    if (this.isReadOnly) return this.t('label.viewSchedule', 'View Schedule');
    return this.addEditType === 'Save'
      ? this.t('label.addSchedule', 'Add Schedule')
      : this.t('label.editSchedule', 'Edit Schedule');
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  resetForm(): void {
    this.form.reset({
      preferred: null, monday: false, tuesday: false,
      wednesday: false, thursday: false, friday: false, saturday: false, sunday: false,
    });
    this.selectedTransportMode = null;
    this.selectedCarrier = null;
    this.selectedScheduleType = null;
    this.selectedVehicleType = null;
    this.selectedVendor = null;
    this.selectedUom = null;
    this.selectedFromShipPoint = null;
    this.selectedToShipPoint = null;
    if (this.initialValue?.id) this.loadDetail(this.initialValue.id);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      transportModeId: raw.transportModeId,
      carrierId: raw.carrierId,
      scheduleTypeId: raw.scheduleTypeId,
      vehicleTypeId: raw.vehicleTypeId,
      vendorId: raw.vendorId ?? null,
      preferred: raw.preferred === true,
      uom: raw.uom,
      remarks: raw.remarks ?? null,
      capacity: raw.capacity,
      capacityAvailable: raw.capacityAvailable,
      bookedCapacity: raw.bookedCapacity,
      bookedRate: raw.bookedRate,
      monday: !!raw.monday,
      tuesday: !!raw.tuesday,
      wednesday: !!raw.wednesday,
      thursday: !!raw.thursday,
      friday: !!raw.friday,
      saturday: !!raw.saturday,
      sunday: !!raw.sunday,
      fromShipPointId: raw.fromShipPointId,
      scheduleFromDate: raw.scheduleFromDate,
      toShipPointId: raw.toShipPointId,
      scheduleToDate: raw.scheduleToDate,
      daysDifferance: raw.daysDifferance,
      transitTimeHours: raw.transitTimeHours,
    };

    this.isSubmitting = true;
    const request$ = this.addEditType === 'Update'
      ? this.configService.updateSchedule(this.initialValue.id, payload)
      : this.configService.addSchedule(payload);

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
