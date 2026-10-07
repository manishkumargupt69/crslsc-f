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
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  FormFieldComponent,
  FormShellComponent,
  createMasterFormState,
} from '@/shared';
import {
  CompanyGstDetail,
  CompanyItem,
  CreateCompanyPayload,
} from '@pages/masters/company/company.models';
import {
  CityLookupItem,
  CompanyService,
  PostalCodeLookupItem,
  StateLookupItem,
} from '@pages/masters/company/company.service';

/**
 * Enterprise Static Form Component for Company Master.
 * Demonstrates the Table-Inside-Form Mandate (AGENTS.md Rule 3 & Challenge 18):
 *  - High-performance dedicated static component (Zero dynamic form bloat)
 *  - Universal Form Shell & Field Wrappers (<app-form-shell>, <app-form-field>)
 *  - Embedded GST Details child table with dynamic add, edit, delete row actions
 *  - Cascading State -> City -> Postal Code lookup reactivity
 *  - Signal-First state & ChangeDetectionStrategy.OnPush
 */
@Component({
  selector: 'app-company-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    ButtonModule,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    TableModule,
    DialogModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './company-form.component.html',
  styleUrl: './company-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly companyService = inject(CompanyService);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translationService = inject(TranslationService);

  readonly state = createMasterFormState();
  readonly mode = this.state.mode;
  readonly isSubmitting = this.state.isSubmitting;
  readonly isReadOnly = this.state.isReadOnly;

  readonly returnUrl = signal<string>('/masters/company');
  readonly currentCompanyId = signal<string | null>(null);

  // ── Lookups ────────────────────────────────────────────────────────────────
  readonly states = signal<StateLookupItem[]>([]);
  readonly cities = signal<CityLookupItem[]>([]);
  readonly postalCodes = signal<PostalCodeLookupItem[]>([]);
  readonly loadingCities = signal<boolean>(false);
  readonly loadingPostalCodes = signal<boolean>(false);

  // ── GST Details Child Table State ──────────────────────────────────────────
  readonly gstDetails = signal<CompanyGstDetail[]>([]);
  readonly isGstDialogOpen = signal<boolean>(false);
  readonly isGstSectionExpanded = signal<boolean>(true);
  readonly gstDialogMode = signal<'add' | 'edit'>('add');
  readonly editingGstIndex = signal<number | null>(null);

  // ── Reactive Forms ─────────────────────────────────────────────────────────
  form!: FormGroup;
  gstForm!: FormGroup;

  readonly pageTitle = computed(() => {
    return this.translationService.translate('label.company', 'Company');
  });

  ngOnInit(): void {
    this.initForms();
    this.loadStateLookups();
    this.readNavigationState();
    this.setupCascadingLookups();
  }

  private initForms(): void {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(150)]],
      legalName: ['', [Validators.required, Validators.maxLength(150)]],
      phone: ['', [Validators.required, Validators.pattern('^[0-9]{10,12}$')]],
      email: ['', [Validators.required, Validators.email]],
      address1: ['', [Validators.required, Validators.maxLength(250)]],
      address2: ['', [Validators.maxLength(250)]],
      stateId: ['', Validators.required],
      cityId: [''],
      postalCodeId: [''],
      panNo: ['', [Validators.pattern('^[A-Z]{5}[0-9]{4}[A-Z]$')]],
      tanNo: ['', [Validators.pattern('^[A-Z]{4}[0-9]{5}[A-Z]$')]],
      CIN: ['', [Validators.pattern('^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$')]],
      isActive: [true],
    });

    this.gstForm = this.fb.group({
      address1: ['', [Validators.required, Validators.maxLength(250)]],
      address2: ['', [Validators.maxLength(250)]],
      stateId: ['', Validators.required],
      gstNo: ['', [Validators.pattern('^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$')]],
    });
  }

  private loadStateLookups(): void {
    this.companyService
      .getStates()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.states.set(list || []);
        },
      });
  }

  private setupCascadingLookups(): void {
    // When state changes, clear and load cities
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
          this.companyService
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

    // When city changes, clear and load postal codes
    this.form
      .get('cityId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cityId) => {
        this.form.get('postalCodeId')?.setValue('', { emitEvent: false });
        this.postalCodes.set([]);

        if (cityId) {
          this.loadingPostalCodes.set(true);
          this.companyService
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

    // Uppercase formatting for tax controls
    ['panNo', 'tanNo', 'CIN'].forEach((field) => {
      this.form.get(field)?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
        if (typeof val === 'string' && val !== val.toUpperCase()) {
          this.form.get(field)?.setValue(val.toUpperCase(), { emitEvent: false });
        }
      });
    });

    this.gstForm.get('gstNo')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
      if (typeof val === 'string' && val !== val.toUpperCase()) {
        this.gstForm.get('gstNo')?.setValue(val.toUpperCase(), { emitEvent: false });
      }
    });

    // State / PAN GST prefix autofill listeners
    this.gstForm.get('stateId')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.autofillGstPrefix();
    });

    this.form.get('panNo')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.autofillGstPrefix();
    });
  }

  private readNavigationState(): void {
    const navState = (typeof window !== 'undefined' ? history.state : null) || {};
    const info = (navState.info || {}) as any;

    const returnUrl =
      navState.returnUrl ||
      info.returnUrl ||
      ROUTE_ENDPOINTS.MASTERS.GLOBAL.COMPANY.LIST;
    this.returnUrl.set(returnUrl);

    const queryMode = this.route.snapshot.queryParamMap.get('mode');
    const routeMode = this.route.snapshot.data?.['mode'];
    const initVal = navState.initialValue || info.initialValue || navState.row || info.row;
    const target = Array.isArray(initVal) ? initVal[0] : initVal;

    const id = this.route.snapshot.paramMap.get('id') || this.route.snapshot.params?.['id'] || target?.id;
    if (id) {
      this.currentCompanyId.set(id);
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
      this.companyService
        .getCompanyById(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res: any) => {
            const data = res?.data?.data || res?.data || res;
            if (data && typeof data === 'object') {
              this.patchFormValues(data);
            }
          },
          error: () => {
            if (!target) {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to load company details.',
              });
            }
          },
        });
    }
  }

  patchFormValues(rawCompany: any): void {
    const compData = rawCompany?.data?.data || rawCompany?.data || rawCompany;
    const company: CompanyItem = Array.isArray(compData) ? compData[0] : compData;
    if (!company) return;

    if (company.id) {
      this.currentCompanyId.set(company.id);
    }

    const stateId = company.stateId || company.state?.id || '';
    const cityId = company.cityId || company.city?.id || '';
    const postalCodeId = company.postalCodeId || company.postalCode?.id || '';

    // Preload cascaded dropdowns for existing values
    if (stateId) {
      this.loadingCities.set(true);
      this.companyService.getCities(stateId).subscribe({
        next: (cities) => {
          this.loadingCities.set(false);
          this.cities.set(cities || []);
          if (cityId) {
            this.loadingPostalCodes.set(true);
            this.companyService.getPostalCodes(cityId).subscribe({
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
        name: company.name || '',
        legalName: company.legalName || company.name || '',
        phone: company.phone || '',
        email: company.email || '',
        address1: company.address1 || '',
        address2: company.address2 || '',
        stateId,
        cityId,
        postalCodeId,
        panNo: company.panNo || '',
        tanNo: company.tanNo || '',
        CIN: company.CIN || '',
        isActive: (company as any).active ?? company.isActive ?? true,
      },
      { emitEvent: false },
    );

    if (this.isReadOnly()) {
      this.form.disable();
    }

    // Set GST Details child table records
    if (Array.isArray(company.gstDetail) && company.gstDetail.length > 0) {
      const enrichedGst = company.gstDetail.map((g) => ({
        ...g,
        stateName: g.state?.nameCode || g.state?.name || g.stateId,
      }));
      this.gstDetails.set(enrichedGst);
    } else {
      this.gstDetails.set([]);
    }
  }

  // ── GST Details Child Table Actions ────────────────────────────────────────

  openAddGstDialog(): void {
    if (this.isReadOnly()) return;
    this.gstDialogMode.set('add');
    this.editingGstIndex.set(null);
    this.gstForm.reset();

    // Auto-fill address from company main address if empty
    this.gstForm.patchValue({
      address1: this.form.get('address1')?.value || '',
      address2: this.form.get('address2')?.value || '',
      stateId: this.form.get('stateId')?.value || '',
    });

    this.autofillGstPrefix();
    this.isGstSectionExpanded.set(true);
  }

  /**
   * Autofills State/PAN-based GST prefix into gstForm.gstNo.
   * Preserves full user-entered 15-character GST numbers without overwriting.
   */
  private autofillGstPrefix(): void {
    const currentGst = (this.gstForm.get('gstNo')?.value || '').trim();
    if (currentGst.length === 15) {
      return;
    }

    const stateId = this.gstForm.get('stateId')?.value;
    if (!stateId) return;

    const state = this.states().find((s) => s.id === stateId);
    const stateCode = state?.stateCode || '';

    const pan = (this.form.get('panNo')?.value || '').trim().toUpperCase();
    const isPanValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan);

    if (stateCode && isPanValid) {
      this.gstForm.get('gstNo')?.setValue(`${stateCode}${pan}`, { emitEvent: false });
    } else if (stateCode && (!currentGst || currentGst.length <= 2)) {
      this.gstForm.get('gstNo')?.setValue(stateCode, { emitEvent: false });
    }
  }

  openEditGstDialog(gst: CompanyGstDetail, index: number): void {
    if (this.isReadOnly()) return;
    this.gstDialogMode.set('edit');
    this.editingGstIndex.set(index);
    this.gstForm.patchValue({
      address1: gst.address1,
      address2: gst.address2 || '',
      stateId: gst.stateId,
      gstNo: gst.gstNo || '',
    });
    this.isGstSectionExpanded.set(true);
  }

  cancelGstEdit(): void {
    this.gstDialogMode.set('add');
    this.editingGstIndex.set(null);
    this.gstForm.reset();
  }

  toggleGstSection(): void {
    this.isGstSectionExpanded.update((v) => !v);
  }

  saveGstRow(): void {
    if (this.gstForm.invalid) {
      this.gstForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Validation Required'),
        detail: this.gstForm.get('gstNo')?.hasError('pattern')
          ? this.translationService.translate('errorMessages.invalidGst', 'GST format is invalid (e.g. 22AAAAA0000A1Z5)')
          : this.translationService.translate('errorMessages.fillAllFields', 'Please enter Address and select State Name for GST details.'),
      });
      return;
    }

    const val = this.gstForm.value;
    const selectedState = this.states().find((s) => s.id === val.stateId);
    const row: CompanyGstDetail = {
      address1: (val.address1 || '').trim(),
      address2: val.address2 ? val.address2.trim() : null,
      stateId: val.stateId,
      stateName: selectedState?.nameCode || selectedState?.name || val.stateId,
      gstNo: (val.gstNo || '').trim().toUpperCase(),
    };

    const current = [...this.gstDetails()];
    const index = this.editingGstIndex();

    if (index !== null && index >= 0) {
      current[index] = { ...current[index], ...row };
    } else {
      current.push(row);
    }

    this.gstDetails.set(current);
    this.cancelGstEdit();
    this.isGstDialogOpen.set(false);
    this.form.markAsDirty();
  }

  deleteGstRow(index: number): void {
    if (this.isReadOnly()) return;
    const current = this.gstDetails().filter((_, i) => i !== index);
    this.gstDetails.set(current);
    const editingIdx = this.editingGstIndex();
    if (editingIdx === index) {
      this.cancelGstEdit();
    } else if (editingIdx !== null && editingIdx > index) {
      this.editingGstIndex.set(editingIdx - 1);
    }
    this.form.markAsDirty();
  }

  getStateName(stateId: string): string {
    const s = this.states().find((item) => item.id === stateId);
    return s?.nameCode || s?.name || stateId || '—';
  }

  // ── Main Form Submission ───────────────────────────────────────────────────

  onSave(andExit = false): void {
    if (this.isReadOnly()) {
      this.onCancel();
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Required',
        detail: 'Please fill in all mandatory company fields.',
      });
      return;
    }

    const formVal = this.form.value;
    const payload: CreateCompanyPayload | any = {
      name: formVal.name.trim(),
      legalName: formVal.legalName ? formVal.legalName.trim() : formVal.name.trim(),
      phone: formVal.phone.trim(),
      email: formVal.email.trim(),
      address1: formVal.address1.trim(),
      address2: formVal.address2 ? formVal.address2.trim() : undefined,
      stateId: formVal.stateId,
      cityId: formVal.cityId ? formVal.cityId : undefined,
      postalCodeId: formVal.postalCodeId ? formVal.postalCodeId : undefined,
      panNo: formVal.panNo ? formVal.panNo.trim().toUpperCase() : undefined,
      tanNo: formVal.tanNo ? formVal.tanNo.trim().toUpperCase() : undefined,
      CIN: formVal.CIN ? formVal.CIN.trim().toUpperCase() : undefined,
      isActive: formVal.isActive ?? true,
      active: formVal.isActive ?? true,
      gstDetail: this.gstDetails().map((g) => ({
        address1: g.address1,
        address2: g.address2 || undefined,
        stateId: g.stateId,
        gstNo: g.gstNo,
      })),
    };

    const isEdit = this.mode() === 'edit' && !!this.currentCompanyId();
    this.isSubmitting.set(true);

    const request$ = isEdit
      ? this.companyService.updateCompany(this.currentCompanyId()!, payload)
      : this.companyService.createCompany(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.form.markAsPristine();

        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res?.message || 'Company saved successfully.',
        });

        if (andExit) {
          this.router.navigateByUrl(this.returnUrl());
        } else if (!isEdit && res?.data?.id) {
          this.currentCompanyId.set(res.data.id);
          this.mode.set('edit');
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to save company record.',
        });
      },
    });
  }

  onCancel(): void {
    if (this.returnUrl()) {
      this.router.navigateByUrl(this.returnUrl());
    } else if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/masters/company']);
    }
  }

  onReset(): void {
    this.form.reset({ isActive: true });
    this.gstDetails.set([]);
  }
}
