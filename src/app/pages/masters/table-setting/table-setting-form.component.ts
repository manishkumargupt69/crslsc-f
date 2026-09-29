import { CommonModule, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TABLE_SETTING_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { IndexedDbStoreService, TranslationService } from '@/core/i18n';

/**
 * Enterprise Table Setting Form Component.
 * Faithfully mirrors TMS Frontend TableSettingFormComponent architecture:
 *  - Configures AG Grid column settings per tableKey (e.g. QUICK-CODE, CLIENT-MASTER, etc.)
 *  - Live JSON validation with pretty-printing
 *  - Seamless fetching of existing effective settings from backend
 *  - Invalidation of cached IndexedDB settings upon save
 *  - Strictly adheres to AGENTS.md Rules 1, 4, 6, 9.
 */
@Component({
  selector: 'app-table-setting-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    TextareaModule,
    InputTextModule,
  ],
  templateUrl: './table-setting-form.component.html',
  styleUrl: './table-setting-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableSettingFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly apiClient = inject(ApiClientService);
  private readonly indexedDbStore = inject(IndexedDbStoreService);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  form!: FormGroup;
  readonly jsonError = signal<string>('');
  readonly isSubmitting = signal<boolean>(false);
  readonly isFetching = signal<boolean>(false);

  ngOnInit(): void {
    const navState = history.state;
    const initialTableName = (navState?.tableName || '').trim();

    this.form = this.fb.group({
      tableName: [initialTableName, Validators.required],
      settings: ['', Validators.required],
    });

    this.form
      .get('settings')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.validateJson();
      });

    if (initialTableName) {
      this.fetchCurrentSettings();
    }
  }

  validateJson(): boolean {
    const raw = this.form.get('settings')?.value?.trim();
    if (!raw) {
      this.jsonError.set('');
      return false;
    }
    try {
      JSON.parse(raw);
      this.jsonError.set('');
      return true;
    } catch {
      this.jsonError.set('Invalid JSON — please check the format.');
      return false;
    }
  }

  fetchCurrentSettings(): void {
    const tableName = this.form.get('tableName')?.value?.trim();
    if (!tableName) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please enter a Table Name first.',
      });
      return;
    }

    this.isFetching.set(true);
    this.apiClient
      .post<any>(TABLE_SETTING_ENDPOINTS.GET_EFFECTIVE_SETTING, { tableName })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isFetching.set(false);
          const settings = res?.data?.settings || res?.data;
          if (settings && Array.isArray(settings) && settings.length > 0) {
            this.form.get('settings')?.setValue(JSON.stringify(settings, null, 2));
            this.jsonError.set('');
            this.messageService.add({
              severity: 'info',
              summary: 'Loaded',
              detail: `Loaded ${settings.length} column settings for ${tableName}.`,
            });
          } else {
            this.messageService.add({
              severity: 'info',
              summary: 'Info',
              detail: `No existing settings found for ${tableName}. You can define them now.`,
            });
          }
        },
        error: () => {
          this.isFetching.set(false);
          this.messageService.add({
            severity: 'warn',
            summary: 'Notice',
            detail: `Could not fetch settings for ${tableName}. You can create new settings.`,
          });
        },
      });
  }

  formatJson(): void {
    const raw = this.form.get('settings')?.value?.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      this.form.get('settings')?.setValue(JSON.stringify(parsed, null, 2), {
        emitEvent: false,
      });
      this.jsonError.set('');
    } catch {
      this.jsonError.set('Cannot format — invalid JSON.');
    }
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.validateJson()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please enter valid JSON in settings field.',
      });
      return;
    }

    const raw = this.form.get('settings')?.value?.trim();
    let parsedSettings: any;

    try {
      parsedSettings = JSON.parse(raw);
    } catch {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid JSON',
        detail: 'Invalid JSON format.',
      });
      return;
    }

    const tableName = this.form.get('tableName')?.value?.trim();
    const payload = {
      tableName,
      settings: parsedSettings,
    };

    this.isSubmitting.set(true);
    this.apiClient
      .post<any>(TABLE_SETTING_ENDPOINTS.SAVE, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.isSubmitting.set(false);
          // Invalidate IndexedDB cache so all master lists pick up new columns immediately
          void this.indexedDbStore.deleteTableSetting(tableName);
          void this.indexedDbStore.deleteTableSetting(`en::${tableName}`);

          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res?.message || 'Table setting saved successfully.',
          });
        },
        error: (err: any) => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Error saving table setting.',
          });
        },
      });
  }

  onReset(): void {
    this.form.reset();
    this.jsonError.set('');
  }

  onCancel(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/dashboard']);
    }
  }
}
