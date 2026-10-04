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
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { FormFieldComponent, FormShellComponent } from '@/shared';
import { GeoMastersService } from '@pages/masters/geo-masters.service';

@Component({
  selector: 'app-country-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    InputTextModule,
    InputNumberModule,
    TranslatePipe,
  ],
  templateUrl: './country-form.component.html',
  styleUrl: './country-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = signal<FormNavigationMode>('add');
  readonly isReadOnly = computed(() => this.mode() === 'view');
  readonly returnUrl = signal<string>('/masters/geo/country');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly form: FormGroup = this.fb.group({
    code: ['', [Validators.required, Validators.pattern('^[A-Z]{2}$')]],
    name: ['', [Validators.required]],
    currency: ['', [Validators.required, Validators.pattern('^[A-Z]{3}$')]],
    callingCode: ['', [Validators.required, Validators.pattern('^\\+\\d{1,3}$')]],
    maxMobileLength: [
      null,
      [Validators.required, Validators.min(7), Validators.max(15), Validators.pattern('^(?:[7-9]|1[0-5])$')],
    ],
    continent: ['', [Validators.required]],
    timezone: ['', [Validators.required]],
  });

  readonly pageTitle = computed(() => 'label.country');

  ngOnInit(): void {
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    if (this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !this.form.dirty;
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
      .getById('country', id)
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
          console.error('[CountryForm] Failed to fetch record by ID:', err);
        },
      });
  }

  private patchFormValues(val: any): void {
    this.form.patchValue({
      code: val.code || '',
      name: val.name || '',
      currency: val.currency || '',
      callingCode: val.callingCode || '',
      maxMobileLength: val.maxMobileLength !== undefined && val.maxMobileLength !== null ? Number(val.maxMobileLength) : null,
      continent: val.continent || '',
      timezone: val.timezone || '',
    });
  }

  private preparePayload(): Record<string, any> {
    const raw = this.form.getRawValue();
    const nameStr = (raw.name || '').trim();
    const continentStr = (raw.continent || '').trim();

    return {
      code: (raw.code || '').trim().toUpperCase(),
      name: nameStr ? nameStr.charAt(0).toUpperCase() + nameStr.slice(1) : '',
      currency: (raw.currency || '').trim().toUpperCase(),
      callingCode: (raw.callingCode || '').trim(),
      maxMobileLength: Number(raw.maxMobileLength),
      continent: continentStr ? continentStr.charAt(0).toUpperCase() + continentStr.slice(1) : '',
      timezone: (raw.timezone || '').trim(),
    };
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
      ? this.geoMastersService.update('country', this.itemId()!, payload)
      : this.geoMastersService.add('country', payload);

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
