import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, startWith } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  FormFieldComponent,
  FormShellComponent,
  PhoneInputComponent,
} from '@/shared';
import {
  DepartmentOption,
  DesignationOption,
  EmployeeItem,
  RoleOption,
} from '../employee.models';
import { EmployeeService } from '../employee.service';

/**
 * Transforms the first character of a string to uppercase.
 */
export function capitalizeFirstLetter(value?: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Validator ensuring minimum age (18 years) based on date of birth.
 */
export function minimumAgeValidator(minAge = 18): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    const dob = new Date(control.value);
    if (isNaN(dob.getTime())) return null;
    const today = new Date();
    const minAllowedDate = new Date(
      today.getFullYear() - minAge,
      today.getMonth(),
      today.getDate(),
    );
    if (dob > minAllowedDate) {
      return { minAge: { requiredAge: minAge } };
    }
    const minHistoricalDate = new Date(1900, 0, 1);
    if (dob < minHistoricalDate) {
      return { minDate: { minDate: '1900-01-01' } };
    }
    return null;
  };
}

/**
 * Validator ensuring date of joining is on or after date of birth.
 */
export function dateOfJoiningValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const dobVal = group.get('dob')?.value;
    const dojVal = group.get('doj')?.value;
    if (dobVal && dojVal) {
      const dob = new Date(dobVal);
      const doj = new Date(dojVal);
      if (!isNaN(dob.getTime()) && !isNaN(doj.getTime()) && doj <= dob) {
        return { dojBeforeDob: true };
      }
    }
    return null;
  };
}

/**
 * Unified Add/Edit/View Form Screen for Employee Master.
 * Uses <app-form-shell> with dedicated reactive form, <app-form-field>, and <app-phone-input>.
 * Follows AGENTS.md Rule 1 (Signal-First), Rule 3 (Universal Form Shell & Field Wrappers), and Rule 7 (Unified Form Routing).
 * Handles:
 * - Add: Save (save & stay), Save & Exit, Reset, and Cancel
 * - Edit: Update, Reset, and Cancel
 * - View: Read-only, disabled controls, Close button
 * - Phone number input with country code dropdown via <app-phone-input>
 * - Auto-generate code toggle with auto upper-cased employeeCode
 * - Auto-computed full name from firstName, middleName, lastName
 */
