import { ChangeDetectionStrategy, Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { InputTextModule } from 'primeng/inputtext';
import { DynamicFormRendererComponent } from '../components/dynamic-form-renderer.component';
import { SuccessCardComponent } from '../components/success-card.component';
import { PublicFormService } from '../services/public-form.service';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { PublicFormConfig, PublicFormSubmitEvent } from '../interfaces/public-form.interface';

@Component({
  selector: 'app-public-form',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    SkeletonModule,
    InputTextModule,
    DynamicFormRendererComponent,
    SuccessCardComponent
  ],
  templateUrl: './public-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PublicFormComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly publicFormService = inject(PublicFormService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  readonly today = new Date();

  readonly isLoading = signal<boolean>(true);
  readonly isSubmitting = signal<boolean>(false);
  readonly isSubmitted = signal<boolean>(false);
  readonly questionnaire = signal<PublicFormConfig | null>(null);
  readonly basicInfo = signal<any | null>(null);
  readonly errorMsg = signal<string | null>(null);
  readonly initialAnswers = signal<Record<string, any> | null>(null);
  readonly isReadOnly = signal<boolean>(false);
  readonly currentLang = signal<'en' | 'hi' | 'both'>('both');

  readonly hasHindi = computed(() => {
    const q = this.questionnaire();
    return !!(q?.headingHi || q?.sectionsHi?.length);
  });

  readonly activeHeading = computed(() => {
    const q = this.questionnaire();
    return (this.currentLang() === 'hi' && q?.headingHi) ? q.headingHi : (q?.heading || '');
  });

  readonly activeTitle = computed(() => {
    const q = this.questionnaire();
    return (this.currentLang() === 'hi' && q?.titleHi) ? q.titleHi : (q?.title || '');
  });

  readonly langToggleLabel = computed(() => {
    const lang = this.currentLang();
    if (lang === 'en') return 'हिंदी';
    if (lang === 'hi') return 'Both';
    return 'English';
  });

  readonly langToggleTooltip = computed(() => {
    const lang = this.currentLang();
    if (lang === 'en') return 'हिंदी पर स्विच करें';
    if (lang === 'hi') return 'Show both languages';
    return 'Switch to English';
  });

  toggleLang(): void {
    const lang = this.currentLang();
    if (lang === 'en') this.currentLang.set('hi');
    else if (lang === 'hi') this.currentLang.set('both');
    else this.currentLang.set('en');
  }

  // Dynamic ViewChild Setter to track canvas rendering under *ngIf
  @ViewChild('headerFlowerCanvas') set headerFlowerCanvas(content: ElementRef<HTMLCanvasElement>) {
    if (content) {
      this.headerCanvasRef = content;
      this.initHeaderCanvas();
    } else {
      this.cleanupHeaderCanvas();
    }
  }
  private headerCanvasRef?: ElementRef<HTMLCanvasElement>;

  private headerCtx!: CanvasRenderingContext2D;
  private headerAnimationFrameId?: number;
  private headerParticles: any[] = [];
  private headerLastMouseX: number | null = null;
  private headerLastMouseY: number | null = null;
  private headerFrameCount = 0;

  private readonly colors = [
    'rgba(255, 182, 193, ', // Sakura Pink
    'rgba(255, 105, 180, ', // Hot Pink
    'rgba(230, 230, 250, ', // Lavender
    'rgba(255, 218, 185, ', // Peach
    'rgba(255, 255, 224, ', // Cream Yellow
    'rgba(173, 216, 230, ', // Pale Sky Blue
    'rgba(168, 230, 207, '  // Pastel Mint Green
  ];

  get hasBasicInfo(): boolean {
    const info = this.basicInfo();
    if (!info) return false;
    return !!(info.name || info.email || info.mobile || info.notifyVia || info.lastResponseDate);
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.errorMsg.set(this.t('errorMessages.invalidQuestionnaireId', 'Invalid questionnaire ID.'));
      this.isLoading.set(false);
      return;
    }
    this.loadQuestionnaire(id);
  }

  loadQuestionnaire(id: string): void {
    this.isLoading.set(true);
    this.errorMsg.set(null);
    this.publicFormService.getQuestionnaire(id).subscribe({
      next: (response: any) => {
        this.isLoading.set(false);
        const data = response?.data || response;
        if (!data) {
          this.errorMsg.set(this.t('errorMessages.questionnaireNotFound', 'Questionnaire not found.'));
          return;
        }

        const mappedConfig = this.mapRenderConfig(data);
        if (!mappedConfig || !mappedConfig.sections || mappedConfig.sections.length === 0) {
          this.errorMsg.set(this.t('errorMessages.questionnaireNotFound', 'Questionnaire config has no sections.'));
          return;
        }

        this.questionnaire.set(mappedConfig);

        const initial = this.mapInitialAnswers(data);
        if (initial && Object.keys(initial).length > 0) {
          this.initialAnswers.set(initial);
          const responsesArray = Array.isArray(data?.responses) ? data.responses : [];
          const hasResponses = responsesArray.some((sec: any) => 
            (sec.questions || []).some((q: any) => q.answer !== null && q.answer !== undefined && q.answer !== '')
          );
          if (hasResponses) {
            this.isReadOnly.set(true);
          }
        }

        const employee = data?.employee;
        const customer = data?.customer;
        const vendor = data?.vendor;
        const notifyVia = data?.notifyVia || data?.sendVia;
        const lastResponseDate = data?.lastResponseDate;
        const name = employee?.fullName || customer?.name || vendor?.name || data?.name;
        const email = employee?.email || customer?.email || vendor?.email || data?.email;
        const mobile = employee?.phoneNumber || customer?.mobile || customer?.phoneNumber || vendor?.mobile || vendor?.phoneNumber || data?.mobile || data?.phoneNumber || data?.contactNo;

        if (name || email || mobile || notifyVia || lastResponseDate) {
          this.basicInfo.set({
            name: name || null,
            email: email || null,
            mobile: mobile || null,
            notifyVia: notifyVia || null,
            lastResponseDate: lastResponseDate || null
          });
        }
      },
      error: (error: any) => {
        this.isLoading.set(false);
        let msg = error?.error?.message || error?.message || 'Failed to load questionnaire.';
        if (error?.status === 404) {
          msg = this.t('errorMessages.questionnaireNotFound', 'Questionnaire not found.');
        } else if (error?.status === 410) {
          msg = this.t('errorMessages.questionnaireExpired', 'This questionnaire link has expired.');
        }
        this.errorMsg.set(msg);
      }
    });
  }

  onSubmitResponse(event: PublicFormSubmitEvent): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    const rawPayload = {
      inspectionFormConfigId: event.config.id || id,
      inspectionDate: event.inspectionDate || new Date().toISOString(),
      responses: event.responses
    };

    const payload = this.cleanPayload(rawPayload);

    this.isSubmitting.set(true);
    this.publicFormService.submitResponse(id, payload).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.isSubmitted.set(true);
        this.utilityService.showSuccess(this.t('messages.submittedSuccessfully', 'Questionnaire submitted successfully.'));
      },
      error: (error: any) => {
        this.isSubmitting.set(false);
        this.utilityService.showError(error?.error?.message || error?.message || 'Failed to submit response.');
      }
    });
  }

  onCancel(): void {
    window.history.back();
  }

  private cleanPayload(obj: any): any {
    if (Array.isArray(obj)) {
      return obj.map(item => this.cleanPayload(item));
    } else if (obj !== null && typeof obj === 'object') {
      const newObj: any = {};
      for (const key of Object.keys(obj)) {
        const val = obj[key];
        if (val !== null && val !== undefined && val !== '') {
          newObj[key] = this.cleanPayload(val);
        }
      }
      return newObj;
    }
    return obj;
  }

  private mapRenderConfig(detail: any): PublicFormConfig | null {
    if (!detail) return null;
    
    // Support nested config as well as flat object
    const config = detail.questionaryConfig || detail.inspectionFormConfig || detail;
    const sections = Array.isArray(config.sections) ? config.sections : [];

    return {
      id: config.id || detail.inspectionFormConfigId || detail.id,
      formId: config.formId || detail.inspectionFormConfigId || detail.formId || detail.id,
      heading: config.heading || '',
      headingHi: config.headingHi,
      title: config.title || '',
      titleHi: config.titleHi,
      inspectionDate: !!config.inspectionDate,
      sections: sections.map((section: any, sectionIndex: number) => ({
        id: section.id || section.sectionId || sectionIndex + 1,
        title: section.title || section.sectionTitle,
        questions: (section.questions || []).map((question: any, questionIndex: number) => ({
          id: question.id || question.questionId || questionIndex + 1,
          question: question.question,
          fieldType: question.fieldType || 'text',
          mandatory: !!question.mandatory,
          photoRequired: !!question.photoRequired,
          options: Array.isArray(question.options) ? question.options : []
        }))
      })),
      sectionsHi: config.sectionsHi
    };
  }

  private mapInitialAnswers(detail: any): Record<string, any> {
    const answers: Record<string, any> = {};

    if (detail?.inspectionDate) {
      answers['inspectionDate'] = detail.inspectionDate;
    }

    const responsesArray = Array.isArray(detail?.responses) ? detail.responses : [];
    responsesArray.forEach((section: any) => {
      (section.questions || []).forEach((question: any) => {
        const controlName = `question_${question.questionId || question.id}`;
        const answer = question.answer;
        if (answer !== undefined && answer !== null) {
          answers[controlName] = answer;
        }
      });
    });

    return answers;
  }

  ngOnDestroy(): void {
    this.cleanupHeaderCanvas();
  }

  private initHeaderCanvas(): void {
    if (!this.headerCanvasRef) return;
    const canvas = this.headerCanvasRef.nativeElement;
    this.headerCtx = canvas.getContext('2d')!;
    this.resizeHeaderCanvas();
    
    window.addEventListener('resize', this.onHeaderWindowResize);
    this.startHeaderLoop();
  }

  private cleanupHeaderCanvas(): void {
    window.removeEventListener('resize', this.onHeaderWindowResize);
    if (this.headerAnimationFrameId) {
      cancelAnimationFrame(this.headerAnimationFrameId);
      this.headerAnimationFrameId = undefined;
    }
    this.headerParticles = [];
  }

  private readonly onHeaderWindowResize = (): void => {
    this.resizeHeaderCanvas();
  };

  private resizeHeaderCanvas(): void {
    if (!this.headerCanvasRef) return;
    const canvas = this.headerCanvasRef.nativeElement;
    const parent = canvas.parentElement;
    if (parent) {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    }
  }

  onHeaderMouseMove(event: MouseEvent): void {
    if (!this.headerCanvasRef) return;
    const canvas = this.headerCanvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    let vx = 0;
    let vy = 0;
    if (this.headerLastMouseX !== null && this.headerLastMouseY !== null) {
      vx = (x - this.headerLastMouseX) * 0.15;
      vy = (y - this.headerLastMouseY) * 0.15;
    }
    this.headerLastMouseX = x;
    this.headerLastMouseY = y;

    const count = 3;
    for (let i = 0; i < count; i++) {
      this.headerParticles.push(
        this.createHeaderParticle(
          x,
          y,
          vx + (Math.random() - 0.5) * 1.5,
          vy + (Math.random() - 0.5) * 1.5
        )
      );
    }
  }

  onHeaderMouseLeave(): void {
    this.headerLastMouseX = null;
    this.headerLastMouseY = null;
  }

  private createHeaderParticle(x: number, y: number, vx: number, vy: number): any {
    const size = Math.random() * 8 + 5;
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

  private startHeaderLoop(): void {
    if (this.headerAnimationFrameId) return;
    const render = () => {
      this.headerFrameCount++;
      this.updateHeaderParticles();
      this.drawHeader();
      this.headerAnimationFrameId = requestAnimationFrame(render);
    };
    this.headerAnimationFrameId = requestAnimationFrame(render);
  }

  private updateHeaderParticles(): void {
    if (!this.headerCanvasRef) return;
    const canvas = this.headerCanvasRef.nativeElement;

    if (this.headerFrameCount % 12 === 0) {
      const startX = Math.random() * canvas.width;
      this.headerParticles.push(
        this.createHeaderParticle(
          startX,
          -10,
          (Math.random() - 0.5) * 0.6,
          Math.random() * 0.8 + 0.6
        )
      );
    }

    this.headerParticles = this.headerParticles.filter((p) => {
      p.vx += Math.sin(this.headerFrameCount * 0.025 + p.x * 0.01) * 0.03;
      p.vy += 0.025;
      p.vx *= 0.975;
      p.vy *= 0.975;

      p.x += p.vx;
      p.y += p.vy;
      p.angle += p.vAngle;
      p.alpha -= 0.007;

      return p.alpha > 0 && p.y < canvas.height + 10 && p.x > -10 && p.x < canvas.width + 10;
    });
  }

  private drawHeader(): void {
    if (!this.headerCanvasRef || !this.headerCtx) return;
    const canvas = this.headerCanvasRef.nativeElement;
    this.headerCtx.clearRect(0, 0, canvas.width, canvas.height);

    this.headerParticles.forEach((p) => {
      this.headerCtx.save();
      this.headerCtx.translate(p.x, p.y);
      this.headerCtx.rotate(p.angle);
      
      this.headerCtx.fillStyle = p.color + p.alpha + ')';
      this.headerCtx.beginPath();

      if (p.type === 'petal') {
        this.headerCtx.moveTo(0, 0);
        this.headerCtx.bezierCurveTo(-p.size, -p.size / 2, -p.size, p.size / 2, 0, p.size);
        this.headerCtx.bezierCurveTo(p.size, p.size / 2, p.size, -p.size / 2, 0, 0);
        this.headerCtx.fill();
      } else if (p.type === 'leaf') {
        this.headerCtx.moveTo(0, -p.size);
        this.headerCtx.quadraticCurveTo(-p.size / 2, 0, 0, p.size);
        this.headerCtx.quadraticCurveTo(p.size / 2, 0, 0, -p.size);
        this.headerCtx.fill();
      } else {
        for (let i = 0; i < 5; i++) {
          this.headerCtx.rotate((Math.PI * 2) / 5);
          this.headerCtx.arc(0, p.size / 2, p.size / 3, 0, Math.PI * 2);
          this.headerCtx.fill();
        }
        this.headerCtx.beginPath();
        this.headerCtx.fillStyle = `rgba(255, 223, 0, ${p.alpha})`;
        this.headerCtx.arc(0, 0, p.size / 4, 0, Math.PI * 2);
        this.headerCtx.fill();
      }

      this.headerCtx.restore();
    });
  }
}
