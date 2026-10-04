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
import { QuickCodeItem } from '@pages/masters/quick-codes/quick-codes.models';
import { QuickCodeService } from '@pages/masters/quick-codes/quick-codes.service';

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
  private readonly route = inject(ActivatedRoute);
  private readonly quickCodeService = inject(QuickCodeService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly mode = signal<FormNavigationMode>('add');
  readonly schemaKey = signal<string>('quick-code');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>('/masters/quick-codes');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly pageTitle = computed(() => {
    if (this.schemaKey() === 'code-type') {
      return 'dialogs.addCodeType';
    }
    return 'label.quickCode';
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
      | (FormNavigationState<QuickCodeItem> & { schemaKey?: string; master?: string })
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as (FormNavigationState<QuickCodeItem> & { schemaKey?: string; master?: string }) | null;

    const state = navState ?? historyState ?? {};

    // Check URL route parameter /form/:id for direct URL copy-paste/refresh
    const routeId = this.route.snapshot.paramMap.get('id');
    const queryMode = this.route.snapshot.queryParamMap.get('mode') as FormNavigationMode | null;

    if (state.schemaKey) {
      this.schemaKey.set(state.schemaKey);
    } else if (state.master === 'codeType') {
      this.schemaKey.set('code-type');
    }

    if (queryMode) {
      this.mode.set(queryMode);
    } else if (state.mode) {
      this.mode.set(state.mode);
    } else if (state.viewOnly) {
      this.mode.set('view');
    } else if (routeId) {
      this.mode.set('edit');
    }

    if (state.returnUrl) {
      this.returnUrl.set(state.returnUrl);
    }

    const effectiveId = routeId ?? state.id ?? null;
    if (effectiveId) {
      this.itemId.set(String(effectiveId));
    }

    if (state.initialValue && Object.keys(state.initialValue).length > 0) {
      this.initialValue.set(state.initialValue);
      if (!this.itemId() && state.initialValue.id) {
        this.itemId.set(state.initialValue.id);
      }
    } else if (effectiveId) {
      // Direct load via URL /form/:id
      this.quickCodeService
        .getQuickCodeById(String(effectiveId))
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (item) => {
            if (item) {
              this.initialValue.set(item as unknown as Record<string, any>);
            }
          },
          error: (err) => {
            console.error('[QuickCodesForm] Failed to load record by URL ID:', err);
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

    const isCodeType = this.schemaKey() === 'code-type';
    const payload: Partial<QuickCodeItem> = isCodeType
      ? {
          codeType: formData['key'] || formData['codeType'] || 'GENERAL',
          codeValue: formData['key'] || formData['codeType'] || '',
          description: formData['description'] || '',
          isActive: true,
        }
      : {
          codeType: formData['codeType'],
          codeValue: formData['codeValue'],
          moduleName: formData['moduleName'],
          description: formData['description'],
          isActive: formData['isActive'] ?? true,
        };

    const isEdit = this.mode() === 'edit' && !!this.itemId();
    const request$ = isEdit
      ? this.quickCodeService.updateQuickCode(this.itemId()!, payload)
      : this.quickCodeService.createQuickCode(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        const form = this.dynamicFormRef()?.form;
        if (form) {
          form.markAsPristine();
        }

        const msgDetail = this.translationService.t(
          isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
          'Record saved successfully',
        );

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.t('dialogs.successTitle', 'Success'),
          detail: msgDetail,
        });

        if (options.exitOnComplete) {
          void this.router.navigateByUrl(this.returnUrl());
        } else {
          // On Save and Stay (in Add mode), reset form to allow adding next item, exactly like TMS dynamicFormRef?.onReset()
          this.dynamicFormRef()?.onReset();
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.t('dialogs.errorTitle', 'Error'),
          detail: this.translationService.t(
            'common.somethingWentWrong',
            'Failed to save quick code',
          ),
        });
      },
    });
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
