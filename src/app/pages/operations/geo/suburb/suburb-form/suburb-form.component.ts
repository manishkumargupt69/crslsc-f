import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { GeoService } from '../../geo.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';

@Component({
  selector: 'app-suburb-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    primeNgModules,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent
  ],
  templateUrl: './suburb-form.component.html',
  styleUrl: './suburb-form.component.scss'
})
export class SuburbFormComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  readonly geoService = inject(GeoService);
  private utilityService = inject(UtilityService);
  private cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  suburbForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  loading = false;
  private returnUrl: string = '/operations/geo/suburb';
  suburbId: string | null = null;
  private isPatching = false;
  private destroy$ = new Subject<void>();
  selectedCountryOption: any = null;
  selectedStateOption: any = null;
  selectedCityOption: any = null;
  selectedPostalCodes: any[] = [];
  countryPayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
  statePayload: any = { sortBy: 'nameCode', sortOrder: 'asc' };
  cityPayload: any = { sortBy: 'name', sortOrder: 'asc' };
  postalCodePayload: any = {
    include: { area: { orderBy: { code: 'asc' } } },
    sortBy: ''
  };

  constructor() {
    const currentNav = this.router.getCurrentNavigation();
    const info = (currentNav?.extras as any)?.info;
    if (info) {
      this.suburbId = info.id || null;
      this.isReadOnly = !!info.viewOnly;
      if (info.returnUrl) {
        this.returnUrl = info.returnUrl;
      }
    }
    this.addEditType = this.suburbId ? 'Update' : 'Save';
  }

  ngOnInit(): void {
    this.buildForm();
    this.setupCascadeListeners();

    if (this.suburbId) {
      if (this.isReadOnly) {
        this.suburbForm.disable({ emitEvent: false });
      }
      this.loadSuburbDetail(this.suburbId);
    }
  }

  private buildForm(): void {
    this.suburbForm = this.fb.group({
      countryId: [null, [Validators.required]],
      stateId: [null, [Validators.required]],
      cityId: [null, [Validators.required]],
      postalCode: [[], [Validators.required]],
      code: ['', [Validators.required, Validators.pattern('^[A-Z]{2}$')]],
      name: ['', [Validators.required]]
    });
  }

  private loadSuburbDetail(id: string): void {
    this.loading = true;
    this.cdr.markForCheck();

    const detailPayload = {
      include: {
        country: { select: { id: true, nameCode: true } },
        state: { select: { id: true, nameCode: true } },
        city: { select: { id: true, name: true } },
        postalCode: {
          include: {
            postalCodeArea: { select: { id: true, code: true } }
          }
        }
      }
    };

    this.geoService.getSuburbDetail(id, detailPayload).subscribe({
      next: (res: any) => {
        this.loading = false;
        const detail = res?.data?.data || res?.data;
        if (detail) {
          this.patchFormWithDetail(detail);
        }
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.loading = false;
        console.error('Error fetching suburb details', err);
        this.utilityService.showError(
          err?.error?.message || err?.message || 'Failed to fetch suburb details'
        );
        this.cdr.markForCheck();
      }
    });
  }

  private patchFormWithDetail(detail: any): void {
    this.isPatching = true;

    this.selectedCountryOption = detail.country || null;
    this.statePayload = {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters: detail.countryId ? { countryId: detail.countryId } : {}
    };

    this.selectedStateOption = detail.state || null;
    this.cityPayload = {
      sortBy: 'name',
      sortOrder: 'asc',
      filters: detail.stateId ? { stateId: detail.stateId } : {}
    };

    this.selectedCityOption = detail.city || null;
    this.postalCodePayload = {
      include: { area: { orderBy: { code: 'asc' } } },
      sortBy: '',
      filters: detail.cityId ? { cityId: detail.cityId } : {}
    };

    const postalCodeList = Array.isArray(detail.postalCode) ? detail.postalCode : [];
    const postalCodeIds: string[] = postalCodeList.map(
      (item: any) => item.postalCodeAreaId || item.postalCodeArea?.id || item.id
    );
    this.selectedPostalCodes = postalCodeList.map((item: any) => ({
      id: item.postalCodeAreaId || item.postalCodeArea?.id || item.id,
      code: item.postalCodeArea?.code || item.code || ''
    }));

    this.suburbForm.patchValue({
      countryId: detail.countryId || null,
      stateId: detail.stateId || null,
      cityId: detail.cityId || null,
      postalCode: postalCodeIds,
      code: detail.code || '',
      name: detail.name || ''
    });

    if (this.isReadOnly) {
      this.suburbForm.disable({ emitEvent: false });
    }

    this.isPatching = false;
    this.cdr.markForCheck();
  }

  private setupCascadeListeners(): void {
    // When Country changes
    this.suburbForm
      .get('countryId')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((countryId) => {
        if (this.isPatching) return;

        if (countryId) {
          this.statePayload = {
            sortBy: 'nameCode',
            sortOrder: 'asc',
            filters: { countryId }
          };
        } else {
          this.statePayload = { sortBy: 'nameCode', sortOrder: 'asc' };
        }

        this.suburbForm.get('stateId')?.setValue(null);
        this.selectedStateOption = null;

        this.suburbForm.get('cityId')?.setValue(null);
        this.selectedCityOption = null;

        this.suburbForm.get('postalCode')?.setValue([]);
        this.selectedPostalCodes = [];

        this.cityPayload = { sortBy: 'name', sortOrder: 'asc' };
        this.postalCodePayload = {
          include: { area: { orderBy: { code: 'asc' } } },
          sortBy: ''
        };

        this.cdr.markForCheck();
      });

    // When State changes
    this.suburbForm
      .get('stateId')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((stateId) => {
        if (this.isPatching) return;

        if (stateId) {
          this.cityPayload = {
            sortBy: 'name',
            sortOrder: 'asc',
            filters: { stateId }
          };
        } else {
          this.cityPayload = { sortBy: 'name', sortOrder: 'asc' };
        }

        this.suburbForm.get('cityId')?.setValue(null);
        this.selectedCityOption = null;

        this.suburbForm.get('postalCode')?.setValue([]);
        this.selectedPostalCodes = [];

        this.postalCodePayload = {
          include: { area: { orderBy: { code: 'asc' } } },
          sortBy: ''
        };

        this.cdr.markForCheck();
      });

    // When City changes
    this.suburbForm
      .get('cityId')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((cityId) => {
        if (this.isPatching) return;

        if (cityId) {
          this.postalCodePayload = {
            include: { area: { orderBy: { code: 'asc' } } },
            sortBy: '',
            filters: { cityId }
          };
        } else {
          this.postalCodePayload = {
            include: { area: { orderBy: { code: 'asc' } } },
            sortBy: ''
          };
        }

        this.suburbForm.get('postalCode')?.setValue([]);
        this.selectedPostalCodes = [];

        this.cdr.markForCheck();
      });
  }

  postalCodeResponseTransform = (res: any): any[] => {
    const list = res?.data?.data || res?.data || [];
    if (!Array.isArray(list)) return [];
    if (list.length > 0 && Array.isArray(list[0]?.area)) {
      const areas = list.flatMap((pc: any) => pc?.area || []);
      return areas
        .filter((a: any) => !!a?.id)
        .sort((a: any, b: any) => (a.code || '').localeCompare(b.code || ''));
    }
    return list.sort((a: any, b: any) => (a.code || '').localeCompare(b.code || ''));
  };

  postalCodeCustomSearchFilter = (searchTerm: string) => ({
    area: {
      some: {
        code: {
          contains: searchTerm
        }
      }
    }
  });

  postalCodeClientFilter = (option: any, searchTerm: string): boolean => {
    if (!searchTerm) return true;
    return (option?.code || '').toLowerCase().includes(searchTerm.toLowerCase());
  };

  onCountrySelect(item: any): void {
    this.selectedCountryOption = item;
  }

  onStateSelect(item: any): void {
    this.selectedStateOption = item;
  }

  onCitySelect(item: any): void {
    this.selectedCityOption = item;
  }

  onPostalCodeSelect(items: any[]): void {
    this.selectedPostalCodes = items || [];
  }

  onCodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input) {
      const upper = input.value.toUpperCase();
      this.suburbForm.get('code')?.setValue(upper, { emitEvent: false });
    }
  }

  hasError(controlName: string, errorName?: string): boolean {
    const control = this.suburbForm.get(controlName);
    if (!control || (!control.touched && !control.dirty)) return false;
    return errorName ? control.hasError(errorName) : control.invalid;
  }

  onSubmit(): void {
    if (this.suburbForm.invalid) {
      this.suburbForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.fillAllFields', 'Please fill all fields.')
      );
      return;
    }

    this.loading = true;
    this.cdr.markForCheck();

    const raw = this.suburbForm.getRawValue();
    const payload = {
      countryId: raw.countryId,
      stateId: raw.stateId,
      cityId: raw.cityId,
      postalCode: Array.isArray(raw.postalCode) ? raw.postalCode : [],
      code: (raw.code || '').trim().toUpperCase(),
      name: (raw.name || '').trim()
    };

    if (this.suburbId) {
      this.geoService.updateSuburb(this.suburbId, payload).subscribe({
        next: (res: any) => {
          this.loading = false;
          this.utilityService.showSuccess(
            res?.message ||
            this.t('errorMessages.suburbUpdatedSuccessfully', 'Suburb updated successfully.')
          );
          this.navigateToReturnUrl();
        },
        error: (err: any) => {
          this.loading = false;
          this.utilityService.showError(
            err?.error?.message || 'Failed to update suburb'
          );
          this.cdr.markForCheck();
        }
      });
    } else {
      this.geoService.addSuburb(payload).subscribe({
        next: (res: any) => {
          this.loading = false;
          this.utilityService.showSuccess(
            res?.message ||
            this.t('errorMessages.suburbAddedSuccessfully', 'Suburb added successfully.')
          );
          this.navigateToReturnUrl();
        },
        error: (err: any) => {
          this.loading = false;
          this.utilityService.showError(
            err?.error?.message || 'Failed to add suburb'
          );
          this.cdr.markForCheck();
        }
      });
    }
  }

  onReset(): void {
    if (this.isReadOnly) return;
    this.suburbForm.reset({
      countryId: null,
      stateId: null,
      cityId: null,
      postalCode: [],
      code: '',
      name: ''
    });
    this.selectedCountryOption = null;
    this.selectedStateOption = null;
    this.selectedCityOption = null;
    this.selectedPostalCodes = [];
    this.statePayload = { sortBy: 'nameCode', sortOrder: 'asc' };
    this.cityPayload = { sortBy: 'name', sortOrder: 'asc' };
    this.postalCodePayload = {
      include: { area: { orderBy: { code: 'asc' } } },
      sortBy: ''
    };
    this.cdr.markForCheck();
  }

  onCancel(): void {
    this.navigateToReturnUrl();
  }

  private navigateToReturnUrl(): void {
    if (this.returnUrl) {
      this.router.navigateByUrl(this.returnUrl);
    } else {
      this.router.navigate(['/operations/geo/suburb']);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
