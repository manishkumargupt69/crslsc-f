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
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { FormFieldComponent, FormShellComponent } from '@/shared';
import {
  PermissionItem,
  PermissionMatrixGroup,
  RoleItem,
} from './roles.models';
import { RolesService } from './roles.service';

/**
 * Roles & Permission Matrix Form Screen.
 * Fulfills:
 * - AGENTS.md Rule 3: Reuses <app-form-shell> and <app-form-field>.
 * - AGENTS.md Rule 1 & 2: Signal-Driven reactive state.
 */
@Component({
  selector: 'app-roles-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    FormShellComponent,
    FormFieldComponent,
    InputTextModule,
    TextareaModule,
    ToggleSwitchModule,
    CheckboxModule,
    ButtonModule,
    TranslatePipe,
  ],
  templateUrl: './roles-form.component.html',
  styleUrl: './roles-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly rolesService = inject(RolesService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = signal<FormNavigationMode>('add');
  readonly returnUrl = signal<string>('/settings/roles');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly isSystemRole = signal<boolean>(false);

  readonly permissionGroups = signal<PermissionMatrixGroup[]>([]);
  readonly selectedPermissions = signal<Set<string>>(new Set());
  private initialPermissionsSet: Set<string> = new Set();

  readonly form: FormGroup = this.fb.group({
    roleCode: [
      '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(50)],
    ],
    roleName: [
      '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(100)],
    ],
    description: ['', [Validators.maxLength(300)]],
    isActive: [true],
  });

  readonly isReadOnly = computed(() => this.mode() === 'view');

  readonly totalSelectedCount = computed(
    () => this.selectedPermissions().size,
  );

  ngOnInit(): void {
    this.loadPermissionMatrix();
    this.extractNavigationState();
  }

  canDeactivate(): boolean {
    if (this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }

    const formDirty = this.form.dirty;
    const permissionsDirty = !this.arePermissionSetsEqual(
      this.initialPermissionsSet,
      this.selectedPermissions(),
    );

    return !formDirty && !permissionsDirty;
  }

  private loadPermissionMatrix(): void {
    this.rolesService
      .getAvailablePermissions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((groups) => {
        this.permissionGroups.set(groups);
      });
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as
      | FormNavigationState<RoleItem>
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as FormNavigationState<RoleItem> | null;

    const state = navState ?? historyState ?? {};

    if (state.mode) {
      this.mode.set(state.mode);
    } else if (state.viewOnly) {
      this.mode.set('view');
    }

    if (state.returnUrl) {
      this.returnUrl.set(state.returnUrl);
    }

    if (state.id) {
      this.itemId.set(String(state.id));
    }

    if (state.initialValue) {
      this.populateForm(state.initialValue as RoleItem);
    } else if (this.itemId()) {
      this.loadRoleDetails(this.itemId()!);
    }

    if (this.isReadOnly()) {
      this.form.disable();
    }
  }

  private loadRoleDetails(id: string): void {
    this.rolesService
      .getRoleById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((role) => {
        if (role) {
          this.populateForm(role);
          if (this.isReadOnly()) {
            this.form.disable();
          }
        }
      });
  }

  private populateForm(role: RoleItem): void {
    this.isSystemRole.set(role.isSystemRole ?? false);
    this.form.patchValue({
      roleCode: role.roleCode,
      roleName: role.roleName,
      description: role.description,
      isActive: role.isActive ?? true,
    });

    const perms = new Set<string>(role.permissions || []);
    this.selectedPermissions.set(perms);
    this.initialPermissionsSet = new Set(perms);

    if (this.mode() === 'edit' && role.isSystemRole) {
      this.form.get('roleCode')?.disable();
    }
  }

  isPermissionSelected(code: string): boolean {
    return this.selectedPermissions().has(code);
  }

  togglePermission(code: string): void {
    if (this.isReadOnly()) return;

    const updated = new Set(this.selectedPermissions());
    if (updated.has(code)) {
      updated.delete(code);
    } else {
      updated.add(code);
    }
    this.selectedPermissions.set(updated);
  }

  isModuleAllSelected(group: PermissionMatrixGroup): boolean {
    if (!group.permissions.length) return false;
    const current = this.selectedPermissions();
    return group.permissions.every((p) => current.has(p.code));
  }

  toggleModulePermissions(group: PermissionMatrixGroup): void {
    if (this.isReadOnly()) return;

    const allSelected = this.isModuleAllSelected(group);
    const updated = new Set(this.selectedPermissions());

    if (allSelected) {
      group.permissions.forEach((p) => updated.delete(p.code));
    } else {
      group.permissions.forEach((p) => updated.add(p.code));
    }

    this.selectedPermissions.set(updated);
  }

  onSubmit(): void {
    if (this.isReadOnly()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    const formRaw = this.form.getRawValue();
    const rolePayload: Partial<RoleItem> = {
      roleCode: formRaw.roleCode,
      roleName: formRaw.roleName,
      description: formRaw.description,
      isActive: formRaw.isActive,
      permissions: Array.from(this.selectedPermissions()),
    };

    const isEdit = this.mode() === 'edit' && !!this.itemId();
    const operation$ = isEdit
      ? this.rolesService.updateRole(this.itemId()!, rolePayload)
      : this.rolesService.createRole(rolePayload);

    operation$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const detailKey = isEdit
          ? 'common.updatedSuccessfully'
          : 'common.createdSuccessfully';

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.t('dialogs.successTitle'),
          detail: this.translationService.t(detailKey),
        });

        this.form.markAsPristine();
        this.initialPermissionsSet = new Set(this.selectedPermissions());
        void this.router.navigateByUrl(this.returnUrl());
      },
      error: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.t('dialogs.errorTitle'),
          detail: this.translationService.t('common.somethingWentWrong'),
        });
      },
    });
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }

  onReset(): void {
    if (this.isReadOnly()) return;
    this.form.reset({
      isActive: true,
    });
    this.selectedPermissions.set(new Set(this.initialPermissionsSet));
  }

  private arePermissionSetsEqual(setA: Set<string>, setB: Set<string>): boolean {
    if (setA.size !== setB.size) return false;
    for (const item of setA) {
      if (!setB.has(item)) return false;
    }
    return true;
  }
}
