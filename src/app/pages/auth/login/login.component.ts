import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { AuthService } from '@/core/auth';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { LayoutService } from '@/layout';

export interface LanguageOption {
  code: string;
  label: string;
  nativeName: string;
}

/**
 * Enterprise Authentication Login Screen.
 * Strictly adheres to:
 * - AGENTS.md Rule 1: Modern Angular 22 Signals & OnPush Change Detection.
 * - AGENTS.md Rule 2: Service with Signals Pattern & SessionStore Hydration.
 * - AGENTS.md Rule 4: Strict API flow (Component -> AuthService -> ApiClientService).
 * - AGENTS.md Rule 5: Granular PrimeNG imports.
 * - AGENTS.md Rule 6: Multilingual & zero hardcoded strings.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    CheckboxModule,
    IconFieldModule,
    InputIconModule,
    MessageModule,
    SelectModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly translationService = inject(TranslationService);
  readonly layoutService = inject(LayoutService);

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal<boolean>(false);

  readonly isDark = computed(() => this.layoutService.darkMode());
  readonly currentLanguage = computed(() => this.translationService.languageCode());

  readonly languages: LanguageOption[] = [
    { code: 'en', label: 'English', nativeName: 'English' },
    { code: 'hi', label: 'Hindi', nativeName: 'हिंदी' },
  ];

  // ── Typed Reactive Form ─────────────────────────────────────────────────────
  readonly loginForm = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
    rememberMe: [false],
  });

  get usernameControl() {
    return this.loginForm.get('username');
  }

  get passwordControl() {
    return this.loginForm.get('password');
  }

  // ── Actions ─────────────────────────────────────────────────────────────────

  togglePasswordVisibility(): void {
    this.showPassword.update((val) => !val);
  }

  onToggleDarkMode(): void {
    this.layoutService.toggleDarkMode();
  }

  onLanguageChange(code: string): void {
    void this.translationService.setLanguage(code);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const { username, password, rememberMe } = this.loginForm.getRawValue();

    this.authService
      .login({
        username: (username || '').trim(),
        password: password || '',
        rememberMe: !!rememberMe,
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          const rawReturnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const targetUrl =
            rawReturnUrl && !rawReturnUrl.startsWith('/auth') ? rawReturnUrl : '/';

          void this.router.navigateByUrl(targetUrl);
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          const backendMsg =
            (err as { error?: { message?: string } })?.error?.message ||
            (err as { message?: string })?.message;

          this.errorMessage.set(backendMsg || 'auth.invalidCredentials');
        },
      });
  }
}
