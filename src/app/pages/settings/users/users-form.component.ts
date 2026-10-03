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
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import {
  FormFieldComponent,
  FormShellComponent,
  createMasterFormState,
} from '@/shared';
import { BranchLookupItem, CreateUserPayload, RoleLookupItem, UserItem } from './users.models';
import { UsersService } from './users.service';

/** Cross-field validator: confirmPassword must match password */
function matchPasswordValidator(passwordKey: string, confirmKey: string): ValidatorFn {
  return (group: AbstractControl) => {
    const pwd = group.get(passwordKey)?.value;
    const confirm = group.get(confirmKey)?.value;
    if (!pwd && !confirm) return null;
    return pwd === confirm ? null : { passwordMismatch: true };
  };
}

/**
 * Static User Management Form Component.
 * - Section 1: Identity & Contact (name, email, phone, status)
 * - Section 2: Access & Assignment (role, branch)
 * - Section 3: Security credentials (password — add mode only)
 * Signal-First, ChangeDetectionStrategy.OnPush.
 */
@Component({
  selector: 'app-users-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormShellComponent,
    FormFieldComponent,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    TranslatePipe,
  ],
  templateUrl: './users-form.component.html',
  styleUrl: './users-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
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

  readonly returnUrl = signal<string>('/settings/users');
  readonly currentUserId = signal<string | null>(null);

  readonly roles = signal<RoleLookupItem[]>([]);
  readonly branches = signal<BranchLookupItem[]>([]);
  readonly loadingRoles = signal<boolean>(false);
  readonly loadingBranches = signal<boolean>(false);

  form!: FormGroup;

  readonly pageTitle = computed(() =>
    this.translationService.translate('label.user', 'User'),
  );

  ngOnInit(): void {
    this.initForm();
    this.loadLookups();
    this.readNavigationState();
  }

  private initForm(): void {
    this.form = this.fb.group(
      {
        fullName: ['', [Validators.required, Validators.maxLength(150)]],
        email: ['', [Validators.required, Validators.email]],
        phone: ['', [Validators.pattern('^[0-9]{10,12}$')]],
        roleId: [''],
        branchId: [''],
        isActive: [true],
        // Password fields (only validated in add mode)
        password: [''],
        confirmPassword: [''],
      },
      {
        validators: matchPasswordValidator('password', 'confirmPassword'),
      },
    );
  }

  private loadLookups(): void {
    this.loadingRoles.set(true);
    this.usersService
      .getRoles()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (roles) => {
          this.roles.set(roles || []);
          this.loadingRoles.set(false);
        },
        error: () => this.loadingRoles.set(false),
      });

    this.loadingBranches.set(true);
    this.usersService
      .getBranches()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (branches) => {
          this.branches.set(branches || []);
          this.loadingBranches.set(false);
        },
        error: () => this.loadingBranches.set(false),
      });
  }

  private readNavigationState(): void {
    const navState = (typeof window !== 'undefined' ? history.state : null) || {};
    const info = (navState.info || {}) as Record<string, unknown>;

    const returnUrl = (navState.returnUrl as string) || (info['returnUrl'] as string) || '/settings/users';
    this.returnUrl.set(returnUrl);

    const routeMode = this.route.snapshot.data?.['mode'];
    const mode =
      routeMode ||
      navState.mode ||
      info['mode'] ||
      (navState.viewOnly || info['viewOnly'] ? 'view' : 'add');
    this.mode.set(mode as 'add' | 'edit' | 'view');

    // In edit/view mode, password is not required
    if (mode !== 'add') {
      this.form.get('password')?.clearValidators();
      this.form.get('confirmPassword')?.clearValidators();
    } else {
      this.form.get('password')?.setValidators([Validators.required, Validators.minLength(8)]);
      this.form.get('confirmPassword')?.setValidators([Validators.required]);
    }
    this.form.get('password')?.updateValueAndValidity();
    this.form.get('confirmPassword')?.updateValueAndValidity();

    const initVal = navState.initialValue || info['initialValue'];
    const target = Array.isArray(initVal) ? initVal[0] : initVal;

    if (target && typeof target === 'object' && Object.keys(target).length > 0) {
      this.patchFormValues(target as UserItem);
    } else {
      const id = this.route.snapshot.params?.['id'];
      if (id) {
        this.currentUserId.set(id);
        this.usersService
          .getUserById(id)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res) => { if (res?.data) this.patchFormValues(res.data); },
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

  patchFormValues(user: UserItem): void {
    if (!user) return;
    if (user.id) this.currentUserId.set(user.id);

    this.form.patchValue({
      fullName: user.fullName || '',
      email: user.email || '',
      phone: user.phone || '',
      roleId: (user as any).roleId || '',
      branchId: (user as any).branchId || (user as any).locationId || '',
      isActive: user.isActive ?? true,
    });

    if (this.isReadOnly()) this.form.disable();
  }

  onSave(andExit = false): void {
    if (this.isReadOnly()) { this.onCancel(); return; }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const err = this.form.errors?.['passwordMismatch']
        ? 'Passwords do not match.'
        : 'Please fill in all mandatory fields.';
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.t('dialogs.warningTitle'),
        detail: err,
      });
      return;
    }

    const val = this.form.value as {
      fullName: string; email: string; phone: string;
      roleId: string; branchId: string; isActive: boolean;
      password: string;
    };

    const isEdit = this.mode() === 'edit' && !!this.currentUserId();

    const payload: CreateUserPayload = {
      fullName: val.fullName.trim(),
      email: val.email.trim(),
      phone: val.phone?.trim() || undefined,
      roleId: val.roleId || undefined,
      branchId: val.branchId || undefined,
      isActive: val.isActive ?? true,
      ...(this.mode() === 'add' ? { password: val.password } : {}),
    };

    this.isSubmitting.set(true);
    const request$ = isEdit
      ? this.usersService.updateUser(this.currentUserId()!, payload)
      : this.usersService.createUser(payload);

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
          this.currentUserId.set(res.data.id);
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
    } else {
      this.location.back();
    }
  }

  onReset(): void {
    this.form.reset({ isActive: true });
  }
}