@Component({
  selector: 'app-employee-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    CheckboxModule,
    TooltipModule,
    TranslatePipe,
    FormShellComponent,
    FormFieldComponent,
    PhoneInputComponent,
  ],
  templateUrl: './employee-form.component.html',
  styleUrl: './employee-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly employeeService = inject(EmployeeService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = signal<FormNavigationMode>('add');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>(ROUTE_ENDPOINTS.MASTERS.GLOBAL.EMPLOYEE.LIST);
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly departments = signal<DepartmentOption[]>([]);
  readonly roles = signal<RoleOption[]>([]);
  readonly designations = signal<DesignationOption[]>([]);

  readonly minDobDate = new Date(1900, 0, 1);
  readonly maxDobDate = computed(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d;
  });

  form!: FormGroup;

  readonly isReadOnly = computed(() => this.mode() === 'view');
  readonly pageTitle = computed(() =>
    this.translationService.translate('label.employee', 'Employee'),
  );

  ngOnInit(): void {
    this.initForm();
    this.setupWatchers();
    this.loadLookups();
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    if (!this.form || this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !this.form.dirty;
  }

  private initForm(): void {
    this.form = this.fb.group(
      {
        autoCodeGenerated: [true],
        employeeCode: [{ value: '', disabled: true }, [Validators.maxLength(50)]],
        firstName: ['', [Validators.required, Validators.maxLength(50)]],
        middleName: ['', [Validators.maxLength(50)]],
        lastName: ['', [Validators.required, Validators.maxLength(50)]],
        fullName: [{ value: '', disabled: true }],
        email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
        countryId: [''],
        phoneNumber: ['', [Validators.required]],
        dob: [null as Date | null, [Validators.required, minimumAgeValidator(18)]],
        doj: [null as Date | null, [Validators.required]],
        departmentId: [null as string | null, [Validators.required]],
        roleId: [null as string | null, [Validators.required]],
        designationId: [null as string | null, [Validators.required]],
      },
      { validators: [dateOfJoiningValidator()] },
    );
  }

  private setupWatchers(): void {
    // 1. Auto generate code toggle
    this.form
      .get('autoCodeGenerated')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isAuto) => {
        const codeCtrl = this.form.get('employeeCode');
        if (this.isReadOnly()) return;
        if (isAuto) {
          codeCtrl?.disable({ emitEvent: false });
          codeCtrl?.clearValidators();
          codeCtrl?.setValue('', { emitEvent: false });
        } else {
          codeCtrl?.enable({ emitEvent: false });
          codeCtrl?.setValidators([Validators.required, Validators.maxLength(50)]);
        }
        codeCtrl?.updateValueAndValidity({ emitEvent: false });
      });

    // 2. Full Name computed auto-assembly
    combineLatest([
      this.form
        .get('firstName')!
        .valueChanges.pipe(startWith(this.form.get('firstName')?.value || '')),
      this.form
        .get('middleName')!
        .valueChanges.pipe(startWith(this.form.get('middleName')?.value || '')),
      this.form
        .get('lastName')!
        .valueChanges.pipe(startWith(this.form.get('lastName')?.value || '')),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([first, mid, last]) => {
        const full = [first, mid, last]
          .map((s) => (typeof s === 'string' ? capitalizeFirstLetter(s) : ''))
          .filter(Boolean)
          .join(' ');
        this.form.get('fullName')?.setValue(full, { emitEvent: false });
      });
  }

  private loadLookups(): void {
    this.employeeService
      .getDepartments()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((deps) => {
        this.departments.set(deps);
      });

    this.employeeService
      .getRoles()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((roles) => {
        this.roles.set(roles);
      });

    this.employeeService
      .getDesignations()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((desigs) => {
        this.designations.set(desigs);
      });
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as
      | FormNavigationState<EmployeeItem>
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as FormNavigationState<EmployeeItem> | null;

    const state = navState ?? historyState ?? {};
    const info = (state as any).info ?? state;

    const routeId = this.route.snapshot.paramMap.get('id');
    const queryMode = this.route.snapshot.queryParamMap.get('mode') as FormNavigationMode | null;

    if (queryMode) {
      this.mode.set(queryMode);
    } else if (info.mode) {
      this.mode.set(info.mode);
    } else if (info.viewOnly) {
      this.mode.set('view');
    } else if (routeId) {
      this.mode.set('edit');
    }

    if (info.returnUrl) {
      this.returnUrl.set(info.returnUrl);
    }

    const effectiveId = routeId ?? info.id ?? (info.initialValue as any)?.id ?? null;
    if (effectiveId) {
      this.itemId.set(String(effectiveId));
      this.loadEmployeeDetail(String(effectiveId), info.initialValue);
    } else if (info.initialValue && Object.keys(info.initialValue).length > 0) {
      this.patchEmployeeData(info.initialValue);
    }

    if (this.mode() === 'view') {
      this.form.disable();
    }
  }

  private loadEmployeeDetail(id: string, fallback?: EmployeeItem): void {
    if (fallback && Object.keys(fallback).length > 0) {
      this.patchEmployeeData(fallback);
    }

    this.employeeService
      .getEmployeeById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (item) => {
          if (item) {
            this.patchEmployeeData(item);
          }
        },
        error: (err) => {
          console.error('[EmployeeForm] Failed to load record by URL ID:', err);
          if (fallback) {
            this.patchEmployeeData(fallback);
          }
        },
      });
  }

  private patchEmployeeData(item: EmployeeItem): void {
    if (!item) return;

    const isAutoCode = item.autoCodeGenerated ?? (item.employeeCode ? false : true);
    const departmentId = item.departmentId || item.department?.id || null;
    const roleId = item.roleId || item.role?.id || null;
    const designationId = item.designationId || item.designation?.id || null;

    // Seed lookups if options are not yet loaded or not on first page
    if (departmentId && item.department && !this.departments().some((d) => d.id === departmentId)) {
      this.departments.update((list) => [
        ...list,
        { id: departmentId, name: item.department!.nameCode },
      ]);
    }
    if (roleId && item.role && !this.roles().some((r) => r.id === roleId)) {
      this.roles.update((list) => [...list, { id: roleId, name: item.role!.nameCode }]);
    }
    if (
      designationId &&
      item.designation &&
      !this.designations().some((d) => d.id === designationId)
    ) {
      this.designations.update((list) => [
        ...list,
        { id: designationId, name: item.designation!.codeValue },
      ]);
    }

    const patch: Record<string, any> = {
      autoCodeGenerated: isAutoCode,
      employeeCode: item.employeeCode || '',
      firstName: item.firstName || '',
      middleName: item.middleName || '',
      lastName: item.lastName || '',
      fullName:
        item.fullName ||
        [item.firstName, item.middleName, item.lastName].filter(Boolean).join(' '),
      email: item.email || '',
      countryId: item.countryId || '',
      phoneNumber: item.phoneNumber || '',
      dob: item.dob ? new Date(item.dob) : null,
      doj: item.doj ? new Date(item.doj) : null,
      departmentId,
      roleId,
      designationId,
      isActive: item.isActive ?? true,
    };

    this.form.patchValue(patch, { emitEvent: false });

    const codeCtrl = this.form.get('employeeCode');
    if (this.mode() === 'view') {
      this.form.disable();
    } else if (isAutoCode) {
      codeCtrl?.disable({ emitEvent: false });
    } else {
      codeCtrl?.enable({ emitEvent: false });
      codeCtrl?.setValidators([Validators.required, Validators.maxLength(50)]);
      codeCtrl?.updateValueAndValidity({ emitEvent: false });
    }
  }

  private buildPayload(): Record<string, any> {
    const raw = this.form.getRawValue();
    const isAutoCode = raw.autoCodeGenerated ?? true;
    const firstName = capitalizeFirstLetter(raw.firstName);
    const middleName = raw.middleName ? capitalizeFirstLetter(raw.middleName) : undefined;
    const lastName = capitalizeFirstLetter(raw.lastName);
    const fullName = [firstName, middleName, lastName].filter(Boolean).join(' ') || undefined;

    return {
      autoCodeGenerated: isAutoCode,
      ...(isAutoCode ? {} : { employeeCode: (raw.employeeCode || '').trim().toUpperCase() }),
      firstName,
      middleName,
      lastName,
      fullName,
      email: (raw.email || '').trim().toLowerCase(),
      countryId: raw.countryId || undefined,
      phoneNumber: (raw.phoneNumber || '').trim(),
      dob: raw.dob ? new Date(raw.dob).toISOString() : undefined,
      doj: raw.doj ? new Date(raw.doj).toISOString() : undefined,
      departmentId: raw.departmentId,
      roleId: raw.roleId,
      designationId: raw.designationId,
      isActive: this.initialValue()?.['isActive'] ?? true,
    };
  }

  onSave(exitAfterSave: boolean): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate(
          'dialogs.warningTitle',
          'Validation Required',
        ),
        detail: this.translationService.translate(
          'errorMessages.fillRequiredFields',
          'Please fill all required fields correctly.',
        ),
      });
      return;
    }

    this.isSubmitting.set(true);
    const payload = this.buildPayload();
    const isEdit = this.mode() === 'edit' && !!this.itemId();

    const request$ = isEdit
      ? this.employeeService.updateEmployee(this.itemId()!, payload)
      : this.employeeService.createEmployee(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.form.markAsPristine();

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate(
            isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
            'Employee saved successfully',
          ),
        });

        if (exitAfterSave || isEdit) {
          void this.router.navigateByUrl(this.returnUrl());
        } else {
          this.onReset();
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail:
            err?.error?.message ||
            this.translationService.translate(
              'common.somethingWentWrong',
              'Failed to save employee',
            ),
        });
      },
    });
  }

  onReset(): void {
    if (this.mode() === 'edit' && this.itemId()) {
      this.loadEmployeeDetail(this.itemId()!);
    } else {
      this.form.reset({
        autoCodeGenerated: true,
        employeeCode: '',
        firstName: '',
        middleName: '',
        lastName: '',
        fullName: '',
        email: '',
        countryId: '',
        phoneNumber: '',
        dob: null,
        doj: null,
        departmentId: null,
        roleId: null,
        designationId: null,
        isActive: true,
      });
      const codeCtrl = this.form.get('employeeCode');
      codeCtrl?.disable({ emitEvent: false });
      codeCtrl?.clearValidators();
      codeCtrl?.updateValueAndValidity({ emitEvent: false });
    }
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
