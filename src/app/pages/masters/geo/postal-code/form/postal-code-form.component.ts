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
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { FormFieldComponent, FormShellComponent } from '@/shared';
import { GeoMastersService } from '@pages/masters/geo-masters.service';

export interface AreaRow {
  id?: string;
  code: string;
  name: string;
}

@Component({
  selector: 'app-postal-code-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    InputTextModule,
    SelectModule,
    TableModule,
    ButtonModule,
    DialogModule,
    TranslatePipe,
  ],
  templateUrl: './postal-code-form.component.html',
  styleUrl: './postal-code-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostalCodeFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = signal<FormNavigationMode>('add');
  readonly isReadOnly = computed(() => this.mode() === 'view');
  readonly returnUrl = signal<string>('/masters/geo/postal-code');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly countryOptions = signal<{ label: string; value: any }[]>([]);
  readonly stateOptions = signal<{ label: string; value: any }[]>([]);
  readonly cityOptions = signal<{ label: string; value: any }[]>([]);

  // ── Area Row Modal Dialog State ───────────────────────────────────────────
  readonly showAreaRowDialog = signal<boolean>(false);
  readonly editingRowIndex = signal<number | null>(null);

  readonly areaRowForm: FormGroup = this.fb.group({
    code: ['', [Validators.required, Validators.pattern('^\\d{6}$')]],
    name: ['', [Validators.required]],
  });

  readonly form: FormGroup = this.fb.group({
    countryId: [null, [Validators.required]],
    stateId: [null, [Validators.required]],
    cityId: [null, [Validators.required]],
    area: this.fb.array([], [this.minArrayLengthValidator(1)]),
  });

  get areaArray(): FormArray {
    return this.form.get('area') as FormArray;
  }

  readonly areaRows = signal<AreaRow[]>([]);
  readonly pageTitle = computed(() => 'label.postalCode');

  ngOnInit(): void {
    this.loadCountries();
    this.setupCascading();
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    if (this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !this.form.dirty;
  }

  private minArrayLengthValidator(min: number) {
    return (control: AbstractControl) => {
      const arr = control as FormArray;
      if (!arr || arr.length < min) {
        return { areaRequired: true };
      }
      return null;
    };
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
      this.cityOptions.set([]);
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

  private loadCities(stateId: string | number, preselectedCityId?: string | number): void {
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
          const opts = items.map((ct: any) => ({
            label: ct.name || String(ct.id),
            value: ct.id,
          }));
          this.cityOptions.set(opts);
          if (preselectedCityId) {
            this.form.get('cityId')?.patchValue(preselectedCityId, { emitEvent: false });
          }
          this.ensureCityOption();
        },
        error: () => {
          this.cityOptions.set([]);
        },
      });
  }

  private setupCascading(): void {
    this.form
      .get('countryId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((countryId) => {
        this.form.get('stateId')?.reset(null, { emitEvent: false });
        this.form.get('cityId')?.reset(null, { emitEvent: false });
        this.cityOptions.set([]);
        if (countryId) {
          this.loadStates(countryId);
        } else {
          this.stateOptions.set([]);
        }
      });

    this.form
      .get('stateId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stateId) => {
        this.form.get('cityId')?.reset(null, { emitEvent: false });
        if (stateId) {
          this.loadCities(stateId);
        } else {
          this.cityOptions.set([]);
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

  private ensureCityOption(): void {
    const currentVal = this.form.get('cityId')?.value;
    if (currentVal && !this.cityOptions().some((o) => String(o.value) === String(currentVal))) {
      this.cityOptions.update((prev) => [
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
      .getById('postal-code', id)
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
          console.error('[PostalCodeForm] Failed to fetch record by ID:', err);
        },
      });
  }

  private patchFormValues(val: any): void {
    const countryIdVal = val.countryId || val.country?.id || null;
    const stateIdVal = val.stateId || val.state?.id || null;
    const cityIdVal = val.cityId || val.city?.id || null;

    this.form.patchValue(
      {
        countryId: countryIdVal,
      },
      { emitEvent: false },
    );

    this.ensureCountryOption();

    if (countryIdVal) {
      this.loadStates(countryIdVal, stateIdVal);
    }
    if (stateIdVal) {
      this.loadCities(stateIdVal, cityIdVal);
    }

    // Populate Area FormArray
    this.areaArray.clear();
    const areas = Array.isArray(val.area) ? val.area : [];
    for (const a of areas) {
      this.addAreaGroup({
        id: a.id,
        code: a.code || '',
        name: a.name || '',
      });
    }
    this.syncAreaRows();
  }

  // ── Area FormArray & Row Management ─────────────────────────────────────────

  private addAreaGroup(row: AreaRow): void {
    const group = this.fb.group({
      id: [row.id || null],
      code: [row.code, [Validators.required, Validators.pattern('^\\d{6}$')]],
      name: [row.name, [Validators.required]],
    });
    this.areaArray.push(group);
  }

  private syncAreaRows(): void {
    const rows = this.areaArray.getRawValue() as AreaRow[];
    this.areaRows.set(rows);
  }

  openAddAreaDialog(): void {
    if (this.mode() === 'view') return;
    if (this.areaArray.length >= 20) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate('errorMessages.maxRowsExceeded', 'Maximum of 20 rows allowed', { count: '20' }),
      });
      return;
    }

    this.editingRowIndex.set(null);
    this.areaRowForm.reset();
    this.showAreaRowDialog.set(true);
  }

  openEditAreaDialog(index: number): void {
    if (this.mode() === 'view') return;
    this.editingRowIndex.set(index);
    const row = this.areaArray.at(index).getRawValue();
    this.areaRowForm.patchValue({
      code: row.code,
      name: row.name,
    });
    this.showAreaRowDialog.set(true);
  }

  closeAreaDialog(): void {
    this.showAreaRowDialog.set(false);
    this.areaRowForm.reset();
    this.editingRowIndex.set(null);
  }

  onSaveAreaRow(): void {
    if (this.areaRowForm.invalid) {
      this.areaRowForm.markAllAsTouched();
      return;
    }

    const raw = this.areaRowForm.getRawValue();
    const codeVal = (raw.code || '').trim();
    const nameVal = (raw.name || '').trim().toUpperCase();

    const idx = this.editingRowIndex();
    if (idx !== null && idx >= 0) {
      const existing = this.areaArray.at(idx);
      existing.patchValue({
        code: codeVal,
        name: nameVal,
      });
    } else {
      this.addAreaGroup({
        code: codeVal,
        name: nameVal,
      });
    }

    this.syncAreaRows();
    this.form.markAsDirty();
    this.closeAreaDialog();
  }

  removeAreaRow(index: number): void {
    if (this.mode() === 'view') return;
    this.confirmationService.confirm({
      message: this.translationService.translate(
        'dialogs.confirmRemoveRowMessage',
        'Are you sure you want to remove this row?',
      ),
      header: this.translationService.translate(
        'dialogs.confirmRemoveRowTitle',
        'Confirm Remove Row',
      ),
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: this.translationService.translate('buttons.delete', 'Delete'),
      rejectLabel: this.translationService.translate('buttons.cancel', 'Cancel'),
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.areaArray.removeAt(index);
        this.syncAreaRows();
        this.form.markAsDirty();
      },
    });
  }

  // ── Form Submission ─────────────────────────────────────────────────────────

  private preparePayload(): Record<string, any> {
    const raw = this.form.getRawValue();
    const transformedArea = (raw.area as AreaRow[]).map((a) => {
      const item: Record<string, any> = {
        code: (a.code || '').trim(),
        name: (a.name || '').trim().toUpperCase(),
      };
      if (a.id) {
        item['id'] = a.id;
      }
      return item;
    });

    return {
      countryId: raw.countryId,
      stateId: raw.stateId,
      cityId: raw.cityId,
      area: transformedArea,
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
    this.areaArray.clear();
    this.syncAreaRows();
  }

  private saveRecord(options: { exitOnComplete: boolean }): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (this.areaArray.length === 0) {
        this.messageService.add({
          severity: 'warn',
          summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
          detail: this.translationService.translate(
            'errorMessages.areaRequired',
            'At least one area record is required',
          ),
        });
      }
      return;
    }

    this.isSubmitting.set(true);
    const payload = this.preparePayload();
    const isEdit = this.mode() === 'edit' && !!this.itemId();

    const request$ = isEdit
      ? this.geoMastersService.update('postal-code', this.itemId()!, payload)
      : this.geoMastersService.add('postal-code', payload);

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
          this.areaArray.clear();
          this.syncAreaRows();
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
