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
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { FormFieldComponent, FormShellComponent } from '@/shared';
import { GeoMastersService } from '@pages/masters/geo-masters.service';

@Component({
  selector: 'app-city-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    TranslatePipe,
  ],
  templateUrl: './city-form.component.html',
  styleUrl: './city-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CityFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = signal<FormNavigationMode>('add');
  readonly isReadOnly = computed(() => this.mode() === 'view');
  readonly returnUrl = signal<string>('/masters/geo/city');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly countryOptions = signal<{ label: string; value: any }[]>([]);
  readonly stateOptions = signal<{ label: string; value: any }[]>([]);

  readonly form: FormGroup = this.fb.group({
    countryId: [null, [Validators.required]],
    stateId: [null, [Validators.required]],
    name: ['', [Validators.required]],
    latitude: [null, [Validators.min(0), Validators.pattern('^\\d*(\\.\\d+)?$')]],
    longitude: [null, [Validators.min(0), Validators.pattern('^\\d*(\\.\\d+)?$')]],
  });

  readonly pageTitle = computed(() => 'label.city');

  ngOnInit(): void {
    this.loadCountries();
    this.setupCountryChange();
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    if (this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !this.form.dirty;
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
            label: c.nameCode || `${c.name} (${c.code})` || c.name || c.code,
            value: c.id,
          }));
          this.countryOptions.set(opts);
          this.ensureCountryOption();
        },
        error: () => {
          this.countryOptions.set([]);
        },
      });
  }

  private loadStates(countryId: string | number, preselectedStateId?: string | number): void {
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
            label: s.nameCode || `${s.name} (${s.code})` || s.name || s.code,
            value: s.id,
          }));
          this.stateOptions.set(opts);
          if (preselectedStateId) {
            this.form.get('stateId')?.patchValue(preselectedStateId, { emitEvent: false });
          }
          this.ensureStateOption();
        },
        error: () => {
          this.stateOptions.set([]);
        },
      });
  }

  private setupCountryChange(): void {
    this.form
      .get('countryId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((countryId) => {
        this.form.get('stateId')?.reset(null, { emitEvent: false });
        if (countryId) {
          this.loadStates(countryId);
        } else {
          this.stateOptions.set([]);
        }
      });
  }

  private ensureCountryOption(): void {
    const currentVal = this.form.get('countryId')?.value;
    if (currentVal && !this.countryOptions().some((o) => String(o.value) === String(currentVal))) {
      this.countryOptions.update((prev) => [
        { label: String(currentVal), value: currentVal },
        ...prev,
      ]);
    }
  }

  private ensureStateOption(): void {
    const currentVal = this.form.get('stateId')?.value;
    if (currentVal && !this.stateOptions().some((o) => String(o.value) === String(currentVal))) {
      this.stateOptions.update((prev) => [
        { label: String(currentVal), value: currentVal },
        ...prev,
      ]);
    }
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const rawNavInfo = nav?.extras?.info ?? nav?.extras?.state?.['info'] ?? nav?.extras?.state;
    const rawHistoryInfo = (typeof window !== 'undefined' ? window.history.state?.['info'] ?? window.history.state : null);
    const info = (rawNavInfo ?? rawHistoryInfo ?? {}) as any;

    const routeId = this.route.snapshot.paramMap.get('id');
    const queryMode = this.route.snapshot.queryParamMap.get('mode') as FormNavigationMode | null;

    if (queryMode === 'view' || info?.mode === 'view' || info?.viewOnly) {
      this.mode.set('view');
    } else if (queryMode === 'edit' || info?.mode === 'edit' || routeId) {
      this.mode.set('edit');
    } else {
      this.mode.set('add');
    }

    if (info?.returnUrl) {
      this.returnUrl.set(info.returnUrl);
    }

    const effectiveId = routeId ?? info?.id ?? info?.initialValue?.id ?? info?.initialValue?.code ?? null;
    if (effectiveId) {
      this.itemId.set(String(effectiveId));
    }

    if (info?.initialValue && Object.keys(info.initialValue).length > 0) {
      this.patchFormValues(info.initialValue);
    } else if (effectiveId) {
      this.fetchRecord(String(effectiveId));
    }

    if (this.mode() === 'view') {
      this.form.disable();
    }
  }

  private fetchRecord(id: string): void {
    this.geoMastersService
      .getById('city', id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const val = res?.data?.data || res?.data || res;
          if (val) {
            this.patchFormValues(val);
            if (this.mode() === 'view') {
              this.form.disable();
            }
          }
        },
        error: (err: any) => {
          console.error('[CityForm] Failed to fetch record by ID:', err);
        },
      });
  }

  private patchFormValues(val: any): void {
    const countryIdVal = val.countryId || val.country?.id || null;
    const stateIdVal = val.stateId || val.state?.id || null;

    this.form.patchValue(
      {
        countryId: countryIdVal,
        name: val.name || '',
        latitude: val.latitude !== undefined && val.latitude !== null ? Number(val.latitude) : null,
        longitude: val.longitude !== undefined && val.longitude !== null ? Number(val.longitude) : null,
      },
      { emitEvent: false },
    );

    this.ensureCountryOption();

    if (countryIdVal) {
      this.loadStates(countryIdVal, stateIdVal);
    }
  }

  private preparePayload(): Record<string, any> {
    const raw = this.form.getRawValue();
    const nameStr = (raw.name || '').trim();

    const payload: Record<string, any> = {
      countryId: raw.countryId,
      stateId: raw.stateId,
      name: nameStr ? nameStr.charAt(0).toUpperCase() + nameStr.slice(1) : '',
    };

    if (raw.latitude !== null && raw.latitude !== undefined && raw.latitude !== '') {
      payload['latitude'] = Number(raw.latitude);
    }
    if (raw.longitude !== null && raw.longitude !== undefined && raw.longitude !== '') {
      payload['longitude'] = Number(raw.longitude);
    }

    return payload;
  }

  onSave(): void {
    this.saveRecord({ exitOnComplete: false });
  }

  onSaveAndExit(): void {
    this.saveRecord({ exitOnComplete: true });
  }

  onCancel(): void {
    this.form.markAsPristine();
    void this.router.navigateByUrl(this.returnUrl());
  }

  onReset(): void {
    this.form.reset();
  }

  private saveRecord(options: { exitOnComplete: boolean }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const payload = this.preparePayload();
    const isEdit = this.mode() === 'edit' && !!this.itemId();

    const request$ = isEdit
      ? this.geoMastersService.update('city', this.itemId()!, payload)
      : this.geoMastersService.add('city', payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: any) => {
        this.isSubmitting.set(false);
        this.form.markAsPristine();

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail:
            res?.message ||
            this.translationService.translate(
              isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
            ),
        });

        if (options.exitOnComplete) {
          void this.router.navigateByUrl(this.returnUrl());
        } else {
          this.form.reset();
          this.form.markAsPristine();
        }
      },
      error: (err: any) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: err?.error?.message || this.translationService.translate('common.somethingWentWrong'),
        });
      },
    });
  }
}
