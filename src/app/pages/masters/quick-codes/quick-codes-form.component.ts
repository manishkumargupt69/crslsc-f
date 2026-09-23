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
import { QuickCodeItem } from './quick-codes.models';
import { QuickCodeService } from './quick-codes.service';

/**
 * Unified Add/Edit/View Master Form for Quick Codes.
 * Fulfills:
 * - AGENTS.md Rule 3: Form Shell integration via <app-dynamic-form>.
 * - AGENTS.md Rule 7: Unified form page handling add, edit, and view via FormNavigationState.
 * - AGENTS.md Rule 8: Metadata-driven form with schemaKey="quick-code".
 * - AGENTS.md Rule 3: Dirty form checking with ComponentCanDeactivate.
 */
@Component({
  selector: 'app-quick-codes-form',
  standalone: true,
  imports: [DynamicFormComponent, TranslatePipe],
  templateUrl: './quick-codes-form.component.html',
  styleUrl: './quick-codes-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickCodesFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly router = inject(Router);
  private readonly quickCodeService = inject(QuickCodeService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly mode = signal<FormNavigationMode>('add');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>('/masters/quick-codes');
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
      | FormNavigationState<QuickCodeItem>
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as FormNavigationState<QuickCodeItem> | null;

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
      this.initialValue.set(state.initialValue);
      if (!this.itemId() && state.initialValue.id) {
        this.itemId.set(state.initialValue.id);
      }
    }
  }

  onSubmit(formData: Record<string, any>): void {
    this.isSubmitting.set(true);

    const payload: Partial<QuickCodeItem> = {
      codeType: formData['codeType'],
      codeValue: formData['codeValue'],
      moduleName: formData['moduleName'],
      description: formData['description'],
      isActive: formData['isActive'] ?? true,
      sortOrder: Number(formData['sortOrder'] ?? 0),
    };

    const isEdit = this.mode() === 'edit' && !!this.itemId();
    const request$ = isEdit
      ? this.quickCodeService.updateQuickCode(this.itemId()!, payload)
      : this.quickCodeService.createQuickCode(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        // Mark form pristine to allow navigation
        const form = this.dynamicFormRef()?.form;
        if (form) {
          form.markAsPristine();
        }

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.t('dialogs.successTitle', 'Success'),
          detail: this.translationService.t(
            isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
            'Record saved successfully',
          ),
        });

        void this.router.navigateByUrl(this.returnUrl());
      },
      error: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.t('dialogs.errorTitle', 'Error'),
          detail: this.translationService.t(
            'common.somethingWentWrong',
            'Failed to save record',
          ),
        });
      },
    });
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
