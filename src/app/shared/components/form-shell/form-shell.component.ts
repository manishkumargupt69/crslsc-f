import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { ComponentCanDeactivate, FormNavigationMode } from '@/core/guards/guard.models';
import { TranslatePipe } from '@/core/i18n';
import { SessionStore } from '@/core/session';

/**
 * Universal Form Shell Component.
 * Enforces AGENTS.md Rule 3.A:
 *  - Responsive card container & consistent layout grid
 *  - Form header with title, subtitle, back button, and mode badge (Add, Edit, View Only)
 *  - Sticky bottom action bar with Save/Submit, Cancel, and Reset buttons
 *  - Automatic [loading] and [disabled] binding on submit buttons
 *  - ComponentCanDeactivate dirty form check integration
 */
@Component({
  selector: 'app-form-shell',
  standalone: true,
  imports: [ButtonModule, BadgeModule, TooltipModule, TranslatePipe],
  templateUrl: './form-shell.component.html',
  styleUrl: './form-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormShellComponent implements ComponentCanDeactivate {
  private readonly router = inject(Router);
  private readonly sessionStore = inject(SessionStore, { optional: true });

  // ── Inputs (Signal-based per Rule 1) ──────────────────────────────────────
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly company = input<string>();
  readonly mode = input<FormNavigationMode>('add');
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly formGroup = input<FormGroup | null>(null);
  readonly showBack = input<boolean>(true);
  readonly backUrl = input<string>();
  readonly showReset = input<boolean>(true);
  readonly showCancel = input<boolean>(true);
  readonly showSave = input<boolean | null>(null);
  readonly showSaveAndExit = input<boolean>(true);
  readonly showSubmit = input<boolean>(false);
  readonly showSubmitButton = input<boolean>(false);
  readonly autoNavigateOnCancel = input<boolean>(true);
  readonly saveLabel = input<string>();
  readonly saveAndExitLabel = input<string>();
  readonly submitLabel = input<string>();
  readonly cancelLabel = input<string>();
  readonly resetLabel = input<string>();
  readonly saveIcon = input<string>('pi pi-check');
  readonly saveAndExitIcon = input<string>('pi pi-save');
  readonly submitIcon = input<string>('pi pi-send');

  // ── Outputs (Signal-based per Rule 1) ─────────────────────────────────────
  readonly save = output<void>();
  readonly saveAndExit = output<void>();
  readonly submit = output<void>();
  readonly cancel = output<void>();
  readonly reset = output<void>();
  readonly back = output<void>();

  // ── Computeds ─────────────────────────────────────────────────────────────
  readonly isReadOnly = computed(() => this.mode() === 'view');

  readonly canShowSave = computed(() => {
    if (this.showSave() !== null && this.showSave() !== undefined) {
      return this.showSave()!;
    }
    return this.mode() === 'add';
  });

  readonly canShowSubmit = computed(
    () => this.showSubmit() || this.showSubmitButton(),
  );

  readonly effectiveSaveAndExitLabel = computed(() => {
    if (this.saveAndExitLabel()) {
      return this.saveAndExitLabel()!;
    }
    return this.mode() === 'add' ? 'buttons.saveAndExit' : 'buttons.update';
  });

  readonly companyName = computed(
    () => this.company() || this.sessionStore?.activeCompany()?.name || 'CSRLSC Logistics',
  );

  readonly badgeConfig = computed(() => {
    switch (this.mode()) {
      case 'edit':
        return {
          labelKey: 'common.edit',
          defaultLabel: 'Edit',
          severity: 'warn' as const,
          icon: 'pi pi-pencil',
        };
      case 'view':
        return {
          labelKey: 'common.view',
          defaultLabel: 'View Only',
          severity: 'secondary' as const,
          icon: 'pi pi-lock',
        };
      case 'add':
      default:
        return {
          labelKey: 'common.add',
          defaultLabel: 'Add',
          severity: 'success' as const,
          icon: 'pi pi-plus-circle',
        };
    }
  });

  // ── Action Handlers ───────────────────────────────────────────────────────

  onSave(): void {
    if (!this.disabled() && !this.loading() && !this.isReadOnly()) {
      this.save.emit();
    }
  }

  onSaveAndExit(): void {
    if (!this.disabled() && !this.loading() && !this.isReadOnly()) {
      this.saveAndExit.emit();
    }
  }

  onSubmit(): void {
    if (!this.disabled() && !this.loading() && !this.isReadOnly()) {
      this.submit.emit();
    }
  }

  onCancel(): void {
    this.cancel.emit();
    if (this.autoNavigateOnCancel()) {
      this.handleNavigationBack();
    }
  }

  onReset(): void {
    const fg = this.formGroup();
    if (fg && !this.isReadOnly()) {
      fg.reset();
      fg.markAsPristine();
      fg.markAsUntouched();
    }
    this.reset.emit();
  }

  onBack(): void {
    this.back.emit();
    if (this.autoNavigateOnCancel()) {
      this.handleNavigationBack();
    }
  }

  private handleNavigationBack(): void {
    const url = this.backUrl();
    if (url) {
      void this.router.navigate([url]);
    } else if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    } else {
      void this.router.navigate(['/dashboard']);
    }
  }

  /**
   * ComponentCanDeactivate contract for unsavedChangesGuard.
   * Allows deactivation only if form is not dirty or read-only.
   */
  canDeactivate(): boolean {
    if (this.isReadOnly()) return true;
    const fg = this.formGroup();
    return !fg || !fg.dirty;
  }
}
