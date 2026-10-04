import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { DynamicFormComponent } from '@/shared/dynamic-form';
import { EmployeeItem } from '../employee.models';
import { EmployeeService } from '../employee.service';

/**
 * Unified Add/Edit/View Form Screen for Employee Master.
 * Uses <app-dynamic-form> with schemaKey="employee".
 * Follows AGENTS.md Rule 3 (Universal Form Shell) and Rule 7 (Unified Form Routing).
 * Handles:
 * - Add: Save (save and stay) & Save and Exit
 * - Edit: Update
 * - View: Read-only, hidden action footer
 */
@Component({
  selector: 'app-employee-form',
  standalone: true,
  imports: [DynamicFormComponent, TranslatePipe],
  templateUrl: './employee-form.component.html',
  styleUrl: './employee-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly employeeService = inject(EmployeeService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  readonly mode = signal<FormNavigationMode>('add');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>('/masters/employee');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly pageTitle = computed(() => 'label.employee');

  ngOnInit(): void {
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    const form = this.dynamicFormRef()?.form;
    if (!form || this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !form.dirty;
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
    }

    const initVal = info.initialValue;
    if (initVal && Object.keys(initVal).length > 0) {
      this.initialValue.set(initVal);
    } else if (effectiveId) {
      this.employeeService
        .getEmployeeById(String(effectiveId))
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (item) => {
            if (item) {
              this.initialValue.set(item as unknown as Record<string, any>);
            }
          },
          error: (err) => {
            console.error('[EmployeeForm] Failed to load record by URL ID:', err);
          },
        });
    }
  }

  private buildPayload(formData: Record<string, any>): Record<string, any> {
    const isAutoCode = formData['autoCodeGenerated'] ?? true;
    return {
      autoCodeGenerated: isAutoCode,
      ...(isAutoCode ? {} : { employeeCode: (formData['employeeCode'] || '').toUpperCase() }),
      firstName: formData['firstName'],
      middleName: formData['middleName'] || undefined,
      lastName: formData['lastName'],
      fullName: formData['fullName'] || undefined,
      email: formData['email'],
      phoneNumber: formData['phoneNumber'],
      dob: formData['dob'] ? new Date(formData['dob']).toISOString() : undefined,
      doj: formData['doj'] ? new Date(formData['doj']).toISOString() : undefined,
      departmentId: formData['departmentId'],
      roleId: formData['roleId'],
      designationId: formData['designationId'],
      isActive: formData['isActive'] ?? true,
    };
  }

  onSaveAndStay(formData: Record<string, any>): void {
    this.isSubmitting.set(true);
    const payload = this.buildPayload(formData);

    this.employeeService
      .createEmployee(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail: this.translationService.translate('common.createdSuccessfully', 'Employee created successfully'),
          });
          this.dynamicFormRef()?.onReset();
        },
        error: () => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: this.translationService.translate('common.somethingWentWrong', 'Failed to create employee'),
          });
        },
      });
  }

  onSaveAndExit(formData: Record<string, any>): void {
    this.isSubmitting.set(true);
    const payload = this.buildPayload(formData);
    const isEdit = this.mode() === 'edit' && !!this.itemId();

    const request$ = isEdit
      ? this.employeeService.updateEmployee(this.itemId()!, payload)
      : this.employeeService.createEmployee(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const form = this.dynamicFormRef()?.form;
        if (form) {
          form.markAsPristine();
        }

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate(
            isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
            'Employee saved successfully',
          ),
        });

        void this.router.navigateByUrl(this.returnUrl());
      },
      error: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate('common.somethingWentWrong', 'Failed to save employee'),
        });
      },
    });
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }

  onReset(): void {
    this.dynamicFormRef()?.onReset();
  }
}
