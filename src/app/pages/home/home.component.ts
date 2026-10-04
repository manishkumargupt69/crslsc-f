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
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { LayoutService } from '@layout';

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
  color: string;
}

/**
 * Enterprise Logistics OS Global Landing & Showcase Screen.
 * Renders the full interactive brand experience, multimodal SVG transit visualizer,
 * live IoT telematics, dynamic corridor category ticker, and 60fps constellation canvas.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    SelectModule,
    TooltipModule,
    TranslatePipe,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly ngZone = inject(NgZone);
  private readonly sessionStore = inject(SessionStore);
  readonly translationService = inject(TranslationService);
  readonly layoutService = inject(LayoutService);

  readonly particleCanvas = viewChild<ElementRef<HTMLCanvasElement>>('particleCanvas');

  // ── Reactive Signals ────────────────────────────────────────────────────────
  readonly activeHub = signal<string>('DEL');
  readonly showTruckTelemetry = signal<boolean>(false);
  readonly activeNavMessage = signal<string | null>(null);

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
  private categoryIntervalId: ReturnType<typeof setInterval> | null = null;

  readonly isDark = computed(() => this.layoutService.darkMode());
  readonly currentLanguage = computed(() => this.translationService.languageCode());
  readonly isAuthenticated = computed(() => !!this.sessionStore.token());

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

  // ── Particle Engine Properties ──────────────────────────────────────────────
  private animFrameId: number | null = null;
  private particles: Particle[] = [];
  private mouse = { x: -1000, y: -1000, radius: 150 };
  private resizeHandler: (() => void) | null = null;
  private mouseMoveHandler: ((e: MouseEvent) => void) | null = null;

  ngOnInit(): void {
    if (this.sessionStore.isAuthenticated()) {
      void this.router.navigateByUrl('/dashboard');
      return;
    }

    // Start category typewriter ticker cycling
    this.categoryIntervalId = setInterval(() => {
      this.currentCategoryIndex.update((idx) => (idx + 1) % this.categories.length);
    }, 3200);
  }

  ngAfterViewInit(): void {
    this.initParticleEngine();
  }

  ngOnDestroy(): void {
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

  // ── 60fps Constellation Canvas Engine ───────────────────────────────────────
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
        const baseColor = isDarkMode ? '255, 120, 40' : '255, 106, 0';
        const linkColor = isDarkMode ? '255, 160, 80' : '230, 90, 20';
        const nodeCount = this.particles.length;

        for (let i = 0; i < nodeCount; i++) {
          const p1 = this.particles[i];

          const dxMouse = this.mouse.x - p1.x;
          const dyMouse = this.mouse.y - p1.y;
          const distMouse = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse);
          if (distMouse < this.mouse.radius && distMouse > 0) {
            const force = (this.mouse.radius - distMouse) / this.mouse.radius;
            p1.x += (dxMouse / distMouse) * force * 0.8;
            p1.y += (dyMouse / distMouse) * force * 0.8;
          }

          p1.x += p1.vx;
          p1.y += p1.vy;

          if (p1.x < 0 || p1.x > canvas.width) p1.vx *= -1;
          if (p1.y < 0 || p1.y > canvas.height) p1.vy *= -1;

          for (let j = i + 1; j < nodeCount; j++) {
            const p2 = this.particles[j];
            const dx = p1.x - p2.x;
            const dy = p1.y - p2.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 120) {
              const alpha = (1 - dist / 120) * 0.25;
              ctx.beginPath();
              ctx.strokeStyle = `rgba(${linkColor}, ${alpha})`;
              ctx.lineWidth = 0.8;
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
          }

          ctx.beginPath();
          ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${baseColor}, ${p1.alpha})`;
          ctx.fill();
        }

        this.animFrameId = requestAnimationFrame(render);
      };

      this.animFrameId = requestAnimationFrame(render);
    });
  }

  private createParticles(width: number, height: number): void {
    const count = Math.min(65, Math.floor((width * height) / 24000));
    this.particles = [];

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.6,
        radius: Math.random() * 2 + 1,
        alpha: Math.random() * 0.5 + 0.35,
        color: '#ff6a00',
      });
    }
  }

  // ── Actions ─────────────────────────────────────────────────────────────────

  onToggleDarkMode(): void {
    this.layoutService.toggleDarkMode();
  }

  onLanguageChange(code: string | any): void {
    const selectedCode = typeof code === 'string' ? code : (code?.value ?? 'en');
    void this.translationService.setLanguage(selectedCode);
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

  navigateToLogin(): void {
    void this.router.navigateByUrl('/auth/login');
  }

  navigateToDashboard(): void {
    void this.router.navigateByUrl('/dashboard');
  }
}
