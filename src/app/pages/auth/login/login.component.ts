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

export interface HubInfo {
  code: string;
  name: string;
  region: string;
  convoys: number;
  status: string;
  x: number;
  y: number;
}

/**
 * Enterprise Logistics OS Authentication Screen.
 * Implements interactive role selection, live transit map waypoints,
 * multi-modal feature cards, and dual-mode high-aesthetic design.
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
  readonly selectedRole = signal<'admin' | 'manager' | 'operations' | null>(null);
  readonly activeHub = signal<string>('DEL');

  readonly isDark = computed(() => this.layoutService.darkMode());
  readonly currentLanguage = computed(() => this.translationService.languageCode());

  readonly languages: LanguageOption[] = [
    { code: 'en', label: 'English', nativeName: 'English' },
    { code: 'hi', label: 'Hindi', nativeName: 'हिंदी' },
  ];

  // ── Interactive Hubs on Network Map ─────────────────────────────────────────
  readonly hubs: HubInfo[] = [
    { code: 'DEL', name: 'Delhi National Hub', region: 'North India', convoys: 420, status: 'Nominal', x: 265, y: 110 },
    { code: 'BOM', name: 'Mumbai Sea Gateway', region: 'West Coast', convoys: 580, status: 'Active', x: 250, y: 130 },
    { code: 'DXB', name: 'Dubai Air Logistics', region: 'Middle East', convoys: 310, status: 'Transit', x: 210, y: 120 },
    { code: 'RTM', name: 'Rotterdam Euro-Port', region: 'Europe', convoys: 890, status: 'Nominal', x: 170, y: 80 },
    { code: 'SIN', name: 'Singapore Cross-Dock', region: 'Southeast Asia', convoys: 640, status: 'Active', x: 300, y: 145 },
    { code: 'NYC', name: 'New York Central Hub', region: 'North America', convoys: 950, status: 'Nominal', x: 75, y: 85 },
  ];

  readonly activeHubData = computed(() =>
    this.hubs.find((h) => h.code === this.activeHub()) || this.hubs[0]
  );

  // ── Typed Reactive Form ─────────────────────────────────────────────────────
  readonly loginForm = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
    rememberMe: [true],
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

  selectRole(role: 'admin' | 'manager' | 'operations'): void {
    this.selectedRole.set(role);
    this.errorMessage.set(null);

    switch (role) {
      case 'admin':
        this.loginForm.patchValue({
          username: 'admin',
          password: 'admin',
        });
        break;
      case 'manager':
        this.loginForm.patchValue({
          username: 'vikram.singh',
          password: 'admin',
        });
        break;
      case 'operations':
        this.loginForm.patchValue({
          username: 'priya.nair',
          password: 'admin',
        });
        break;
    }
  }

  fillCredentials(username: string, password: string): void {
    this.loginForm.patchValue({
      username,
      password,
    });
    this.errorMessage.set(null);
  }

  onSelectHub(hubCode: string): void {
    this.activeHub.set(hubCode);
  }

  loginWithSSO(provider: 'microsoft' | 'google'): void {
    this.loginForm.patchValue({
      username: provider === 'microsoft' ? 'admin@clsrc.com' : 'operations@clsrc.com',
      password: 'admin',
    });
    this.onSubmit();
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
