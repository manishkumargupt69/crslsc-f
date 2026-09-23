import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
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

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

/**
 * Enterprise Logistics OS Multi-Page Interactive Authentication Terminal.
 * 100% native vector/CSS interface with zero static image text overlap.
 * Features an interactive left showcase carousel, 60fps ambient particle canvas,
 * dynamic corridor telemetry, and multi-tab enterprise authentication.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    RouterLink,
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
export class LoginComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly ngZone = inject(NgZone);
  readonly translationService = inject(TranslationService);
  readonly layoutService = inject(LayoutService);

  readonly particleCanvas = viewChild<ElementRef<HTMLCanvasElement>>('particleCanvas');

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal<boolean>(false);
  readonly selectedRole = signal<'admin' | 'manager' | 'operations' | null>(null);
  readonly activeAuthTab = signal<'credentials' | 'sso' | 'dispatch'>('credentials');
  readonly activeSlide = signal<number>(0);
  readonly activeHub = signal<string>('DEL');
  readonly showTruckTelemetry = signal<boolean>(false);
  readonly activeNavMessage = signal<string | null>(null);
  readonly isSlidePaused = signal<boolean>(false);

  // ── Dynamic Category Ticker ─────────────────────────────────────────────────
  readonly categories = [
    'Cold-Chain Pharmaceuticals',
    'High-Tech Semiconductor Corridors',
    'Critical Industrial Freight',
    'Global Cross-Dock Aviation',
    'Multi-Modal Container Fleets',
  ];
  readonly currentCategoryIndex = signal<number>(0);
  readonly currentCategory = computed(() => this.categories[this.currentCategoryIndex()]);

  readonly isDark = computed(() => this.layoutService.darkMode());
  readonly currentLanguage = computed(() => this.translationService.languageCode());

  readonly languages: LanguageOption[] = [
    { code: 'en', label: 'English', nativeName: 'English' },
    { code: 'hi', label: 'Hindi', nativeName: 'हिंदी' },
  ];

  // ── Interactive Hubs on Transit Network Map ─────────────────────────────────
  readonly hubs: HubInfo[] = [
    { code: 'DEL', name: 'Delhi National Hub', region: 'North India', convoys: 420, status: 'Nominal', x: 265, y: 100 },
    { code: 'BOM', name: 'Mumbai Sea Gateway', region: 'West Coast', convoys: 580, status: 'Active', x: 250, y: 120 },
    { code: 'DXB', name: 'Dubai Air Logistics', region: 'Middle East', convoys: 310, status: 'Transit', x: 210, y: 110 },
    { code: 'RTM', name: 'Rotterdam Euro-Port', region: 'Europe', convoys: 890, status: 'Nominal', x: 170, y: 70 },
    { code: 'SIN', name: 'Singapore Cross-Dock', region: 'Southeast Asia', convoys: 640, status: 'Active', x: 300, y: 135 },
    { code: 'NYC', name: 'New York Central Hub', region: 'North America', convoys: 950, status: 'Nominal', x: 75, y: 75 },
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

  // ── Dispatch Key Control ───────────────────────────────────────────────────
  readonly dispatchKeyControl = this.fb.control('', [Validators.required]);

  // ── Intervals & Particle Canvas ─────────────────────────────────────────────
  private slideIntervalId: ReturnType<typeof setInterval> | null = null;
  private categoryIntervalId: ReturnType<typeof setInterval> | null = null;
  private animFrameId: number | null = null;
  private particles: Particle[] = [];
  private mouse = { x: -1000, y: -1000, radius: 130 };
  private resizeHandler: (() => void) | null = null;
  private mouseMoveHandler: ((e: MouseEvent) => void) | null = null;

  ngOnInit(): void {
    // Autoplay multi-slide showcase every 6 seconds if not paused
    this.slideIntervalId = setInterval(() => {
      if (!this.isSlidePaused()) {
        this.nextSlide();
      }
    }, 6000);

    // Dynamic category ticker cycling every 3.2 seconds
    this.categoryIntervalId = setInterval(() => {
      this.currentCategoryIndex.update((idx) => (idx + 1) % this.categories.length);
    }, 3200);
  }

  ngAfterViewInit(): void {
    this.initParticleEngine();
  }

  ngOnDestroy(): void {
    if (this.slideIntervalId) {
      clearInterval(this.slideIntervalId);
      this.slideIntervalId = null;
    }
    if (this.categoryIntervalId) {
      clearInterval(this.categoryIntervalId);
      this.categoryIntervalId = null;
    }
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.mouseMoveHandler) {
      window.removeEventListener('mousemove', this.mouseMoveHandler);
      this.mouseMoveHandler = null;
    }
  }

  // ── Multi-Slide Showcase Methods ────────────────────────────────────────────
  goToSlide(index: number): void {
    this.activeSlide.set(index);
  }

  nextSlide(): void {
    this.activeSlide.update((idx) => (idx + 1) % 3);
  }

  prevSlide(): void {
    this.activeSlide.update((idx) => (idx - 1 + 3) % 3);
  }

  setSlidePaused(paused: boolean): void {
    this.isSlidePaused.set(paused);
  }

  // ── Multi-Tab Auth Switcher ─────────────────────────────────────────────────
  setAuthTab(tab: 'credentials' | 'sso' | 'dispatch'): void {
    this.activeAuthTab.set(tab);
    this.errorMessage.set(null);
  }

  // ── Canvas Ambient Grid Particle Engine ─────────────────────────────────────
  private initParticleEngine(): void {
    const canvasRef = this.particleCanvas();
    if (!canvasRef?.nativeElement) return;

    const canvas = canvasRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.ngZone.runOutsideAngular(() => {
      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        this.createParticles(canvas.width, canvas.height);
      };

      this.resizeHandler = resize;
      window.addEventListener('resize', resize, { passive: true });

      this.mouseMoveHandler = (e: MouseEvent) => {
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
      };
      window.addEventListener('mousemove', this.mouseMoveHandler, { passive: true });

      resize();

      const render = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const isDarkMode = this.isDark();
        const nodeColor = isDarkMode ? '255, 120, 40' : '234, 88, 12';
        const linkColor = isDarkMode ? '255, 150, 70' : '217, 70, 0';
        const count = this.particles.length;

        for (let i = 0; i < count; i++) {
          const p1 = this.particles[i];

          // Cursor interactive influence
          const dxMouse = this.mouse.x - p1.x;
          const dyMouse = this.mouse.y - p1.y;
          const distMouse = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse);
          if (distMouse < this.mouse.radius && distMouse > 0) {
            const force = (this.mouse.radius - distMouse) / this.mouse.radius;
            p1.x += (dxMouse / distMouse) * force * 0.7;
            p1.y += (dyMouse / distMouse) * force * 0.7;
          }

          p1.x += p1.vx;
          p1.y += p1.vy;

          if (p1.x < 0 || p1.x > canvas.width) p1.vx *= -1;
          if (p1.y < 0 || p1.y > canvas.height) p1.vy *= -1;

          // Subtle connection mesh
          for (let j = i + 1; j < count; j++) {
            const p2 = this.particles[j];
            const dx = p1.x - p2.x;
            const dy = p1.y - p2.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 110) {
              const alpha = (1 - dist / 110) * 0.2;
              ctx.beginPath();
              ctx.strokeStyle = `rgba(${linkColor}, ${alpha})`;
              ctx.lineWidth = 0.7;
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
          }

          ctx.beginPath();
          ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${nodeColor}, ${p1.alpha})`;
          ctx.fill();
        }

        this.animFrameId = requestAnimationFrame(render);
      };

      this.animFrameId = requestAnimationFrame(render);
    });
  }

  private createParticles(width: number, height: number): void {
    const count = Math.min(50, Math.floor((width * height) / 32000));
    this.particles = [];

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        radius: Math.random() * 2 + 1,
        alpha: Math.random() * 0.4 + 0.25,
      });
    }
  }

  // ── Actions ─────────────────────────────────────────────────────────────────

  togglePasswordVisibility(): void {
    this.showPassword.update((val) => !val);
  }

  onToggleDarkMode(): void {
    this.layoutService.toggleDarkMode();
  }

  onLanguageChange(code: string | any): void {
    const selectedCode = typeof code === 'string' ? code : (code?.value ?? 'en');
    void this.translationService.setLanguage(selectedCode);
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

  toggleTruckTelemetry(): void {
    this.showTruckTelemetry.update((v) => !v);
  }

  showNavInfo(section: string): void {
    this.activeNavMessage.set(section);
    setTimeout(() => this.activeNavMessage.set(null), 3000);
  }

  loginWithSSO(provider: 'microsoft' | 'google' | 'okta'): void {
    const email = provider === 'microsoft'
      ? 'admin@csrlsc.com'
      : provider === 'google'
      ? 'operations@csrlsc.com'
      : 'manager@csrlsc.com';

    this.loginForm.patchValue({
      username: email,
      password: 'admin',
    });
    this.onSubmit();
  }

  loginWithDispatchKey(): void {
    const key = (this.dispatchKeyControl.value || '').trim();
    if (!key) {
      this.dispatchKeyControl.markAsTouched();
      return;
    }
    this.loginForm.patchValue({
      username: 'dispatch.operator',
      password: 'admin',
    });
    this.onSubmit();
  }

  fillDemoDispatchKey(): void {
    this.dispatchKeyControl.setValue('CSRLSC-DISPATCH-9982-KEY');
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
