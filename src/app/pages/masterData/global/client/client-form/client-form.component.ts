import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, merge } from 'rxjs';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { MobileCountryInputComponent } from '@/shared/components/mobile-country-input/mobile-country-input.component';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import {
  CITY_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  SHIPPER_ENDPOINTS,
  STATE_ENDPOINTS
} from '@/apiEndPoint';
import { GlobalService } from '../../global.service';
import { RoleMenuMappingComponent } from '../../role-menu-mapping/role-menu-mapping.component';

type ClientOption = {
  id?: string;
  name?: string;
  nameCode?: string;
  codeValue?: string;
  stateCode?: string;
  companyName?: string;
};

type ClientFormControls = {
  name: FormControl<string | null>;
  displayName: FormControl<string>;
  countryId: FormControl<string | null>;
  mobile: FormControl<string>;
  email: FormControl<string>;
  shipperTypeId: FormControl<string | null>;
  employeeCount: FormControl<number | null>;
  address1: FormControl<string>;
  address2: FormControl<string | null>;
  stateId: FormControl<string | null>;
  cityId: FormControl<string | null>;
  panNo: FormControl<string>;
  gstNo: FormControl<string>;
  tanNo: FormControl<string | null>;
};

@Component({
  selector: 'app-client-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    primeNgModules,
    LazyDropdownComponent,
    MobileCountryInputComponent,
    RoleMenuMappingComponent
  ],
  templateUrl: './client-form.component.html',
  styleUrl: './client-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ClientFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly globalService = inject(GlobalService);
  private readonly utilityService = inject(UtilityService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  clientForm!: FormGroup<ClientFormControls>;

  readonly shipperEndpoint = SHIPPER_ENDPOINTS.GET_ALL;
  readonly shipperTypeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly stateEndpoint = STATE_ENDPOINTS.GET_ALL;
  readonly cityEndpoint = CITY_ENDPOINTS.GET_ALL;

  readonly shipperPayload = {
    sortBy: 'companyName',
    sortOrder: 'asc',
    include: {
      country: { select: { id: true, name: true, nameCode: true, code: true } },
      state: { select: { id: true, name: true, nameCode: true, stateCode: true } },
      city: { select: { id: true, name: true } },
      shipperType: { select: { codeValue: true, id: true } },
      contacts: {
        include: {
          role: { select: { id: true, name: true, nameCode: true } }
        }
      }
    }
  };

  readonly shipperTypePayload = {
    sortBy: 'codeValue',
    sortOrder: 'asc',
    select: { id: true, codeValue: true },
    filters: { codeType: 'ShipperType' }
  };

  selectedShipperData: ClientOption | null = null;
  selectedShipperTypeData: ClientOption | null = null;
  selectedStateData: ClientOption | null = null;
  selectedCityData: ClientOption | null = null;

  clientId: string | null = null;
  returnUrl: string;
  isReadOnly = false;
  isEditMode = false;
  isSubmitting = false;
  loadingDetail = false;
  detailLoadFailed = false;

  showRoleDialog = false;
  clientRolePayload: { roleId?: string | number | null; components?: unknown[] } | null = null;
  loadedDetail: Record<string, any> | null = null;

  private pendingExitAfterSave = false;
  private isProgrammaticCountryPatch = false;
  private readonly navigationInfo: { returnUrl?: string; viewOnly?: boolean } | undefined;

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo = nav?.extras?.info as { returnUrl?: string; viewOnly?: boolean } | undefined;
    this.returnUrl = this.navigationInfo?.returnUrl || '/masterData/global/client';
    this.isReadOnly = this.navigationInfo?.viewOnly === true;

    this.buildForm();
    this.bindFieldSync();

    this.route.queryParams
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const isView = params['viewOnly'] === 'true' || params['viewOnly'] === true || this.navigationInfo?.viewOnly === true;
        this.isReadOnly = isView;
        const targetId = params['id'];
        if (targetId) {
          this.clientId = targetId;
          this.isEditMode = !isView;
          this.loadDetail(targetId);
          return;
        }
        this.clientId = null;
        this.isEditMode = false;
      });
  }

  get statePayload(): Record<string, unknown> {
    return {
      filters: { countryId: this.clientForm.controls.countryId.value },
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { id: true, nameCode: true, stateCode: true }
    };
  }

  get cityPayload(): Record<string, unknown> {
    return {
      filters: { stateId: this.clientForm.controls.stateId.value },
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  get selectedClientAdminRoleId(): string | number | null {
    return this.clientRolePayload?.roleId ?? this.loadedDetail?.['clientAdminRoleId'] ?? null;
  }

  private get isSuperAdminClient(): boolean {
    const userClientId = this.commonFunctionService.getCurrentUserClientId();
    return userClientId === 1000 || userClientId === 1001;
  }

  onShipperSelect(shipper: any): void {
    if (!shipper) {
      return;
    }
    const primaryContact = Array.isArray(shipper.contacts) ? shipper.contacts[0] : undefined;

    this.selectedShipperTypeData = shipper.shipperType ?? null;
    this.selectedStateData = shipper.state ?? null;
    this.selectedCityData = shipper.city ?? null;

    this.isProgrammaticCountryPatch = true;
    try {
      this.clientForm.patchValue({
        displayName: shipper.companyName ?? '',
        mobile: primaryContact?.phone ?? '',
        email: primaryContact?.email ?? '',
        shipperTypeId: shipper.shipperTypeId ?? null,
        address1: shipper.address ?? '',
        countryId: shipper.countryId ?? null,
        stateId: shipper.stateId ?? null,
        cityId: shipper.cityId ?? null
      });
    } finally {
      this.isProgrammaticCountryPatch = false;
    }

    this.syncGstPrefix();
    this.cdr.markForCheck();
  }

  onStateSelect(option: ClientOption): void {
    this.selectedStateData = option;
    this.clientForm.controls.cityId.setValue(null);
    this.selectedCityData = null;
    this.syncGstPrefix();
  }

  onUppercaseAlphanumericInput(controlName: 'panNo' | 'gstNo' | 'tanNo', event: Event): void {
    const input = event.target as HTMLInputElement;
    const sanitized = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');

    if (controlName === 'gstNo') {
      const prefix = this.getGstPrefix();
      if (prefix) {
        const currentValue = (this.clientForm.controls.gstNo.value || '').toUpperCase();
        const suffix = sanitized.startsWith(prefix)
          ? sanitized.slice(prefix.length, prefix.length + 3)
          : currentValue.startsWith(prefix)
            ? currentValue.slice(prefix.length, prefix.length + 3)
            : '';
        const lockedValue = `${prefix}${suffix}`;
        input.value = lockedValue;
        this.clientForm.controls.gstNo.setValue(lockedValue);
        return;
      }
    }

    input.value = sanitized;
    this.clientForm.controls[controlName].setValue(sanitized);
  }

  onDisplayNameBlur(): void {
    const current = this.clientForm.controls.displayName.value;
    if (!current) {
      return;
    }
    const formatted = current.charAt(0).toUpperCase() + current.slice(1);
    if (formatted !== current) {
      this.clientForm.controls.displayName.setValue(formatted);
    }
  }

  onReset(): void {
    if (this.loadedDetail) {
      this.populateForm(this.loadedDetail);
      return;
    }
    this.clientForm.reset();
    this.selectedShipperData = null;
    this.selectedShipperTypeData = null;
    this.selectedStateData = null;
    this.selectedCityData = null;
    this.clientRolePayload = null;
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  onSave(exitAfterSave: boolean): void {
    if (this.isReadOnly || this.loadingDetail || this.detailLoadFailed || this.isSubmitting) {
      return;
    }
    if (this.clientForm.invalid) {
      this.clientForm.markAllAsTouched();
      return;
    }

    if (this.isSuperAdminClient && !this.clientRolePayload) {
      this.pendingExitAfterSave = exitAfterSave;
      this.showRoleDialog = true;
      this.cdr.markForCheck();
      return;
    }

    if (this.isEditMode && !this.clientId) {
      this.utilityService.showError(this.t('errorMessages.invalidRecordId', 'Invalid record ID.'));
      return;
    }

    this.isSubmitting = true;
    const payload = this.buildPayload();
    const request: Observable<unknown> = this.isEditMode
      ? this.globalService.updateClient(this.clientId!, payload)
      : this.globalService.addClient(payload);

    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          this.utilityService.showSuccess(
            res?.message ||
            this.t(
              this.isEditMode ? 'errorMessages.clientUpdatedSuccess' : 'errorMessages.clientSavedSuccess',
              this.isEditMode ? 'Client updated successfully.' : 'Client saved successfully.'
            )
          );
          if (this.isEditMode || exitAfterSave) {
            this.onCancel();
            return;
          }
          this.onReset();
          this.cdr.markForCheck();
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.utilityService.showError(
            err?.error?.message ||
            this.t(
              this.isEditMode ? 'errorMessages.failedToUpdate' : 'errorMessages.failedToSave',
              this.isEditMode ? 'Failed to update record.' : 'Failed to save record.'
            )
          );
          this.cdr.markForCheck();
        }
      });
  }

  onRoleDialogConfirm(payload: { roleId?: string | number | null; components?: unknown[] }): void {
    this.clientRolePayload = payload;
    this.showRoleDialog = false;
    this.onSave(this.pendingExitAfterSave);
  }

  onRoleDialogCancel(): void {
    this.showRoleDialog = false;
    this.isSubmitting = false;
    this.cdr.markForCheck();
  }

  hasError(controlName: keyof ClientFormControls, error: string): boolean {
    const control = this.clientForm.get(controlName);
    return !!control?.hasError(error) && (control.dirty || control.touched);
  }

  private buildForm(): void {
    this.clientForm = this.fb.group({
      name: this.fb.control<string | null>(null, Validators.required),
      displayName: this.fb.nonNullable.control<string>('', Validators.required),
      countryId: this.fb.control<string | null>(null, Validators.required),
      mobile: this.fb.nonNullable.control<string>('', Validators.required),
      email: this.fb.nonNullable.control<string>('', [Validators.required, Validators.email]),
      shipperTypeId: this.fb.control<string | null>(null, Validators.required),
      employeeCount: this.fb.control<number | null>(null, [Validators.min(0), Validators.pattern(/^[0-9]+$/)]),
      address1: this.fb.nonNullable.control<string>('', Validators.required),
      address2: this.fb.control<string | null>(null),
      stateId: this.fb.control<string | null>(null, Validators.required),
      cityId: this.fb.control<string | null>(null, Validators.required),
      panNo: this.fb.nonNullable.control<string>('', [
        Validators.required,
        Validators.minLength(10),
        Validators.maxLength(10),
        Validators.pattern(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)
      ]),
      gstNo: this.fb.nonNullable.control<string>('', [
        Validators.required,
        Validators.pattern(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/)
      ]),
      tanNo: this.fb.control<string | null>(null, Validators.pattern(/^[A-Z]{4}[0-9]{5}[A-Z]{1}$/))
    });
  }

  private bindFieldSync(): void {
    merge(
      this.clientForm.controls.stateId.valueChanges,
      this.clientForm.controls.panNo.valueChanges
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.syncGstPrefix());

    this.clientForm.controls.countryId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.isProgrammaticCountryPatch) {
          return;
        }
        this.clientForm.patchValue({ stateId: null, cityId: null }, { emitEvent: false });
        this.selectedStateData = null;
        this.selectedCityData = null;
        this.cdr.markForCheck();
      });
  }

  private getGstPrefix(): string {
    const stateCode = this.selectedStateData?.stateCode;
    const panNo = (this.clientForm.controls.panNo.value || '').toUpperCase();
    if (!stateCode || panNo.length < 10) {
      return '';
    }
    return `${stateCode}${panNo.substring(0, 10)}`;
  }

  private syncGstPrefix(): void {
    const prefix = this.getGstPrefix();
    if (!prefix) {
      return;
    }

    const currentGst = this.clientForm.controls.gstNo.value || '';
    const suffix = currentGst.slice(prefix.length).toUpperCase().slice(-3);
    const corrected = `${prefix}${suffix}`;
    if (currentGst !== corrected) {
      this.clientForm.controls.gstNo.setValue(corrected, { emitEvent: false });
    }
  }

  private loadDetail(id: string): void {
    this.loadingDetail = true;
    this.detailLoadFailed = false;

    this.globalService
      .getClientDetail(id, {
        include: {
          shipperType: { select: { id: true, codeValue: true } },
          state: { select: { id: true, nameCode: true, stateCode: true, countryId: true } },
          city: { select: { id: true, name: true, stateId: true } }
        }
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: any) => {
          this.loadingDetail = false;
          const data = response?.data?.data || response?.data || {};
          this.loadedDetail = data;
          this.populateForm(data);
        },
        error: () => {
          this.loadingDetail = false;
          this.detailLoadFailed = true;
          this.utilityService.showError(this.t('errorMessages.failedToLoadClient', 'Failed to load client details.'));
          this.cdr.markForCheck();
        }
      });
  }

  private populateForm(data: Record<string, any>): void {
    if (!data) {
      return;
    }

    this.selectedShipperData = data['name'] ? { companyName: data['name'] } : null;
    this.selectedShipperTypeData = data['shipperType'];
    this.selectedStateData = data['state'];
    this.selectedCityData = data['city'];

    this.isProgrammaticCountryPatch = true;
    try {
      this.clientForm.patchValue({
        name: data['name'],
        displayName: data['displayName'],
        countryId: data['countryId'],
        mobile: data['mobile'],
        email: data['email'],
        shipperTypeId: data['shipperTypeId'],
        employeeCount: data['employeeCount'],
        address1: data['address1'],
        address2: data['address2'],
        stateId: data['stateId'],
        cityId: data['cityId'],
        panNo: data['panNo'],
        gstNo: data['gstNo'],
        tanNo: data['tanNo']
      });
    } finally {
      this.isProgrammaticCountryPatch = false;
    }

    if (this.isReadOnly) {
      this.clientForm.disable({ emitEvent: false });
    }

    this.cdr.markForCheck();
  }

  private buildPayload(): Record<string, unknown> {
    const value = this.clientForm.getRawValue();
    const payload: Record<string, unknown> = {
      ...value,
      employeeCount: value.employeeCount !== null && value.employeeCount !== undefined ? Number(value.employeeCount) : null,
      address2: value.address2 || null,
      tanNo: value.tanNo || null
    };

    if (this.isSuperAdminClient && this.clientRolePayload?.components) {
      payload['components'] = this.clientRolePayload.components;
    }

    const adminRoleId = this.selectedClientAdminRoleId;
    if (adminRoleId != null) {
      payload['clientAdminRoleId'] = adminRoleId;
    }

    return payload;
  }
}
