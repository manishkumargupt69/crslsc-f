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
import { ClientItem } from '@pages/masters/clients/clients.models';
import { ClientService } from '@pages/masters/clients/clients.service';

/**
 * Unified Add/Edit/View Master Form for Clients.
 * Uses <app-dynamic-form> with schemaKey="client-master" (supporting repeating tabular addresses).
 */
@Component({
  selector: 'app-clients-form',
  standalone: true,
  imports: [DynamicFormComponent, TranslatePipe],
  templateUrl: './clients-form.component.html',
  styleUrl: './clients-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly clientService = inject(ClientService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  readonly mode = signal<FormNavigationMode>('add');
  readonly initialValue = signal<Record<string, any>>({});
  readonly returnUrl = signal<string>('/masters/clients');
  readonly itemId = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly pageTitle = computed(() => 'label.client');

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
      | FormNavigationState<ClientItem>
      | undefined;

    const historyState = (typeof window !== 'undefined'
      ? window.history.state
      : null) as FormNavigationState<ClientItem> | null;

    const state = navState ?? historyState ?? {};

    const routeId = this.route.snapshot.paramMap.get('id');
    const queryMode = this.route.snapshot.queryParamMap.get('mode') as FormNavigationMode | null;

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
      this.clientService
        .getClientById(String(effectiveId))
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (item) => {
            if (item) {
              this.initialValue.set(item as unknown as Record<string, any>);
            }
          },
          error: (err) => {
            console.error('[ClientsForm] Failed to load record by URL ID:', err);
          },
        });
    }
  }

  onSubmit(formData: Record<string, any>): void {
    this.isSubmitting.set(true);

    const payload: Partial<ClientItem> = {
      clientCode: formData['clientCode'],
      clientName: formData['clientName'],
      email: formData['email'],
      phone: formData['phone'],
      isActive: formData['isActive'] ?? true,
      addresses: formData['addresses'] || [],
    };

    const isEdit = this.mode() === 'edit' && !!this.itemId();
    const request$ = isEdit
      ? this.clientService.updateClient(this.itemId()!, payload)
      : this.clientService.createClient(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const form = this.dynamicFormRef()?.form;
        if (form) {
          form.markAsPristine();
        }

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.t('dialogs.successTitle', 'Success'),
          detail: this.translationService.t(
            isEdit ? 'common.updatedSuccessfully' : 'common.createdSuccessfully',
            'Client saved successfully',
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
            'Failed to save client',
          ),
        });
      },
    });
  }

  onCancel(): void {
    void this.router.navigateByUrl(this.returnUrl());
  }
}
