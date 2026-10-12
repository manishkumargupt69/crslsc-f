import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { MasterApiService } from '@/shared/services/master-api.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { DynamicOptionsService } from '@/shared/services/dynamic-options.service';
import { MobileCountryInputComponent } from '@/shared/components/mobile-country-input/mobile-country-input.component';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import {
  LOCATION_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  STATE_ENDPOINTS,
  CITY_ENDPOINTS,
  POSTALCODE_ENDPOINTS,
  ZONE_ENDPOINTS,
  USER_ENDPOINTS,
  ITEM_ENDPOINTS
} from '@/apiEndPoint';

interface SelectOption {
  label: string;
  value: string;
  data?: any;
}

@Component({
  selector: 'app-branch-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    primeNgModules,
    MobileCountryInputComponent,
    LazyDropdownComponent
  ],
  templateUrl: './branch-form.component.html',
  styleUrl: './branch-form.component.scss'
})
export class BranchFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private apiClient = inject(ApiClientService);
  private masterApiService = inject(MasterApiService);
  private dynamicOptionsService = inject(DynamicOptionsService);
  private utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  branchForm!: FormGroup;

  branchTypeOptions: SelectOption[] = [];
  offeredServiceOptions: SelectOption[] = [];

  selectedStatusOption: any = null;
  selectedManagerOption: any = null;
  selectedStateOption: any = null;
  selectedCityOption: any = null;
  selectedPostalCodeOption: any = null;
  selectedZoneOption: any = null;

  readonly endpoints = {
    status: QUICK_CODE_ENDPOINTS.GET_ALL,
    branchType: QUICK_CODE_ENDPOINTS.GET_ALL,
    manager: USER_ENDPOINTS.GET_ALL,
    service: ITEM_ENDPOINTS.GET_ALL,
    state: STATE_ENDPOINTS.GET_ALL,
    city: CITY_ENDPOINTS.GET_ALL,
    postalCode: POSTALCODE_ENDPOINTS.GET_ALL,
    zone: ZONE_ENDPOINTS.GET_ALL
  };

  readonly statusPayload = {
    filters: { codeType: 'BranchStatus', codeValue: { not: 'Close' } },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  readonly managerPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  readonly statePayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  readonly zonePayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  get cityPayload(): any {
    const stateId = this.branchForm.get('stateId')?.value;
    return {
      filters: stateId ? { stateId } : {},
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  get postalCodePayload(): any {
    const cityId = this.branchForm.get('cityId')?.value;
    return {
      filters: cityId ? { cityId } : {},
      include: { area: true }
    };
  }

  postalCodeResponseTransform = (res: any): any[] => {
    const postalCodes = res?.data?.data || [];
    if (!Array.isArray(postalCodes)) {
      return [];
    }

    const flattenedAreas: any[] = [];
    postalCodes.forEach((pc: any) => {
      if (Array.isArray(pc?.area) && pc.area.length > 0) {
        pc.area.forEach((a: any) => {
          flattenedAreas.push({
            ...a,
            id: a.id,
            areaId: a.id,
            parentPostalCodeId: pc.id,
            code: a.code || pc.code,
            name: a.name
          });
        });
      } else {
        flattenedAreas.push({
          ...pc,
          id: pc.id,
          areaId: pc.id,
          code: pc.code
        });
      }
    });

    return flattenedAreas.sort((a: any, b: any) =>
      String(a.code || '').localeCompare(String(b.code || ''), undefined, { numeric: true })
    );
  };

  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  submitting = false;
  loadingDetail = false;
  returnUrl = `/masterData/admin/branch`;
  branchId: string | null = null;
  private initialDetailData: any = null;
  private readonly navigationInfo: any;

  constructor() {
    const currentNavigation = this.router.getCurrentNavigation();
    this.navigationInfo =
      currentNavigation?.extras?.info ||
      window.history.state?.info ||
      window.history.state ||
      {};
  }

  ngOnInit(): void {
    this.buildForm();
    this.loadMultiSelectOptions();
    this.hydrateFromNavigation();
  }

  private buildForm(): void {
    this.branchForm = this.fb.group({
      branchCode: ['', [Validators.required]],
      branchName: ['', [Validators.required]],
      branchStatusId: [null, [Validators.required]],
      branchTypes: [[], [Validators.required]],
      branchOpenDate: [null, [Validators.required]],
      branchManagerId: [null, [Validators.required]],
      offeredService: [[]],
      branchAddress1: ['', [Validators.required]],
      branchAddress2: [''],
      stateId: [null, [Validators.required]],
      cityId: [null, [Validators.required]],
      postalCodeId: [null, [Validators.required]],
      latitude: [null],
      longitude: [null],
      zoneId: [null],
      contactPerson: ['', [Validators.required, Validators.pattern('^[A-Za-z\\s]+$')]],
      contactPhone: ['', [Validators.required]],
      countryId: [null],
      contactEmail: [
        '',
        [
          Validators.required,
          Validators.pattern('^(?![.])[a-zA-Z0-9._%+-]+(?<![.])@[a-zA-Z0-9-]+(\\.[a-zA-Z0-9-]+)*\\.[a-zA-Z]{2,}$')
        ]
      ]
    });
  }

  private loadMultiSelectOptions(): void {
    this.loadBranchTypeOptions();
    this.loadOfferedServiceOptions();
  }

  private hydrateFromNavigation(): void {
    const info = this.navigationInfo ?? {};
    const initialValue =
      info['initialValue'] ||
      info['row'] ||
      window.history.state?.initialValue ||
      window.history.state?.row ||
      {};

    this.isReadOnly = !!info['viewOnly'];
    this.returnUrl = info['returnUrl'] || this.returnUrl;
    this.branchId = initialValue?.id || null;
    this.addEditType = this.branchId ? 'Update' : 'Save';

    if (this.branchId) {
      this.loadBranchDetail(this.branchId, initialValue);
    }
  }

  private loadBranchDetail(id: string, fallbackData: any): void {
    this.loadingDetail = true;
    const payload = {
      include: {
        branchStatus: { select: { id: true, codeValue: true } },
        branchTypes: { include: { type: { select: { id: true, codeValue: true } } } },
        offeredService: { include: { service: { select: { id: true, nameCode: true } } } },
        postalCode: { select: { id: true, code: true } },
        state: { select: { id: true, nameCode: true } },
        city: { select: { id: true, name: true } },
        branchManager: { select: { id: true, nameCode: true } },
        zone: { select: { id: true, nameCode: true } },
        country: { select: { id: true, nameCode: true } }
      }
    };

    this.apiClient.post(`${LOCATION_ENDPOINTS.GET_DETAIL}/${id}`, payload).subscribe({
      next: (res: any) => {
        this.loadingDetail = false;
        const data = res?.data?.data || res?.data || fallbackData;
        this.initialDetailData = data;
        this.patchForm(data);
      },
      error: () => {
        this.loadingDetail = false;
        this.initialDetailData = fallbackData;
        this.patchForm(fallbackData || {});
      }
    });
  }

  private patchForm(data: any): void {
    if (!data || Object.keys(data).length === 0) return;

    const branchTypes = Array.isArray(data.branchTypes)
      ? data.branchTypes.map((item: any) => item?.typeId || item?.type?.id || item?.id || item).filter(Boolean)
      : [];

    const offeredService = Array.isArray(data.offeredService)
      ? data.offeredService.map((item: any) => item?.serviceId || item?.service?.id || item?.id || item).filter(Boolean)
      : [];

    let branchOpenDate: Date | null = null;
    if (data.branchOpenDate) {
      const d = new Date(data.branchOpenDate);
      if (!isNaN(d.getTime())) {
        branchOpenDate = d;
      }
    }

    const branchStatusId = data.branchStatusId || data.branchStatus?.id || null;
    const branchManagerId = data.branchManagerId || data.branchManager?.id || null;
    const stateId = data.stateId || data.state?.id || null;
    const cityId = data.cityId || data.city?.id || null;
    const postalCodeId = data.postalCodeId || data.postalCode?.id || null;
    const zoneId = data.zoneId || data.zone?.id || null;
    const countryId = data.countryId || data.country?.id || null;

    if (data.branchStatus) {
      this.selectedStatusOption = { id: branchStatusId, codeValue: data.branchStatus.codeValue };
    }
    if (data.branchManager) {
      this.selectedManagerOption = { id: branchManagerId, nameCode: data.branchManager.nameCode };
    }
    if (data.state) {
      this.selectedStateOption = { id: stateId, nameCode: data.state.nameCode };
    }
    if (data.city) {
      this.selectedCityOption = { id: cityId, name: data.city.name };
    }
    if (data.postalCode) {
      this.selectedPostalCodeOption = { id: postalCodeId, areaId: postalCodeId, code: data.postalCode.code };
    }
    if (data.zone) {
      this.selectedZoneOption = { id: zoneId, nameCode: data.zone.nameCode };
    }

    this.branchForm.patchValue({
      branchCode: data.branchCode || '',
      branchName: data.branchName || '',
      branchStatusId: branchStatusId,
      branchTypes: branchTypes,
      branchOpenDate: branchOpenDate,
      branchManagerId: branchManagerId,
      offeredService: offeredService,
      branchAddress1: data.branchAddress1 || '',
      branchAddress2: data.branchAddress2 || '',
      stateId: stateId,
      cityId: cityId,
      postalCodeId: postalCodeId,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      zoneId: zoneId,
      contactPerson: data.contactPerson || '',
      contactPhone: data.contactPhone || data.phone || '',
      countryId: countryId,
      contactEmail: data.contactEmail || data.email || ''
    }, { emitEvent: false });

    if (this.isReadOnly) {
      this.branchForm.disable({ emitEvent: false });
    }
  }

  private loadBranchTypeOptions(): void {
    const payload = {
      filters: { codeType: 'BranchType' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    };
    this.apiClient.post(QUICK_CODE_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
      const rows = res?.data?.data || [];
      this.branchTypeOptions = rows.map((item: any) => ({
        label: item.codeValue,
        value: item.id
      }));
    });
  }

  private loadOfferedServiceOptions(): void {
    const payload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: { goodsService: { codeValue: 'Services' } },
      include: { goodsService: { select: { codeValue: true } } },
      page: 1,
      limit: 200
    };
    this.apiClient.post(ITEM_ENDPOINTS.GET_ALL, payload).subscribe((res: any) => {
      const rows = res?.data?.data || [];
      this.offeredServiceOptions = rows.map((item: any) => ({
        label: item.nameCode || item.name,
        value: item.id
      }));
    });
  }

  onStateSelect(event: any): void {
    this.selectedStateOption = event;
    this.selectedCityOption = null;
    this.selectedPostalCodeOption = null;
    this.branchForm.get('cityId')?.setValue(null);
    this.branchForm.get('postalCodeId')?.setValue(null);
  }

  onCitySelect(event: any): void {
    this.selectedCityOption = event;
    this.selectedPostalCodeOption = null;
    this.branchForm.get('postalCodeId')?.setValue(null);
  }

  async onAddressBlur(): Promise<void> {
    const address = this.branchForm.get('branchAddress1')?.value;
    if (!address || typeof address !== 'string' || !address.trim()) {
      return;
    }
    try {
      const locationData = await this.dynamicOptionsService.getGeoFromLocationName(address).toPromise();
      if (locationData) {
        const lat = locationData?.location?.lat ?? locationData?.lat ?? locationData?.data?.location?.lat ?? locationData?.data?.lat ?? null;
        const lng = locationData?.location?.lng ?? locationData?.lng ?? locationData?.data?.location?.lng ?? locationData?.data?.lng ?? null;
        if (lat !== null) this.branchForm.get('latitude')?.setValue(lat);
        if (lng !== null) this.branchForm.get('longitude')?.setValue(lng);
      }
    } catch (err) {
      console.error('Error fetching lat/lng from address:', err);
    }
  }

  hasError(controlName: string, errorKey?: string): boolean {
    const control = this.branchForm.get(controlName);
    if (!control) return false;
    if (errorKey) {
      return control.hasError(errorKey) && (control.touched || control.dirty);
    }
    return control.invalid && (control.touched || control.dirty);
  }

  onSubmit(): void {
    if (this.branchForm.invalid) {
      this.branchForm.markAllAsTouched();
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields correctly.'));
      return;
    }

    this.submitting = true;
    const rawValue = this.branchForm.getRawValue();

    const branchTypesPayload = Array.isArray(rawValue.branchTypes)
      ? rawValue.branchTypes.map((id: string) => ({ typeId: id }))
      : [];

    const offeredServicePayload = Array.isArray(rawValue.offeredService)
      ? rawValue.offeredService.map((id: string) => ({ serviceId: id }))
      : [];

    let branchOpenDateFormatted = rawValue.branchOpenDate;
    if (branchOpenDateFormatted instanceof Date) {
      branchOpenDateFormatted = branchOpenDateFormatted.toISOString();
    }

    const payload: any = {
      branchCode: (rawValue.branchCode || '').trim().toUpperCase(),
      branchName: (rawValue.branchName || '').trim(),
      branchStatusId: rawValue.branchStatusId,
      branchTypes: branchTypesPayload,
      branchOpenDate: branchOpenDateFormatted,
      branchManagerId: rawValue.branchManagerId,
      branchAddress1: (rawValue.branchAddress1 || '').trim(),
      stateId: rawValue.stateId,
      cityId: rawValue.cityId,
      postalCodeId: rawValue.postalCodeId,
      contactPerson: (rawValue.contactPerson || '').trim(),
      contactPhone: rawValue.contactPhone || '',
      contactEmail: (rawValue.contactEmail || '').trim()
    };

    if (rawValue.branchAddress2) payload.branchAddress2 = rawValue.branchAddress2.trim();
    if (offeredServicePayload.length > 0) payload.offeredService = offeredServicePayload;
    if (rawValue.latitude !== null && rawValue.latitude !== undefined && rawValue.latitude !== '') {
      payload.latitude = Number(rawValue.latitude);
    }
    if (rawValue.longitude !== null && rawValue.longitude !== undefined && rawValue.longitude !== '') {
      payload.longitude = Number(rawValue.longitude);
    }
    if (rawValue.zoneId) payload.zoneId = rawValue.zoneId;
    if (rawValue.countryId) payload.countryId = rawValue.countryId;

    if (this.branchId) {
      payload.id = this.branchId;
      this.masterApiService.updateMaster('branch', this.branchId, payload).subscribe({
        next: () => {
          this.submitting = false;
          this.router.navigateByUrl(this.returnUrl);
        },
        error: () => {
          this.submitting = false;
        }
      });
    } else {
      this.masterApiService.addMaster('branch', payload).subscribe({
        next: () => {
          this.submitting = false;
          this.router.navigateByUrl(this.returnUrl);
        },
        error: () => {
          this.submitting = false;
        }
      });
    }
  }

  onReset(): void {
    if (this.branchId && this.initialDetailData) {
      this.patchForm(this.initialDetailData);
      this.utilityService.showInfo(this.t('info.formReset', 'Form reset to loaded data.'));
    } else {
      this.branchForm.reset();
      this.selectedStatusOption = null;
      this.selectedManagerOption = null;
      this.selectedStateOption = null;
      this.selectedCityOption = null;
      this.selectedPostalCodeOption = null;
      this.selectedZoneOption = null;
      this.utilityService.showInfo(this.t('info.formCleared', 'Form cleared.'));
    }
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }
}
