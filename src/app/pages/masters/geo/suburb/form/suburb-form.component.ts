import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { MessageService } from 'primeng/api';
import { FormShellComponent } from '@/shared/components/form-shell/form-shell.component';
import { FormFieldComponent } from '@/shared/components/form-field/form-field.component';
import { TranslationService, TranslatePipe } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { GeoMastersService } from '../../../geo-masters.service';

@Component({
  selector: 'app-suburb-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    SelectModule,
    MultiSelectModule,
    FormShellComponent,
    FormFieldComponent,
    TranslatePipe,
  ],
  templateUrl: './suburb-form.component.html',
  styleUrl: './suburb-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuburbFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly translationService = inject(TranslationService);
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = signal<'add' | 'edit' | 'view'>('add');
  readonly isSubmitting = signal<boolean>(false);
  readonly recordId = signal<string | null>(null);
  readonly returnUrl = signal<string>(ROUTE_ENDPOINTS.MASTERS.GEO.SUBURB.LIST);
  readonly pageTitle = signal<string>('label.suburb');

  readonly countryOptions = signal<{ label: string; value: any }[]>([]);
  readonly stateOptions = signal<{ label: string; value: any }[]>([]);
  readonly cityOptions = signal<{ label: string; value: any }[]>([]);
  readonly postalCodeOptions = signal<{ label: string; value: any; code: string }[]>([]);
  readonly isPostalCodesLoading = signal<boolean>(false);

  private isPatchingDetail = false;

  readonly form: FormGroup = this.fb.group({
    countryId: ['', [Validators.required]],
    stateId: ['', [Validators.required]],
    cityId: ['', [Validators.required]],
    postalCode: [[], [Validators.required]],
    code: ['', [Validators.required, Validators.pattern('^[A-Z]{2}$')]],
    name: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.extractNavigationState();
    this.loadCountries();
    this.setupCascades();

    if (this.recordId()) {
      this.loadRecordDetails(this.recordId()!);
    }
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const info = (nav?.extras?.info ?? nav?.extras?.state?.['info'] ?? (typeof window !== 'undefined' ? window.history.state?.['info'] : null)) as any;
    const routeId = this.route.snapshot.paramMap.get('id');

    if (info?.id) {
      this.recordId.set(String(info.id));
    } else if (routeId) {
      this.recordId.set(routeId);
    }

    if (info?.returnUrl) {
      this.returnUrl.set(info.returnUrl);
    }

    if (info?.viewOnly || info?.mode === 'view' || this.route.snapshot.queryParams['mode'] === 'view') {
      this.mode.set('view');
    } else if (this.recordId()) {
      this.mode.set('edit');
    } else {
      this.mode.set('add');
    }
  }

  private loadCountries(): void {
    this.geoMastersService
      .searchCountries({ page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const opts = items.map((c: any) => ({
            label: c.nameCode || `${c.name} (${c.code})` || c.name || c.code || String(c.id),
            value: c.id,
          }));
          this.countryOptions.set(opts);
        },
        error: () => {
          this.countryOptions.set([]);
        },
      });
  }

  private setupCascades(): void {
    // Country change -> resets state, city, postal codes
    this.form.controls['countryId'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((countryId) => {
        if (this.isPatchingDetail) return;
        this.form.controls['stateId'].setValue('');
        this.form.controls['cityId'].setValue('');
        this.form.controls['postalCode'].setValue([]);
        this.stateOptions.set([]);
        this.cityOptions.set([]);
        this.postalCodeOptions.set([]);

        if (countryId) {
          this.loadStates(countryId);
        }
      });

    // State change -> resets city, postal codes
    this.form.controls['stateId'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stateId) => {
        if (this.isPatchingDetail) return;
        this.form.controls['cityId'].setValue('');
        this.form.controls['postalCode'].setValue([]);
        this.cityOptions.set([]);
        this.postalCodeOptions.set([]);

        if (stateId) {
          this.loadCities(stateId);
        }
      });

    // City change -> resets postal codes
    this.form.controls['cityId'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cityId) => {
        if (this.isPatchingDetail) return;
        this.form.controls['postalCode'].setValue([]);
        this.postalCodeOptions.set([]);

        if (cityId) {
          this.loadPostalCodeAreas(cityId);
        }
      });
  }

  private loadStates(countryId: string | number, preselected?: any): void {
    if (!countryId) {
      this.stateOptions.set([]);
      return;
    }

    this.geoMastersService
      .searchStates(countryId, { page: 1, limit: 1000, sortBy: 'nameCode', sortOrder: 'asc' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const opts = items.map((s: any) => ({
            label: s.nameCode || `${s.name} (${s.code})` || s.name || s.code || String(s.id),
            value: s.id,
          }));

          if (preselected) {
            const pid = typeof preselected === 'object' ? preselected.id : preselected;
            if (pid && !opts.some((o: any) => o.value === pid)) {
              opts.unshift({
                label: typeof preselected === 'object' ? (preselected.nameCode || preselected.name || String(pid)) : String(pid),
                value: pid,
              });
            }
          }

          this.stateOptions.set(opts);
        },
        error: () => {
          this.stateOptions.set([]);
        },
      });
  }

  private loadCities(stateId: string | number, preselected?: any): void {
    if (!stateId) {
      this.cityOptions.set([]);
      return;
    }

    this.geoMastersService
      .searchCities(stateId, { page: 1, limit: 1000, sortBy: 'name', sortOrder: 'asc' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const opts = items.map((c: any) => ({
            label: c.name || c.nameCode || `${c.name} (${c.code})` || String(c.id),
            value: c.id,
          }));

          if (preselected) {
            const pid = typeof preselected === 'object' ? preselected.id : preselected;
            if (pid && !opts.some((o: any) => o.value === pid)) {
              opts.unshift({
                label: typeof preselected === 'object' ? (preselected.name || preselected.nameCode || String(pid)) : String(pid),
                value: pid,
              });
            }
          }

          this.cityOptions.set(opts);
        },
        error: () => {
          this.cityOptions.set([]);
        },
      });
  }

  private loadPostalCodeAreas(cityId: string | number, preselectedAreas?: any[]): void {
    if (!cityId) {
      this.postalCodeOptions.set([]);
      return;
    }

    this.isPostalCodesLoading.set(true);
    this.geoMastersService
      .searchPostalCodes(cityId, { page: 1, limit: 1000 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const postalCodeList = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];

          // Flatten area records from postal code parents
          const flattenedAreas: { label: string; value: any; code: string }[] = [];
          const seenIds = new Set<string>();

          for (const pc of postalCodeList) {
            const areas = Array.isArray(pc.area) ? pc.area : [];
            for (const a of areas) {
              const areaId = a.id || a.postalCodeAreaId;
              if (areaId && !seenIds.has(String(areaId))) {
                seenIds.add(String(areaId));
                const code = a.code || pc.code || '';
                const name = a.name || '';
                const displayLabel = code && name ? `${code} - ${name}` : code || name || String(areaId);
                flattenedAreas.push({
                  label: displayLabel,
                  value: areaId,
                  code,
                });
              }
            }
          }

          // Merge preselected areas if any were passed from detail
          if (preselectedAreas && preselectedAreas.length > 0) {
            for (const p of preselectedAreas) {
              const areaObj = p.postalCodeArea || p;
              const areaId = p.postalCodeAreaId || areaObj?.id || p.id;
              if (areaId && !seenIds.has(String(areaId))) {
                seenIds.add(String(areaId));
                const code = areaObj?.code || p.code || '';
                const name = areaObj?.name || p.name || '';
                const displayLabel = code && name ? `${code} - ${name}` : code || name || String(areaId);
                flattenedAreas.unshift({
                  label: displayLabel,
                  value: areaId,
                  code,
                });
              }
            }
          }

          // Sort by code ascending
          flattenedAreas.sort((a, b) => a.code.localeCompare(b.code));

          this.postalCodeOptions.set(flattenedAreas);
          this.isPostalCodesLoading.set(false);
        },
        error: () => {
          this.postalCodeOptions.set([]);
          this.isPostalCodesLoading.set(false);
        },
      });
  }

  private loadRecordDetails(id: string): void {
    this.isSubmitting.set(true);
    this.isPatchingDetail = true;

    this.geoMastersService
      .getById('suburb', id, {
        include: {
          country: true,
          state: true,
          city: true,
          postalCode: { include: { postalCodeArea: true } },
        },
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const detail = res?.data?.data ?? res?.data ?? res;
          if (detail) {
            const countryId = detail.countryId || detail.country?.id || '';
            const stateId = detail.stateId || detail.state?.id || '';
            const cityId = detail.cityId || detail.city?.id || '';

            // Extract area IDs from postalCode relationships
            const rawPostalCodes = Array.isArray(detail.postalCode) ? detail.postalCode : [];
            const selectedAreaIds = rawPostalCodes
              .map((p: any) => p.postalCodeAreaId || p.postalCodeArea?.id || p.id)
              .filter(Boolean);

            // Prepend country option if missing
            if (countryId && !this.countryOptions().some((o) => o.value === countryId)) {
              const countryLabel = detail.country?.nameCode || detail.country?.name || String(countryId);
              this.countryOptions.update((prev) => [{ label: countryLabel, value: countryId }, ...prev]);
            }

            this.form.patchValue({
              countryId,
              stateId,
              cityId,
              postalCode: selectedAreaIds,
              code: detail.code || '',
              name: detail.name || '',
            });

            if (countryId) {
              this.loadStates(countryId, detail.state);
            }
            if (stateId) {
              this.loadCities(stateId, detail.city);
            }
            if (cityId) {
              this.loadPostalCodeAreas(cityId, rawPostalCodes);
            }

            if (this.mode() === 'view') {
              this.form.disable();
            }
          }
          this.isPatchingDetail = false;
          this.isSubmitting.set(false);
        },
        error: (err: any) => {
          this.isPatchingDetail = false;
          this.isSubmitting.set(false);
          const msg = err?.error?.message || this.translationService.translate('errorMessages.serverError', 'Failed to load details');
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: msg,
          });
        },
      });
  }

  onSave(): void {
    this.submitForm();
  }

  onSaveAndExit(): void {
    this.submitForm();
  }

  private submitForm(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.fillAllFields', 'Please fill all required fields'),
      });
      return;
    }

    const val = this.form.getRawValue();
    const payload = {
      countryId: val.countryId,
      stateId: val.stateId,
      cityId: val.cityId,
      postalCode: Array.isArray(val.postalCode) ? val.postalCode : [val.postalCode].filter(Boolean),
      code: (val.code || '').trim().toUpperCase(),
      name: (val.name || '').trim(),
    };

    this.isSubmitting.set(true);
    const id = this.recordId();

    const request$ = id && this.mode() === 'edit'
      ? this.geoMastersService.update('suburb', id, payload)
      : this.geoMastersService.add('suburb', payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: any) => {
        this.isSubmitting.set(false);
        const msg = res?.message || this.translationService.translate(
          id ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
          'Operation successful'
        );
        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: msg,
        });
        this.router.navigateByUrl(this.returnUrl());
      },
      error: (err: any) => {
        this.isSubmitting.set(false);
        const msg = err?.error?.message || this.translationService.translate('errorMessages.serverError', 'Submission failed');
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: msg,
        });
      },
    });
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl());
  }

  onReset(): void {
    if (this.mode() !== 'view') {
      this.form.reset({
        countryId: '',
        stateId: '',
        cityId: '',
        postalCode: [],
        code: '',
        name: '',
      });
      this.stateOptions.set([]);
      this.cityOptions.set([]);
      this.postalCodeOptions.set([]);
    }
  }
}
