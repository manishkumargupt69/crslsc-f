import { CommonModule, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { NotificationService, TranslatePipe, TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  FormFieldComponent,
  FormShellComponent,
  PhoneInputComponent,
  createMasterFormState,
} from '@/shared';
import {
  BranchItem,
  BranchStatusLookupItem,
  BranchTypeLookupItem,
  CountryLookupItem,
  CreateBranchPayload,
  OfferedServiceLookupItem,
  UserManagerLookupItem,
  ZoneLookupItem,
} from '../branches.models';
import {
  BranchService,
  CityLookupItem,
  PostalCodeLookupItem,
  StateLookupItem,
} from '../branches.service';

/**
 * Enterprise Static Form Component for Branch Master.
 * Built directly against TMS branch-form architecture:
 * - Wrapped in <app-form-shell> & <app-form-field> per AGENTS.md Section 3
 * - 4 Structured sections: Basic Info, Address Info, Geographical Info, Contact Info
 * - Signal-First reactivity & OnPush change detection
 * - Robust cascading lookups (State -> City -> Postal Code)
 * - Parameterized route support (/masters/branches/form/:id)
 */
@Component({
  selector: 'app-branches-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    MultiSelectModule,
    DatePickerModule,
    TooltipModule,
    TranslatePipe,
    PhoneInputComponent,
  ],
  templateUrl: './branches-form.component.html',
  styleUrl: './branches-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BranchesFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly branchService = inject(BranchService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translationService = inject(TranslationService);

  readonly state = createMasterFormState();
  readonly mode = this.state.mode;
  readonly isSubmitting = this.state.isSubmitting;
  readonly isReadOnly = this.state.isReadOnly;

  readonly returnUrl = signal<string>('/masters/branches');
  readonly currentBranchId = signal<string | null>(null);
  readonly isDetailLoading = signal<boolean>(false);
  readonly hasDetailLoadError = signal<boolean>(false);
  private lastLookedUpAddress = '';

  // ── Lookups ────────────────────────────────────────────────────────────────
  readonly branchStatuses = signal<BranchStatusLookupItem[]>([]);
  readonly branchTypes = signal<BranchTypeLookupItem[]>([]);
  readonly branchManagers = signal<UserManagerLookupItem[]>([]);
  readonly offeredServices = signal<OfferedServiceLookupItem[]>([]);
  readonly states = signal<StateLookupItem[]>([]);
  readonly cities = signal<CityLookupItem[]>([]);
  readonly postalCodes = signal<PostalCodeLookupItem[]>([]);
  readonly zones = signal<ZoneLookupItem[]>([]);
  readonly countries = signal<CountryLookupItem[]>([]);

  readonly loadingCities = signal<boolean>(false);
  readonly loadingPostalCodes = signal<boolean>(false);

  // ── Reactive Form ──────────────────────────────────────────────────────────
  form!: FormGroup;

  readonly pageTitle = computed(() =>
    this.translationService.translate('label.branch', 'Branch Master'),
  );

  ngOnInit(): void {
    this.initForm();
    this.loadInitialLookups();
    this.setupCascadingLookups();
    this.readNavigationState();
  }

  private initForm(): void {
    // TMS exact RFC-compliant email regex
    const emailPattern = '^(?![.])[a-zA-Z0-9._%+-]+(?<![.])@[a-zA-Z0-9-]+(\\.[a-zA-Z0-9-]+)*\\.[a-zA-Z]{2,}$';

    this.form = this.fb.group({
      // 1. Basic Information
      branchCode: ['', [Validators.required, Validators.maxLength(50)]],
      branchName: ['', [Validators.required, Validators.maxLength(150)]],
      branchStatusId: ['', Validators.required],
      branchTypes: [[], Validators.required],
      branchOpenDate: [null as Date | null, Validators.required],
      branchManagerId: ['', Validators.required],
      offeredService: [[] as string[]],

      // 2. Address Information
      branchAddress1: ['', [Validators.required, Validators.maxLength(250)]],
      branchAddress2: ['', [Validators.maxLength(250)]],
      stateId: ['', Validators.required],
      cityId: ['', Validators.required],
      postalCodeId: ['', Validators.required],

      // 3. Geographical Information
      latitude: [null as number | null],
      longitude: [null as number | null],
      zoneId: [''],

      // 4. Contact Information
      contactPerson: ['', [Validators.required, Validators.pattern('^[A-Za-z\\s]+$')]],
      contactPhone: ['', [Validators.required]],
      contactEmail: ['', [Validators.required, Validators.pattern(emailPattern)]],
      countryId: [''],
    });
  }

  private loadInitialLookups(): void {
    this.branchService.getBranchStatuses().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.branchStatuses.set(data || []),
    });

    this.branchService.getBranchTypes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.branchTypes.set(data || []),
    });

    this.branchService.getBranchManagers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.branchManagers.set(data || []),
    });

    this.branchService.getOfferedServices().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.offeredServices.set(data || []),
    });

    this.branchService.getStates().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.states.set(data || []),
    });

    this.branchService.getZones().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.zones.set(data || []),
    });

    this.branchService.getCountries().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.countries.set(data || []),
    });
  }

  private setupCascadingLookups(): void {
    // State change -> Load cities
    this.form
      .get('stateId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stateId) => {
        this.form.get('cityId')?.setValue('', { emitEvent: false });
        this.form.get('postalCodeId')?.setValue('', { emitEvent: false });
        this.cities.set([]);
        this.postalCodes.set([]);

        if (stateId) {
          this.loadingCities.set(true);
          this.branchService
            .getCities(stateId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (cities) => {
                this.loadingCities.set(false);
                this.cities.set(cities || []);
              },
              error: () => this.loadingCities.set(false),
            });
        }
      });

    // City change -> Load postal codes
    this.form
      .get('cityId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cityId) => {
        this.form.get('postalCodeId')?.setValue('', { emitEvent: false });
        this.postalCodes.set([]);

        if (cityId) {
          this.loadingPostalCodes.set(true);
          this.branchService
            .getPostalCodes(cityId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (postals) => {
                this.loadingPostalCodes.set(false);
                this.postalCodes.set(postals || []);
              },
              error: () => this.loadingPostalCodes.set(false),
            });
        }
      });
  }

  private readNavigationState(): void {
    const navState = (typeof window !== 'undefined' ? history.state : null) || {};
    const info = (navState.info || {}) as any;

    const returnUrl =
      navState.returnUrl ||
      info.returnUrl ||
      ROUTE_ENDPOINTS.MASTERS.GLOBAL.BRANCH.LIST;
    this.returnUrl.set(returnUrl);

    const queryMode = this.route.snapshot.queryParamMap.get('mode');
    const routeMode = this.route.snapshot.data?.['mode'];
    const initVal = navState.initialValue || info.initialValue || navState.row || info.row;
    const target = Array.isArray(initVal) ? initVal[0] : initVal;

    const id = this.route.snapshot.paramMap.get('id') || this.route.snapshot.params?.['id'] || target?.id;
    if (id) {
      this.currentBranchId.set(id);
    }

    const mode =
      queryMode ||
      routeMode ||
      navState.mode ||
      info.mode ||
      (navState.viewOnly || info.viewOnly ? 'view' : id ? 'edit' : 'add');
    this.mode.set(mode as any);

    if (target && typeof target === 'object' && Object.keys(target).length > 0) {
      this.patchFormValues(target);
    }

    if (id) {
      this.isDetailLoading.set(true);
      this.hasDetailLoadError.set(false);
      this.form.disable();

      this.branchService
        .getBranchById(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res: any) => {
            this.isDetailLoading.set(false);
            this.hasDetailLoadError.set(false);
            const data = res?.data?.data || res?.data || res;
            if (data && typeof data === 'object') {
              this.patchFormValues(data);
              if (!this.isReadOnly()) {
                this.form.enable();
              }
            }
          },
          error: () => {
            this.isDetailLoading.set(false);
            this.hasDetailLoadError.set(true);
            this.form.disable();
            this.notificationService.error('errorMessages.serverError');
          },
        });
    } else if (target && typeof target === 'object' && Object.keys(target).length > 0) {
      this.patchFormValues(target);
    }
  }

  onAddressBlur(): void {
    const addr = (this.form.get('branchAddress1')?.value || '').trim();
    if (!addr || addr === this.lastLookedUpAddress) {
      return;
    }
    this.lastLookedUpAddress = addr;
    this.branchService
      .getLocationCoordinates(addr)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (coords) => {
          if (coords && coords.latitude !== undefined && coords.longitude !== undefined) {
            this.form.patchValue(
              {
                latitude: coords.latitude,
                longitude: coords.longitude,
              },
              { emitEvent: false },
            );
          }
        },
        error: () => {
          // Geolocation failure does not block manual coordinate entry
        },
      });
  }

  patchFormValues(rawData: any): void {
    const data = rawData?.data?.data || rawData?.data || rawData;
    const branch: BranchItem = Array.isArray(data) ? data[0] : data;
    if (!branch) return;

    if (branch.id) {
      this.currentBranchId.set(branch.id);
    }

    // Map branch types array to array of string IDs
    const branchTypesArray = Array.isArray(branch.branchTypes)
      ? branch.branchTypes
          .map((item: any) => item?.branchTypeId || item?.typeId || item?.type?.id || item?.id || item)
          .filter(Boolean)
      : [];

    // Map offered services array to array of string IDs
    const offeredServiceArray = Array.isArray(branch.offeredService)
      ? branch.offeredService
          .map((item: any) => item?.serviceId || item?.itemServiceId || item?.service?.id || item?.id || item)
          .filter(Boolean)
      : [];

    // Parse open date
    let branchOpenDate: Date | null = null;
    if (branch.branchOpenDate) {
      const d = new Date(branch.branchOpenDate);
      if (!isNaN(d.getTime())) {
        branchOpenDate = d;
      }
    }

    const stateId = branch.stateId || branch.state?.id || '';
    const cityId = branch.cityId || branch.city?.id || '';
    const postalCodeId = branch.postalCodeId || branch.postalCode?.id || '';

    // Preload cascaded cities and postal codes
    if (stateId) {
      this.loadingCities.set(true);
      this.branchService.getCities(stateId).subscribe({
        next: (cities) => {
          this.loadingCities.set(false);
          this.cities.set(cities || []);
          if (cityId) {
            this.loadingPostalCodes.set(true);
            this.branchService.getPostalCodes(cityId).subscribe({
              next: (postals) => {
                this.loadingPostalCodes.set(false);
                this.postalCodes.set(postals || []);
              },
              error: () => this.loadingPostalCodes.set(false),
            });
          }
        },
        error: () => this.loadingCities.set(false),
      });
    }

    this.form.patchValue(
      {
        branchCode: branch.branchCode || '',
        branchName: branch.branchName || '',
        branchStatusId: branch.branchStatusId || branch.branchStatus?.id || '',
        branchTypes: branchTypesArray,
        branchOpenDate,
        branchManagerId: branch.branchManagerId || branch.branchManager?.id || '',
        offeredService: offeredServiceArray,
        branchAddress1: branch.branchAddress1 || '',
        branchAddress2: branch.branchAddress2 || '',
        stateId,
        cityId,
        postalCodeId,
        latitude: branch.latitude ?? null,
        longitude: branch.longitude ?? null,
        zoneId: branch.zoneId || branch.zone?.id || '',
        contactPerson: branch.contactPerson || '',
        contactPhone: branch.contactPhone || (branch as any).phone || '',
        contactEmail: branch.contactEmail || (branch as any).email || '',
        countryId: branch.countryId || branch.country?.id || '',
      },
      { emitEvent: false },
    );

    if (this.isReadOnly()) {
      this.form.disable();
    }
  }

  onSave(exitAfterSave: boolean): void {
    if (this.hasDetailLoadError()) {
      this.notificationService.error('errorMessages.serverError');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notificationService.warning('errorMessages.fillRequiredFields');
      return;
    }

    this.isSubmitting.set(true);
    const raw = this.form.getRawValue();

    const branchTypesPayload = Array.isArray(raw.branchTypes)
      ? raw.branchTypes.map((id: string) => ({ typeId: id }))
      : [];

    const offeredServicePayload = Array.isArray(raw.offeredService)
      ? raw.offeredService.map((id: string) => ({ serviceId: id }))
      : [];

    let openDateStr = '';
    if (raw.branchOpenDate instanceof Date) {
      openDateStr = raw.branchOpenDate.toISOString();
    } else if (raw.branchOpenDate) {
      openDateStr = String(raw.branchOpenDate);
    }

    const payload: CreateBranchPayload = {
      branchCode: (raw.branchCode || '').trim().toUpperCase(),
      branchName: (raw.branchName || '').trim(),
      branchStatusId: raw.branchStatusId,
      branchTypes: branchTypesPayload,
      branchOpenDate: openDateStr,
      branchManagerId: raw.branchManagerId,
      offeredService: offeredServicePayload.length > 0 ? offeredServicePayload : undefined,
      branchAddress1: (raw.branchAddress1 || '').trim(),
      branchAddress2: raw.branchAddress2 ? raw.branchAddress2.trim() : undefined,
      stateId: raw.stateId,
      cityId: raw.cityId,
      postalCodeId: raw.postalCodeId,
      latitude: raw.latitude !== null && raw.latitude !== undefined ? Number(raw.latitude) : null,
      longitude: raw.longitude !== null && raw.longitude !== undefined ? Number(raw.longitude) : null,
      zoneId: raw.zoneId || null,
      contactPerson: (raw.contactPerson || '').trim(),
      contactPhone: String(raw.contactPhone || '').trim(),
      contactEmail: (raw.contactEmail || '').trim(),
      countryId: raw.countryId || null,
    };

    const branchId = this.currentBranchId();

    if (branchId) {
      this.branchService
        .updateBranch(branchId, { ...payload, id: branchId })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.isSubmitting.set(false);
            this.notificationService.success('common.updateSuccess');
            if (exitAfterSave) {
              void this.router.navigateByUrl(this.returnUrl());
            }
          },
          error: (err: any) => {
            this.isSubmitting.set(false);
            const msg = err?.error?.message || 'Failed to update branch';
            this.notificationService.error(msg);
          },
        });
    } else {
      this.branchService
        .createBranch(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            this.notificationService.success('common.saveSuccess');
            if (exitAfterSave) {
              void this.router.navigateByUrl(this.returnUrl());
            } else if (res?.data?.id) {
              this.currentBranchId.set(res.data.id);
              this.mode.set('edit');
            }
          },
          error: (err: any) => {
            this.isSubmitting.set(false);
            const msg = err?.error?.message || 'Failed to create branch';
            this.notificationService.error(msg);
          },
        });
    }
  }

  onReset(): void {
    if (this.currentBranchId()) {
      this.readNavigationState();
    } else {
      this.form.reset();
      this.cities.set([]);
      this.postalCodes.set([]);
      this.lastLookedUpAddress = '';
    }
    this.notificationService.info('common.resetSuccess');
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
