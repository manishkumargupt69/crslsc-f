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
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import {
  ComponentCanDeactivate,
  FormNavigationMode,
  FormNavigationState,
} from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { DynamicFormComponent } from '@/shared/dynamic-form';
import { UserItem } from './users.models';
import { UsersService } from './users.service';

/**
 * Unified Add/Edit/View Master Form for User Management.
 * Uses <app-dynamic-form> with schemaKey="user-master".
 */
@Component({
  selector: 'app-users-form',
  standalone: true,
  imports: [DynamicFormComponent, TranslatePipe],
  templateUrl: './users-form.component.html',
  styleUrl: './users-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly router = inject(Router);
  private readonly usersService = inject(UsersService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  readonly mode = signal<FormNavigationMode>('add');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>('/settings/users');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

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
    const form = this.dynamicFormRef()?.form;
    if (!form || this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !form.dirty;
  }

  private extractNavigationState(): void {
    const nav = this.router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as
      | FormNavigationState<UserItem>
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as FormNavigationState<UserItem> | null;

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
      this.initialValue.set(state.initialValue as Record<string, any>);
    } else if (this.itemId()) {
      this.loadUserDetails(this.itemId()!);
    }
  }

  private loadUserDetails(id: string): void {
    this.usersService
      .getUserById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => {
        if (user) {
          this.initialValue.set(user as Record<string, any>);
        }
      });
  }

  onSubmit(formValue: Record<string, any>): void {
    if (this.mode() === 'view') return;

    this.isSubmitting.set(true);

    const isEdit = this.mode() === 'edit' && !!this.itemId();
    const operation$ = isEdit
      ? this.usersService.updateUser(this.itemId()!, formValue)
      : this.usersService.createUser(formValue);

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

        const form = this.dynamicFormRef()?.form;
        if (form) {
          form.markAsPristine();
        }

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
}
