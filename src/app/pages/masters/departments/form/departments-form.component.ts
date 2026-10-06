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
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { ComponentCanDeactivate, FormNavigationMode } from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { DynamicFormComponent } from '@/shared/dynamic-form';
import { SessionStore } from '@/core/session';
import { DepartmentItem } from '../departments.models';
import { DepartmentsService } from '../departments.service';

/**
 * Enterprise Department Master Form Component.
 * Integrates:
 * - DynamicFormComponent with schemaKey="department" (reusing FormShell & FormField wrappers).
 * - Add (Save & Stay, Save & Exit), Edit (Update), and View (Read-Only) lifecycles.
 * - Detail fetching when navigating directly to parameterized route /form/:id without state.
 * - ComponentCanDeactivate dirty form check.
 */
@Component({
  selector: 'app-departments-form',
  standalone: true,
  imports: [DynamicFormComponent],
  templateUrl: './departments-form.component.html',
  styleUrl: './departments-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepartmentsFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly departmentsService = inject(DepartmentsService);
  private readonly sessionStore = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly mode = signal<FormNavigationMode>('add');
  readonly departmentId = signal<string | null>(null);
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>(ROUTE_ENDPOINTS.MASTERS.GLOBAL.DEPARTMENTS.LIST);
  readonly isSubmitting = signal<boolean>(false);
  readonly isLoading = signal<boolean>(false);

  readonly pageTitle = computed(() => {
    switch (this.mode()) {
      case 'edit':
        return 'buttons.edit';
      case 'view':
        return 'buttons.view';
      default:
        return 'buttons.add';
    }
  });

  ngOnInit(): void {
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    if (this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    const form = this.dynamicFormRef()?.form;
    return !form || !form.dirty;
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as any;
    const historyState = (typeof window !== 'undefined' ? window.history.state : null) as any;
    const state = navState ?? historyState ?? {};
    const info = state.info ?? state;

    const routeId = this.route.snapshot.paramMap.get('id');
    const queryMode = this.route.snapshot.queryParamMap.get('mode') as FormNavigationMode | null;

    if (queryMode) {
      this.mode.set(queryMode);
    } else if (info.viewOnly) {
      this.mode.set('view');
    } else if (routeId) {
      this.mode.set('edit');
    } else if (info.mode) {
      this.mode.set(info.mode);
    } else {
      this.mode.set('add');
    }

    if (info.returnUrl) {
      this.returnUrl.set(info.returnUrl);
    }

    const effectiveId = routeId || info.id || info.initialValue?.id;
    if (effectiveId) {
      this.departmentId.set(String(effectiveId));
    }

    if (info.initialValue && Object.keys(info.initialValue).length > 0) {
      this.initialValue.set(info.initialValue);
    } else if (effectiveId && this.mode() !== 'add') {
      this.loadDepartmentDetail(String(effectiveId));
    }
  }

  private loadDepartmentDetail(id: string): void {
    this.isLoading.set(true);
    this.departmentsService
      .getDepartmentById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.isLoading.set(false);
          if (data) {
            this.initialValue.set({
              id: data.id,
              name: data.name,
              description: data.description || '',
              hodId: data.hodId || data.hod?.id || '',
            });
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          console.error('[DepartmentsForm] Failed to load department details:', err);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail:
              err?.error?.message ||
              this.translationService.translate(
                'common.somethingWentWrong',
                'Failed to load department details',
              ),
          });
        },
      });
  }

  onSaveAndStay(formData: Record<string, any>): void {
    this.saveDepartment(formData, true);
  }

  onSaveAndExit(formData: Record<string, any>): void {
    this.saveDepartment(formData, false);
  }

  private saveDepartment(formData: Record<string, any>, stay: boolean): void {
    if (this.mode() === 'view') {
      this.onCancel();
      return;
    }

    this.isSubmitting.set(true);

    const isEdit = this.mode() === 'edit';
    const id = this.departmentId();

    const activeCompanyId =
      this.sessionStore.companyId() ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('selectCompanyId') : null) ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('selectedCompanyId') : null) ||
      (this.sessionStore.user() as any)?.defaultCompanyId ||
      (this.sessionStore.user() as any)?.userCompany?.[0]?.companyId ||
      this.initialValue()?.['companyId'] ||
      this.initialValue()?.['company'];

    const payload: Record<string, any> = {
      name: formData['name']?.trim(),
      description: formData['description']?.trim() || undefined,
      hodId: formData['hodId'] || undefined,
    };

    if (activeCompanyId) {
      payload['company'] = activeCompanyId;
      payload['companyId'] = activeCompanyId;
    }

    if (this.initialValue()?.['clientId']) {
      payload['clientId'] = this.initialValue()?.['clientId'];
    }

    const req$ =
      isEdit && id
        ? this.departmentsService.updateDepartment(id, payload)
        : this.departmentsService.createDepartment(payload);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const form = this.dynamicFormRef()?.form;
        if (form) form.markAsPristine();

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: isEdit
            ? this.translationService.translate(
                'common.updatedSuccessfully',
                'Department updated successfully',
              )
            : this.translationService.translate(
                'common.createdSuccessfully',
                'Department created successfully',
              ),
        });

        if (stay) {
          if (form) {
            form.reset();
            form.markAsPristine();
            form.markAsUntouched();
          }
        } else {
          void this.router.navigateByUrl(this.returnUrl());
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        console.error('[DepartmentsForm] Save failed:', err);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail:
            err?.error?.message ||
            this.translationService.translate(
              'common.somethingWentWrong',
              'Failed to save department',
            ),
        });
      },
    });
  }

  onCancel(): void {
    const form = this.dynamicFormRef()?.form;
    if (form) form.markAsPristine();
    void this.router.navigateByUrl(this.returnUrl());
  }

  onReset(): void {
    const form = this.dynamicFormRef()?.form;
    if (form) {
      form.reset();
      form.markAsPristine();
      form.markAsUntouched();
    }
  }
}
