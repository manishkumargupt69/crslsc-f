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
  selector: 'app-zone-form',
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
  templateUrl: './zone-form.component.html',
  styleUrl: './zone-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneFormComponent implements OnInit {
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
  readonly returnUrl = signal<string>(ROUTE_ENDPOINTS.MASTERS.GEO.ZONE.LIST);
  readonly pageTitle = signal<string>('label.zone');

  readonly zoneTypeOptions = signal<{ label: string; value: any }[]>([]);
  readonly geoTypeOptions = signal<{ label: string; value: string }[]>([]);
  readonly geoOptions = signal<{ label: string; value: any }[]>([]);
  readonly isGeoLoading = signal<boolean>(false);

  readonly form: FormGroup = this.fb.group({
    typeId: ['', [Validators.required]],
    code: ['', [Validators.required, Validators.pattern('^[A-Z]{2}$')]],
    name: ['', [Validators.required]],
    geoType: ['', [Validators.required]],
    geo: [[], [Validators.required]],
  });

  ngOnInit(): void {
    this.extractNavigationState();
    this.loadZoneTypes();
    this.loadGeoTypes();

    this.form.controls['geoType'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((selectedType) => {
        if (!this.isSubmitting()) {
          this.form.controls['geo'].setValue([]);
          this.loadGeoOptions(selectedType);
        }
      });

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

  private loadZoneTypes(): void {
    this.geoMastersService
      .searchQuickCodes('ZoneType', { sortBy: 'codeValue', sortOrder: 'asc' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const opts = items.map((item: any) => ({
            label: item.codeValue || item.name || String(item.id),
            value: item.id,
          }));
          this.zoneTypeOptions.set(opts);
        },
        error: () => {
          this.zoneTypeOptions.set([]);
        },
      });
  }

  private loadGeoTypes(): void {
    this.geoMastersService
      .searchQuickCodes('Geo', { sortBy: 'codeValue', sortOrder: 'asc' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const opts = items.map((item: any) => ({
            label: item.codeValue,
            value: item.codeValue,
          }));
          this.geoTypeOptions.set(opts);
        },
        error: () => {
          this.geoTypeOptions.set([
            { label: 'State', value: 'State' },
            { label: 'City', value: 'City' },
            { label: 'Country', value: 'Country' },
            { label: 'ShipPoint', value: 'ShipPoint' },
          ]);
        },
      });
  }

  private loadGeoOptions(geoType: string, preselected?: any[]): void {
    if (!geoType) {
      this.geoOptions.set([]);
      return;
    }

    this.isGeoLoading.set(true);
    this.geoMastersService
      .getGeoOptions(geoType)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res;
          const items = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const opts = items.map((item: any) => ({
            label: item.nameCode || item.name || String(item.code || item.id),
            value: item.id,
          }));

          if (preselected && preselected.length > 0) {
            preselected.forEach((p) => {
              const id = typeof p === 'object' ? p.id : p;
              if (id && !opts.some((o: any) => o.value === id)) {
                opts.unshift({
                  label: typeof p === 'object' ? (p.nameCode || p.name || String(id)) : String(id),
                  value: id,
                });
              }
            });
          }

          this.geoOptions.set(opts);
          this.isGeoLoading.set(false);
        },
        error: () => {
          this.geoOptions.set([]);
          this.isGeoLoading.set(false);
        },
      });
  }

  private loadRecordDetails(id: string): void {
    this.isSubmitting.set(true);
    this.geoMastersService
      .getById('zone', id, { include: { type: true, geo: true } })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          const detail = res?.data?.data ?? res?.data ?? res;
          if (detail) {
            const rawGeo = Array.isArray(detail.geo) ? detail.geo : [];
            const geoIds = rawGeo.map((g: any) => (typeof g === 'object' ? g.id || g.geoId : g)).filter(Boolean);
            const resolvedTypeId = detail.typeId || detail.type?.id || '';

            // Prepend type to zoneTypeOptions if not loaded yet
            if (resolvedTypeId && !this.zoneTypeOptions().some((o) => o.value === resolvedTypeId)) {
              const typeLabel = detail.type?.codeValue || detail.typeName || String(resolvedTypeId);
              this.zoneTypeOptions.update((prev) => [{ label: typeLabel, value: resolvedTypeId }, ...prev]);
            }

            this.form.patchValue({
              typeId: resolvedTypeId,
              code: detail.code || '',
              name: detail.name || '',
              geoType: detail.geoType || '',
              geo: geoIds,
            });

            if (detail.geoType) {
              this.loadGeoOptions(detail.geoType, rawGeo);
            }

            if (this.mode() === 'view') {
              this.form.disable();
            }
          }
          this.isSubmitting.set(false);
        },
        error: (err: any) => {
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
      typeId: val.typeId,
      code: (val.code || '').trim().toUpperCase(),
      name: (val.name || '').trim(),
      geoType: val.geoType,
      geo: Array.isArray(val.geo) ? val.geo : [val.geo].filter(Boolean),
    };

    this.isSubmitting.set(true);
    const id = this.recordId();

    const request$ = id && this.mode() === 'edit'
      ? this.geoMastersService.update('zone', id, payload)
      : this.geoMastersService.add('zone', payload);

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
        typeId: '',
        code: '',
        name: '',
        geoType: '',
        geo: [],
      });
      this.geoOptions.set([]);
    }
  }
}
