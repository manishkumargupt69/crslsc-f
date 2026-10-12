import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '@/core/i18n/translation.service';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  angle: number;
  vAngle: number;
  alpha: number;
  type: 'petal' | 'flower' | 'leaf';
}

@Component({
  selector: 'app-success-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div 
      (mousemove)="onMouseMove($event)" 
      (mouseleave)="onMouseLeave()"
      class="relative py-16 px-8 bg-gradient-to-br from-blue-600 to-indigo-800 text-white rounded-xl shadow-2xl text-center max-w-xs mx-auto my-12 w-full min-h-[380px] flex flex-col justify-center items-center overflow-hidden animate-fadein select-none">
      
      <!-- Canvas for Flower Shower -->
      <canvas #flowerCanvas class="absolute inset-0 w-full h-full pointer-events-none z-0"></canvas>

      <!-- Content Wrapper -->
      <div class="relative z-10 flex flex-col items-center pointer-events-none">
        <div
          class="w-20 h-20 bg-white text-blue-600 rounded-full flex items-center justify-center mb-6 shadow-lg animate-pulse">
          <i class="pi pi-check text-4xl font-bold"></i>
        </div>
        <h2 class="text-3xl font-extrabold !text-white mb-4">{{ t('messages.thankYou', 'Thank you.') }}</h2>
        <p class="text-lg !text-white/90 leading-relaxed mb-8">
          {{ t('messages.successSubmit', 'Your questionnaire has been submitted successfully.') }}
        </p>
        <div class="border-t border-white/20 pt-6 w-full">
          <p class="text-sm !text-white/70 mb-0">
            {{ t('label.successCloseHint', 'You can now safely close this browser window.') }}
          </p>
        </div>
      </div>
    </div>
  `
})
export class SuccessCardComponent implements AfterViewInit, OnDestroy {
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @ViewChild('flowerCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private ctx!: CanvasRenderingContext2D;
  private animationFrameId?: number;
  private particles: Particle[] = [];
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private frameCount = 0;

  // Spring flower palette colors (RGB prefixes to allow appending alpha values easily)
  private readonly colors = [
    'rgba(255, 182, 193, ', // Sakura Pink
    'rgba(255, 105, 180, ', // Hot Pink
    'rgba(230, 230, 250, ', // Lavender
    'rgba(255, 218, 185, ', // Peach
    'rgba(255, 255, 224, ', // Cream Yellow
    'rgba(173, 216, 230, ', // Pale Sky Blue
    'rgba(168, 230, 207, '  // Pastel Mint Green
  ];

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx = canvas.getContext('2d')!;
    this.resizeCanvas();
    
    // Listen to resize events
    window.addEventListener('resize', this.onWindowResize);

    this.startLoop();
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.onWindowResize);
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
  }

  private readonly onWindowResize = (): void => {
    this.resizeCanvas();
  };

  private resizeCanvas(): void {
    const canvas = this.canvasRef.nativeElement;
    const parent = canvas.parentElement;
    if (parent) {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    }
  }

  onMouseMove(event: MouseEvent): void {
    const canvas = this.canvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    let vx = 0;
    let vy = 0;
    if (this.lastMouseX !== null && this.lastMouseY !== null) {
      // Fluid drift matches mouse speed/direction
      vx = (x - this.lastMouseX) * 0.15;
      vy = (y - this.lastMouseY) * 0.15;
    }
    this.lastMouseX = x;
    this.lastMouseY = y;

    // Spawn interactive flower pieces
    const count = 3;
    for (let i = 0; i < count; i++) {
      this.particles.push(
        this.createParticle(
          x,
          y,
          vx + (Math.random() - 0.5) * 1.5,
          vy + (Math.random() - 0.5) * 1.5
        )
      );
    }
  }

  onMouseLeave(): void {
    this.lastMouseX = null;
    this.lastMouseY = null;
  }

  private createParticle(x: number, y: number, vx: number, vy: number): Particle {
    const size = Math.random() * 8 + 5; // 5px to 13px
    const color = this.colors[Math.floor(Math.random() * this.colors.length)];
    const types: ('petal' | 'flower' | 'leaf')[] = ['petal', 'flower', 'leaf'];
    const type = types[Math.floor(Math.random() * types.length)];

    return {
      x,
      y,
      vx,
      vy,
      size,
      color,
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() - 0.5) * 0.06,
      alpha: 1.0,
      type
    };
  }

  private startLoop(): void {
    const render = () => {
      this.frameCount++;
      this.updateParticles();
      this.draw();
      this.animationFrameId = requestAnimationFrame(render);
    };
    this.animationFrameId = requestAnimationFrame(render);
  }

  private updateParticles(): void {
    const canvas = this.canvasRef.nativeElement;

    // Spawn falling flowers in background at top periodically
    if (this.frameCount % 12 === 0) {
      const startX = Math.random() * canvas.width;
      this.particles.push(
        this.createParticle(
          startX,
          -10,
          (Math.random() - 0.5) * 0.6,
          Math.random() * 0.8 + 0.6
        )
      );
    }

    this.particles = this.particles.filter((p) => {
      // Wind/drift force mapping
      p.vx += Math.sin(this.frameCount * 0.025 + p.x * 0.01) * 0.03;
      p.vy += 0.025; // Gentle gravity

      // Drag/Fluid resistance
      p.vx *= 0.975;
      p.vy *= 0.975;

      p.x += p.vx;
      p.y += p.vy;
      p.angle += p.vAngle;
      p.alpha -= 0.007; // Fade out slowly

      // Keep particles inside canvas vertically, filter out dead ones
      return p.alpha > 0 && p.y < canvas.height + 10 && p.x > -10 && p.x < canvas.width + 10;
    });
  }

  private draw(): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);

    this.particles.forEach((p) => {
      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate(p.angle);
      
      // Combine color prefix with current alpha value
      this.ctx.fillStyle = p.color + p.alpha + ')';
      this.ctx.beginPath();

      if (p.type === 'petal') {
        // Draw a classic teardrop blossom petal
        this.ctx.moveTo(0, 0);
        this.ctx.bezierCurveTo(-p.size, -p.size / 2, -p.size, p.size / 2, 0, p.size);
        this.ctx.bezierCurveTo(p.size, p.size / 2, p.size, -p.size / 2, 0, 0);
        this.ctx.fill();
      } else if (p.type === 'leaf') {
        // Draw an elongated leaf shape
        this.ctx.moveTo(0, -p.size);
        this.ctx.quadraticCurveTo(-p.size / 2, 0, 0, p.size);
        this.ctx.quadraticCurveTo(p.size / 2, 0, 0, -p.size);
        this.ctx.fill();
      } else {
        // Draw a 5-petal flower blossom
        for (let i = 0; i < 5; i++) {
          this.ctx.rotate((Math.PI * 2) / 5);
          this.ctx.arc(0, p.size / 2, p.size / 3, 0, Math.PI * 2);
          this.ctx.fill();
        }
        // Draw yellow core
        this.ctx.beginPath();
        this.ctx.fillStyle = `rgba(255, 223, 0, ${p.alpha})`;
        this.ctx.arc(0, 0, p.size / 4, 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.restore();
    });
  }
}
