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
import { SessionStore } from '@/core/session';
import { DynamicFormComponent } from '@/shared/dynamic-form';
import { ClientItem } from '@pages/masters/clients/clients.models';
import { ClientService } from '@pages/masters/clients/clients.service';

/**
 * Unified Add/Edit/View Master Form for Clients.
 * Uses <app-dynamic-form> with schemaKey="client".
 * Supports:
 * - Save (Save and Stay) on Add: creates record and resets form.
 * - Save and Exit on Add: creates record and navigates to returnUrl.
 * - Update on Edit: updates record and navigates to returnUrl.
 * - View mode: read-only fields and hidden action footer.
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
  private readonly sessionStore = inject(SessionStore);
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

  private buildPayload(formData: Record<string, any>): Record<string, any> {
    const payload: Record<string, any> = {
      name: formData['name'],
      displayName: formData['displayName'],
      mobile: formData['mobile'],
      email: formData['email'],
      employeeCount: formData['employeeCount'] !== undefined && formData['employeeCount'] !== null ? Number(formData['employeeCount']) : undefined,
      address1: formData['address1'],
      address2: formData['address2'],
      stateId: formData['stateId'],
      cityId: formData['cityId'],
      panNo: formData['panNo'],
      gstNo: formData['gstNo'],
      tanNo: formData['tanNo'],
      isActive: formData['isActive'] ?? true,
    };

    // Special client 1000 components mapping payload support
    const currentClientId = String(this.sessionStore.clientId() ?? '');
    if (currentClientId === '1000' && formData['components']) {
      payload['components'] = formData['components'];
    }

    return payload;
  }

  onSaveAndStay(formData: Record<string, any>): void {
    this.isSubmitting.set(true);
    const payload = this.buildPayload(formData);

    this.clientService
      .createClient(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail: this.translationService.translate('common.createdSuccessfully', 'Client created successfully'),
          });
          // Reset form to remain on screen for another entry
          this.dynamicFormRef()?.onReset();
        },
        error: () => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: this.translationService.translate('common.somethingWentWrong', 'Failed to create client'),
          });
        },
      });
  }

  onSaveAndExit(formData: Record<string, any>): void {
    this.isSubmitting.set(true);
    const payload = this.buildPayload(formData);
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
          summary: this.translationService.translate('dialogs.successTitle', 'Success'),
          detail: this.translationService.translate(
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
          summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
          detail: this.translationService.translate('common.somethingWentWrong', 'Failed to save client'),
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
