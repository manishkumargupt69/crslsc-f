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
import { ComponentCanDeactivate, FormNavigationMode } from '@/core/guards';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { DynamicFormComponent } from '@/shared/dynamic-form';
import { GeoMastersService, GeoMasterType } from '@pages/masters/geo-masters.service';
import { GlobalMastersService, GlobalMasterType } from '@pages/masters/global-masters.service';

/**
 * Universal Master Form Screen for Global and Geo Master entities.
 * Enforces:
 * - AGENTS.md Rule 3: Form Shell integration via <app-dynamic-form>.
 * - AGENTS.md Rule 7: Unified form page handling add, edit, and view modes.
 * - AGENTS.md Rule 8: Metadata-driven form with MasterFieldConfigService.
 * - AGENTS.md Rule 3: Dirty form checking with ComponentCanDeactivate.
 */
@Component({
  selector: 'app-generic-master-form',
  standalone: true,
  imports: [DynamicFormComponent, TranslatePipe],
  templateUrl: './generic-master-form.component.html',
  styleUrl: './generic-master-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GenericMasterFormComponent implements OnInit, ComponentCanDeactivate {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly globalMastersService = inject(GlobalMastersService);
  private readonly geoMastersService = inject(GeoMastersService);
  private readonly messageService = inject(MessageService);
  private readonly translationService = inject(TranslationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dynamicFormRef = viewChild(DynamicFormComponent);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly mode = signal<FormNavigationMode>('add');
  readonly schemaKey = signal<string>('');
  readonly titleKey = signal<string>('');
  readonly returnUrl = signal<string>('/');
  readonly masterCategory = signal<'global' | 'geo'>('global');
  readonly masterType = signal<string>('');
  readonly itemId = signal<string | null>(null);
  readonly initialValue = signal<Record<string, any>>({});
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
    this.extractRouteAndState();
  }

  canDeactivate(): boolean {
    const form = this.dynamicFormRef()?.form;
    if (!form || this.mode() === 'view' || this.isSubmitting()) {
      return true;
    }
    return !form.dirty;
  }

  private extractRouteAndState(): void {
    const data = this.route.snapshot.data;
    if (data['schemaKey']) this.schemaKey.set(data['schemaKey']);
    if (data['titleKey']) this.titleKey.set(data['titleKey']);
    if (data['returnUrl']) this.returnUrl.set(data['returnUrl']);
    if (data['masterCategory']) this.masterCategory.set(data['masterCategory']);
    if (data['masterType']) this.masterType.set(data['masterType']);

    const nav = this.router.getCurrentNavigation();
    const navState = (nav?.extras?.info ?? nav?.extras?.state) as any;
    const historyState = (typeof window !== 'undefined' ? window.history.state : null) as any;
    const state = navState ?? historyState ?? {};

    const url = this.router.url;
    if (url.includes('/view')) {
      this.mode.set('view');
    } else if (url.includes('/edit')) {
      this.mode.set('edit');
    } else {
      this.mode.set('add');
    }

    const idFromParam = this.route.snapshot.paramMap.get('id');
    const id = idFromParam || state.initialValue?.id || state.initialValue?.code;
    if (id) {
      this.itemId.set(id);
    }

    if (state.initialValue) {
      this.initialValue.set(state.initialValue);
    } else if (id && this.mode() !== 'add') {
      this.fetchDetail(id);
    }
  }

  private fetchDetail(id: string): void {
    const category = this.masterCategory();
    const type = this.masterType();

    const req$ =
      category === 'geo'
        ? this.geoMastersService.getById(type as GeoMasterType, id)
        : this.globalMastersService.getById(type as GlobalMasterType, id);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: any) => {
        const val = res?.data?.data || res?.data || res;
        this.initialValue.set(val);
      },
      error: () => {
        // Continue with blank initial value
      },
    });
  }

  onSubmit(formData: Record<string, any>): void {
    if (this.mode() === 'view') {
      this.onCancel();
      return;
    }

    this.isSubmitting.set(true);

    const category = this.masterCategory();
    const type = this.masterType();
    const id = this.itemId();

    const req$ =
      this.mode() === 'edit' && id
        ? category === 'geo'
          ? this.geoMastersService.update(type as GeoMasterType, id, formData)
          : this.globalMastersService.update(type as GlobalMasterType, id, formData)
        : category === 'geo'
        ? this.geoMastersService.add(type as GeoMasterType, formData)
        : this.globalMastersService.add(type as GlobalMasterType, formData);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: any) => {
        this.isSubmitting.set(false);
        const form = this.dynamicFormRef()?.form;
        if (form) form.markAsPristine();

        this.messageService.add({
          severity: 'success',
          summary: this.translationService.translate('dialogs.successTitle'),
          detail:
            this.mode() === 'edit'
              ? this.translationService.translate('common.updatedSuccessfully')
              : this.translationService.translate('common.createdSuccessfully'),
        });

        void this.router.navigateByUrl(this.returnUrl());
      },
      error: (err: any) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: this.translationService.translate('dialogs.errorTitle'),
          detail: err?.error?.message || this.translationService.translate('common.somethingWentWrong'),
        });
      },
    });
  }

  onCancel(): void {
    const form = this.dynamicFormRef()?.form;
    if (form) form.markAsPristine();
    void this.router.navigateByUrl(this.returnUrl());
  }
}
