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
import { BranchItem } from './branches.models';
import { BranchService } from './branches.service';

/**
 * Unified Add/Edit/View Master Form for Branches.
 * Uses <app-dynamic-form> with schemaKey="branch-master".
 */
@Component({
  selector: 'app-branches-form',
  standalone: true,
  imports: [DynamicFormComponent, TranslatePipe],
  templateUrl: './branches-form.component.html',
  styleUrl: './branches-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BranchesFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly router = inject(Router);
  private readonly branchService = inject(BranchService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  readonly mode = signal<FormNavigationMode>('add');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>('/masters/branches');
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
      | FormNavigationState<BranchItem>
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as FormNavigationState<BranchItem> | null;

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
      this.loadBranchDetails(this.itemId()!);
    }
  }

  private loadBranchDetails(id: string): void {
    this.branchService
      .getBranchById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((branch) => {
        if (branch) {
          this.initialValue.set(branch as Record<string, any>);
        }
      });
  }

  onSubmit(formValue: Record<string, any>): void {
    if (this.mode() === 'view') return;

    this.isSubmitting.set(true);

    const isEdit = this.mode() === 'edit' && !!this.itemId();
    const operation$ = isEdit
      ? this.branchService.updateBranch(this.itemId()!, formValue)
      : this.branchService.createBranch(formValue);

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
