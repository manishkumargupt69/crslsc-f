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
import { TranslationService } from '@/core/i18n';
import { DynamicFormComponent } from '@/shared/dynamic-form';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { RoleItem } from '../role.models';
import { RoleService } from '../role.service';

/**
 * Global Role Master Form Component (Add / Edit / View).
 * Follows:
 * - AGENTS.md Rule 3: Universal Form Shell & Field wrappers via <app-dynamic-form>.
 * - AGENTS.md Rule 7 & 8: Unified form page handling add, edit, and view via FormNavigationState.
 * - AGENTS.md Rule 8: Metadata-driven form with schemaKey="role".
 * - Confirmed TMS behavior: strictly roleName and admin checkbox.
 */
@Component({
  selector: 'app-role-form',
  standalone: true,
  imports: [DynamicFormComponent],
  templateUrl: './role-form.component.html',
  styleUrl: './role-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly roleService = inject(RoleService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly mode = signal<FormNavigationMode>('add');
  readonly schemaKey = signal<string>('role');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>(ROUTE_ENDPOINTS.MASTERS.GLOBAL.ROLES.LIST);
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly isReadOnly = computed(() => this.mode() === 'view');

  readonly pageTitle = computed(() => {
    if (this.mode() === 'view') {
      return this.translationService.translate('navbar.roleMaster', 'Role Master') + ' - ' +
        this.translationService.translate('buttons.viewOnly', 'View Only');
    }
    if (this.mode() === 'edit') {
      return this.translationService.translate('navbar.roleMaster', 'Role Master') + ' - ' +
        this.translationService.translate('buttons.editMode', 'Edit Mode');
    }
    return this.translationService.translate('navbar.roleMaster', 'Role Master');
  });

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
      | (FormNavigationState<RoleItem> & { master?: string })
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as (FormNavigationState<RoleItem> & { master?: string; info?: any }) | null;

    const info = navState ?? historyState?.info ?? historyState ?? {};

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

    if (info.initialValue && Object.keys(info.initialValue).length > 0) {
      this.initialValue.set(info.initialValue);
    } else if (effectiveId) {
      // Direct load by route ID (/form/:id)
      this.roleService
        .getRoleById(String(effectiveId))
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (item) => {
            if (item) {
              this.initialValue.set(item as unknown as Record<string, any>);
            }
          },
          error: (err) => {
            console.error('[RoleForm] Failed to load role by URL ID:', err);
            this.messageService.add({
              severity: 'error',
              summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
              detail: this.translationService.translate(
                'common.somethingWentWrong',
                'Failed to load role details',
              ),
            });
          },
        });
    }
  }

  onSave(formData: Record<string, any>): void {
    this.saveRecord(formData, { exitOnComplete: false });
  }

  onSaveAndExit(formData: Record<string, any>): void {
    this.saveRecord(formData, { exitOnComplete: true });
  }

  onSubmit(formData: Record<string, any>): void {
    this.saveRecord(formData, { exitOnComplete: true });
  }

  private saveRecord(
    formData: Record<string, any>,
    options: { exitOnComplete: boolean },
  ): void {
    this.isSubmitting.set(true);

    const payload: Partial<RoleItem> = {
      roleName: formData['roleName'],
      admin: !!formData['admin'],
    };

    const isEdit = this.mode() === 'edit' && !!this.itemId();
    const request$ = isEdit
      ? this.roleService.updateRole(this.itemId()!, payload)
      : this.roleService.createRole(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const form = this.dynamicFormRef()?.form;
        if (form) {
          form.markAsPristine();
        }

        const msgDetail = this.translationService.translate(
          isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
          'Record saved successfully',
        );

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: msgDetail,
        });

        if (options.exitOnComplete) {
          void this.router.navigateByUrl(this.returnUrl());
        } else {
          this.dynamicFormRef()?.onReset();
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate(
            'common.somethingWentWrong',
            'Failed to save role',
          ),
        });
      },
    });
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
