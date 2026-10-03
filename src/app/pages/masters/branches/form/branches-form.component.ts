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
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import {
  FormFieldComponent,
  FormShellComponent,
  createMasterFormState,
} from '@/shared';
import { BranchGstDetail, BranchItem, CreateBranchPayload } from '@pages/masters/branches/branches.models';
import {
  BranchService,
  CityLookupItem,
  PostalCodeLookupItem,
  StateLookupItem,
} from '@pages/masters/branches/branches.service';

/**
 * Static Branch Master Form Component.
 * Follows the Table-Inside-Form Mandate (AGENTS.md / production-engineering-guide.md Challenge 18):
 *  - Dedicated static component (No dynamic form bloat)
 *  - Wrapped in <app-form-shell> and <app-form-field>
 *  - Embedded GST Details child table (add/edit/delete)
 *  - Cascading State → City → Postal Code reactivity
 *  - Signal-First state with ChangeDetectionStrategy.OnPush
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
    SelectModule,
    CheckboxModule,
    TableModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './branches-form.component.html',
  styleUrl: './branches-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BranchesFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly branchService = inject(BranchService);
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

  readonly returnUrl = signal<string>('/masters/branches');
  readonly currentBranchId = signal<string | null>(null);

  // ── Lookups ────────────────────────────────────────────────────────────────
  readonly states = signal<StateLookupItem[]>([]);
  readonly cities = signal<CityLookupItem[]>([]);
  readonly postalCodes = signal<PostalCodeLookupItem[]>([]);
  readonly loadingCities = signal<boolean>(false);
  readonly loadingPostalCodes = signal<boolean>(false);

  // ── Branch Type Options (static) ───────────────────────────────────────────
  readonly branchTypeOptions = [
    { label: 'Hub', value: 'Hub' },
    { label: 'Regional Office', value: 'Regional Office' },
    { label: 'Warehouse', value: 'Warehouse' },
    { label: 'Spoke', value: 'Spoke' },
    { label: 'Head Office', value: 'Head Office' },
  ];

  // ── GST Details Child Table State ──────────────────────────────────────────
  readonly gstDetails = signal<BranchGstDetail[]>([]);
  readonly isGstSectionExpanded = signal<boolean>(true);
  readonly editingGstIndex = signal<number | null>(null);

  // ── Reactive Forms ─────────────────────────────────────────────────────────
  form!: FormGroup;
  gstForm!: FormGroup;

  readonly pageTitle = computed(() =>
    this.translationService.translate('label.branch', 'Branch'),
  );

  ngOnInit(): void {
    this.initForms();
    this.loadStateLookups();
    this.readNavigationState();
    this.setupCascadingLookups();
  }

  private initForms(): void {
    this.form = this.fb.group({
      branchCode: ['', [Validators.required, Validators.maxLength(50)]],
      branchName: ['', [Validators.required, Validators.maxLength(150)]],
      branchType: ['', Validators.required],
      phone: ['', [Validators.pattern('^[0-9]{10,12}$')]],
      email: ['', [Validators.email]],
      address1: ['', [Validators.maxLength(250)]],
      address2: ['', [Validators.maxLength(250)]],
      stateId: [''],
      cityId: [''],
      postalCodeId: [''],
      panNo: ['', [Validators.pattern('^[A-Z]{5}[0-9]{4}[A-Z]{1}$')]],
      tanNo: ['', [Validators.pattern('^[A-Z]{4}[0-9]{5}[A-Z]$')]],
      CIN: ['', [Validators.pattern('^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$')]],
      isActive: [true],
    });

    this.gstForm = this.fb.group({
      address1: ['', [Validators.required, Validators.maxLength(250)]],
      address2: ['', [Validators.maxLength(250)]],
      stateId: ['', Validators.required],
      gstNo: ['', [Validators.maxLength(15)]],
    });
  }

  private loadStateLookups(): void {
    this.branchService
      .getStates()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.states.set(list || []),
      });
  }

  private setupCascadingLookups(): void {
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
    const info = (navState.info || {}) as Record<string, unknown>;

    const returnUrl = (navState.returnUrl as string) || (info['returnUrl'] as string) || '/masters/branches';
    this.returnUrl.set(returnUrl);

    const routeMode = this.route.snapshot.data?.['mode'];
    const mode =
      routeMode ||
      navState.mode ||
      info['mode'] ||
      (navState.viewOnly || info['viewOnly'] ? 'view' : 'add');
    this.mode.set(mode as 'add' | 'edit' | 'view');

    const initVal = navState.initialValue || info['initialValue'];
    const target = Array.isArray(initVal) ? initVal[0] : initVal;

    if (target && typeof target === 'object' && Object.keys(target).length > 0) {
      this.patchFormValues(target as BranchItem);
    } else {
      const id = this.route.snapshot.params?.['id'];
      if (id) {
        this.currentBranchId.set(id);
        this.branchService
          .getBranchById(id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res) => {
              if (res?.data) this.patchFormValues(res.data);
            },
            error: () => {
              this.messageService.add({
                severity: 'error',
                summary: this.translationService.t('dialogs.errorTitle'),
                detail: this.translationService.t('common.somethingWentWrong'),
              });
            },
          });
      }
    }
  }

  patchFormValues(rawBranch: BranchItem | Record<string, unknown>): void {
    const branch = Array.isArray(rawBranch) ? rawBranch[0] : rawBranch as BranchItem;
    if (!branch) return;

    if (branch.id) this.currentBranchId.set(branch.id);

    if (branch.stateId) {
      this.branchService.getCities(branch.stateId).subscribe((cities) => {
        this.cities.set(cities || []);
        if (branch.cityId) {
          this.branchService.getPostalCodes(branch.cityId).subscribe((postals) => {
            this.postalCodes.set(postals || []);
          });
        }
      });
    }

    this.form.patchValue({
      branchCode: branch.branchCode || '',
      branchName: branch.branchName || '',
      branchType: branch.branchType || '',
      phone: branch.phone || '',
      email: branch.email || '',
      address1: branch.address1 || '',
      address2: branch.address2 || '',
      stateId: branch.stateId || '',
      cityId: branch.cityId || '',
      postalCodeId: branch.postalCodeId || '',
      panNo: branch.panNo || '',
      tanNo: branch.tanNo || '',
      CIN: branch.CIN || '',
      isActive: (branch as any).active ?? branch.isActive ?? true,
    });

    if (this.isReadOnly()) this.form.disable();

    if (Array.isArray(branch.gstDetail) && branch.gstDetail.length > 0) {
      this.gstDetails.set(
        branch.gstDetail.map((g: BranchGstDetail) => ({
          ...g,
          stateName: (g as any).state?.nameCode || (g as any).state?.name || g.stateId,
        })),
      );
    } else {
      this.gstDetails.set([]);
    }
  }

  // ── GST Details Child Table Actions ────────────────────────────────────────

  toggleGstSection(): void {
    this.isGstSectionExpanded.update((v) => !v);
  }

  openEditGstRow(gst: BranchGstDetail, index: number): void {
    if (this.isReadOnly()) return;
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
    this.editingGstIndex.set(null);
    this.gstForm.reset();
  }

  saveGstRow(): void {
    if (this.gstForm.invalid) {
      this.gstForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.t('dialogs.warningTitle'),
        detail: 'Please enter Address and select State Name for GST details.',
      });
      return;
    }

    const val = this.gstForm.value as { address1: string; address2: string; stateId: string; gstNo: string };
    const selectedState = this.states().find((s) => s.id === val.stateId);
    const row: BranchGstDetail = {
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
        summary: this.translationService.t('dialogs.warningTitle'),
        detail: 'Please fill in all mandatory branch fields.',
      });
      return;
    }

    const formVal = this.form.value as {
      branchCode: string; branchName: string; branchType: string;
      phone: string; email: string; address1: string; address2: string;
      stateId: string; cityId: string; postalCodeId: string;
      panNo: string; tanNo: string; CIN: string; isActive: boolean;
    };

    const payload: CreateBranchPayload = {
      branchCode: formVal.branchCode.trim(),
      branchName: formVal.branchName.trim(),
      branchType: formVal.branchType,
      phone: formVal.phone?.trim() || undefined,
      email: formVal.email?.trim() || undefined,
      address1: formVal.address1?.trim() || undefined,
      address2: formVal.address2?.trim() || undefined,
      stateId: formVal.stateId || undefined,
      cityId: formVal.cityId || undefined,
      postalCodeId: formVal.postalCodeId || undefined,
      panNo: formVal.panNo?.trim().toUpperCase() || undefined,
      tanNo: formVal.tanNo?.trim().toUpperCase() || undefined,
      CIN: formVal.CIN?.trim().toUpperCase() || undefined,
      isActive: formVal.isActive ?? true,
      gstDetail: this.gstDetails().map((g) => ({
        address1: g.address1,
        address2: g.address2 || undefined,
        stateId: g.stateId,
        gstNo: g.gstNo,
      })),
    };

    const isEdit = this.mode() === 'edit' && !!this.currentBranchId();
    this.isSubmitting.set(true);

    const request$ = isEdit
      ? this.branchService.updateBranch(this.currentBranchId()!, payload)
      : this.branchService.createBranch(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.form.markAsPristine();
        this.messageService.add({
          severity: 'success',
          summary: this.translationService.t('dialogs.successTitle'),
          detail: res?.message || this.translationService.t(isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully'),
        });
        if (andExit) {
          this.router.navigateByUrl(this.returnUrl());
        } else if (!isEdit && res?.data?.id) {
          this.currentBranchId.set(res.data.id);
          this.mode.set('edit');
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.t('dialogs.errorTitle'),
          detail: err?.error?.message || this.translationService.t('common.somethingWentWrong'),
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
      this.router.navigate(['/masters/branches']);
    }
  }

  onReset(): void {
    this.form.reset({ isActive: true });
    this.gstDetails.set([]);
  }
}
