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
  selector: 'app-region-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    primeNgModules,
    LazyDropdownComponent,
    LazyMultiselectDropdownComponent
  ],
  templateUrl: './region-form.component.html',
  styleUrl: './region-form.component.scss'
})
export class RegionFormComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  readonly geoService = inject(GeoService);
  private utilityService = inject(UtilityService);
  private cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  regionForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  isReadOnly = false;
  loading = false;
  private returnUrl: string = '/operations/geo/region';
  regionId: string | null = null;
  private isPatching = false;
  private destroy$ = new Subject<void>();

  readonly geoTypePayload: any = {
    filters: { codeType: 'Geo' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };
  selectedGeoTypeOption: any = null;

  isGeoReady = true;

  // Geo Multi-select dropdown dynamic config
  geoEndpoint = '';
  geoPayload: any = {};
  geoOptionLabel = 'nameCode';
  geoOptionValue = 'id';
  geoLabelField = 'nameCode';
  selectedGeoOptions: any[] = [];

  constructor() {
    const currentNav = this.router.getCurrentNavigation();
    const info = (currentNav?.extras as any)?.info;
    if (info) {
      this.regionId = info.id || null;
      this.isReadOnly = !!info.viewOnly;
      if (info.returnUrl) {
        this.returnUrl = info.returnUrl;
      }
    }
    this.addEditType = this.regionId ? 'Update' : 'Save';
  }

  ngOnInit(): void {
    this.buildForm();
    this.setupGeoTypeListener();

    if (this.regionId) {
      if (this.isReadOnly) {
        this.regionForm.disable({ emitEvent: false });
      }
      this.loadRegionDetail(this.regionId);
    }
  }

  private buildForm(): void {
    this.regionForm = this.fb.group({
      code: ['', [Validators.required, Validators.pattern('^[A-Z]{2}$')]],
      name: ['', [Validators.required]],
      geoType: [null, [Validators.required]],
      geo: [[], [Validators.required]]
    });
  }

  private setupGeoTypeListener(): void {
    this.regionForm
      .get('geoType')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((geoType: string | null) => {
        if (this.isPatching) return;

        this.configureGeoDropdown(geoType);
        this.regionForm.get('geo')?.setValue([]);
        this.selectedGeoOptions = [];
        this.isGeoReady = false;
        this.cdr.markForCheck();
        setTimeout(() => {
          this.isGeoReady = true;
          this.cdr.markForCheck();
        }, 0);
      });
  }

  private configureGeoDropdown(geoType: string | null): void {
    const type = (geoType || '').trim().toLowerCase();

    switch (type) {
      case 'state':
        this.geoEndpoint = this.geoService.stateEndpoint;
        this.geoPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
        this.geoOptionLabel = 'nameCode';
        this.geoOptionValue = 'id';
        this.geoLabelField = 'nameCode';
        break;

      case 'city':
        this.geoEndpoint = this.geoService.cityEndpoint;
        this.geoPayload = { sortBy: 'name', sortOrder: 'asc' };
        this.geoOptionLabel = 'name';
        this.geoOptionValue = 'id';
        this.geoLabelField = 'name';
        break;

      case 'country':
        this.geoEndpoint = this.geoService.countryEndpoint;
        this.geoPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
        this.geoOptionLabel = 'nameCode';
        this.geoOptionValue = 'id';
        this.geoLabelField = 'nameCode';
        break;

      case 'shippoint':
      case 'ship point':
        this.geoEndpoint = this.geoService.shipPointEndpoint;
        this.geoPayload = { sortBy: 'nameCode', sortOrder: 'asc' };
        this.geoOptionLabel = 'nameCode';
        this.geoOptionValue = 'id';
        this.geoLabelField = 'nameCode';
        break;

      default:
        this.geoEndpoint = '';
        this.geoPayload = {};
        this.geoOptionLabel = 'nameCode';
        this.geoOptionValue = 'id';
        this.geoLabelField = 'nameCode';
        break;
    }
  }

  onGeoTypeSelect(item: any): void {
    this.selectedGeoTypeOption = item;
  }

  onGeoSelect(items: any[]): void {
    this.selectedGeoOptions = items || [];
  }

  onCodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input) {
      const upper = input.value.toUpperCase();
      this.regionForm.get('code')?.setValue(upper, { emitEvent: false });
    }
  }

  hasError(controlName: string, errorName?: string): boolean {
    const control = this.regionForm.get(controlName);
    if (!control || (!control.touched && !control.dirty)) return false;
    return errorName ? control.hasError(errorName) : control.invalid;
  }

  private loadRegionDetail(id: string): void {
    this.loading = true;
    this.cdr.markForCheck();

    const detailPayload = {
      include: {
        geo: {
          include: {
            state: { select: { id: true, nameCode: true } },
            city: { select: { id: true, name: true } },
            country: { select: { id: true, nameCode: true } },
            shipPoint: { select: { id: true, nameCode: true } }
          }
        }
      }
    };

    this.geoService.getRegionDetail(id, detailPayload).subscribe({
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
        console.error('Error fetching region details', err);
        this.utilityService.showError(
          err?.error?.message || err?.message || 'Failed to fetch region details'
        );
        this.cdr.markForCheck();
      }
    });
  }

  private patchFormWithDetail(detail: any): void {
    this.isPatching = true;

    const geoType = detail.geoType || null;
    this.selectedGeoTypeOption = geoType ? { codeValue: geoType } : null;
    this.configureGeoDropdown(geoType);

    const geoList = Array.isArray(detail.geo) ? detail.geo : [];
    const geoIds: string[] = [];
    const selectedOptions: any[] = [];
    const geoTypeLower = (geoType || '').toLowerCase();

    geoList.forEach((g: any) => {
      let id = '';
      let label = '';

      switch (geoTypeLower) {
        case 'state':
          id = g.stateId;
          label = g.state?.nameCode || '';
          if (id) {
            selectedOptions.push({ id, nameCode: label });
            geoIds.push(id);
          }
          break;

        case 'city':
          id = g.cityId;
          label = g.city?.name || '';
          if (id) {
            selectedOptions.push({ id, name: label });
            geoIds.push(id);
          }
          break;

        case 'country':
          id = g.countryId;
          label = g.country?.nameCode || '';
          if (id) {
            selectedOptions.push({ id, nameCode: label });
            geoIds.push(id);
          }
          break;

        case 'shippoint':
        case 'ship point':
          id = g.shipPointId;
          label = g.shipPoint?.nameCode || '';
          if (id) {
            selectedOptions.push({ id, nameCode: label });
            geoIds.push(id);
          }
          break;
      }
    });

    this.selectedGeoOptions = selectedOptions;

    this.regionForm.patchValue({
      code: detail.code || '',
      name: detail.name || '',
      geoType,
      geo: geoIds
    });

    if (this.isReadOnly) {
      this.regionForm.disable({ emitEvent: false });
    }

    this.isPatching = false;
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    if (this.regionForm.invalid) {
      this.regionForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.fillAllFields', 'Please fill all fields.')
      );
      return;
    }

    this.loading = true;
    this.cdr.markForCheck();

    const raw = this.regionForm.getRawValue();
    const payload = {
      code: (raw.code || '').trim().toUpperCase(),
      name: (raw.name || '').trim(),
      geoType: raw.geoType,
      geo: Array.isArray(raw.geo) ? raw.geo : []
    };

    if (this.regionId) {
      this.geoService.updateRegion(this.regionId, payload).subscribe({
        next: (res: any) => {
          this.loading = false;
          this.utilityService.showSuccess(
            res?.message ||
            this.t('errorMessages.regionUpdatedSuccessfully', 'Region updated successfully.')
          );
          this.navigateToReturnUrl();
        },
        error: (err: any) => {
          this.loading = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToUpdateRegion', 'Failed to update region')
          );
          this.cdr.markForCheck();
        }
      });
    } else {
      this.geoService.addRegion(payload).subscribe({
        next: (res: any) => {
          this.loading = false;
          this.utilityService.showSuccess(
            res?.message ||
            this.t('errorMessages.regionAddedSuccessfully', 'Region added successfully.')
          );
          this.navigateToReturnUrl();
        },
        error: (err: any) => {
          this.loading = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToAddRegion', 'Failed to add region')
          );
          this.cdr.markForCheck();
        }
      });
    }
  }

  onReset(): void {
    if (this.isReadOnly) return;
    this.regionForm.reset({
      code: '',
      name: '',
      geoType: null,
      geo: []
    });
    this.selectedGeoTypeOption = null;
    this.selectedGeoOptions = [];
    this.configureGeoDropdown(null);
    this.cdr.markForCheck();
  }

  onCancel(): void {
    this.navigateToReturnUrl();
  }

  private navigateToReturnUrl(): void {
    if (this.returnUrl) {
      this.router.navigateByUrl(this.returnUrl);
    } else {
      this.router.navigate(['/operations/geo/region']);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
