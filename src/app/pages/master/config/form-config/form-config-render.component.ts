import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { DynamicFormConfig, FormConfigQuestion, FormConfigSection, FormConfigSectionLocalized } from './form-config.model';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { InputTextarea } from 'primeng/inputtextarea';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TooltipModule } from 'primeng/tooltip';
import { Subject, takeUntil } from 'rxjs';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormConfigService } from './form-config.service';

export interface InspectionQuestionResponse {
  questionId: number;
  question: string;
  fieldType: string;
  mandatory: boolean;
  photoRequired: boolean;
  answer: string | string[] | Date | null;
}

export interface InspectionSectionResponse {
  sectionId: number;
  sectionTitle: string;
  questions: InspectionQuestionResponse[];
}

export interface InspectionFormSubmitEvent {
  config: DynamicFormConfig;
  inspectionDate: string | null;
  responses: InspectionSectionResponse[];
  answers: Record<string, string | string[] | Date | null>;
}

@Component({
  selector: 'app-form-config-render',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    InputTextarea,
    RadioButtonModule,
    CheckboxModule,
    DatePickerModule,
    ButtonModule,
    TooltipModule],
  templateUrl: './form-config-render.component.html',
  styleUrl: './form-config-render.component.scss',
  providers: []
})
export class FormConfigRenderComponent implements OnInit, OnChanges, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly formConfigService = inject(FormConfigService);
  private readonly utilityService = inject(UtilityService);
  private readonly elRef = inject(ElementRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();

  @Input() formConfigId: string | null = null;
  @Input() renderConfig: DynamicFormConfig | null = null;
  @Input() initialAnswers: Record<string, string | string[] | Date | null> | null = null;
  @Input() previewMode = false;
  @Input() readOnlyMode = false;
  @Input() embeddedMode = false;
  @Input() basicInfo: any = null;
  @Output() closeRequested = new EventEmitter<void>();
  @Output() formSubmitted = new EventEmitter<InspectionFormSubmitEvent>();

  config: DynamicFormConfig | null = null;
  currentLang: 'en' | 'hi' | 'both' = 'both';

  // Pre-computed stable references — only rebuilt on config load or lang toggle,
  // never on every change-detection cycle (avoids *ngFor thrashing / infinite loops)
  computedSections: FormConfigSection[] = [];
  computedRenderedOptions: Array<Array<Array<{ value: string; label: string }>>> = [];
  computedBilingualData: Array<{ titleHi: string; questions: Array<{ questionHi: string; optionsHi: string[] }> }> = [];

  get hasHindi(): boolean {
    return !!(this.config?.headingHi || this.config?.sectionsHi?.length);
  }

  get activeHeading(): string {
    return (this.currentLang === 'hi' && this.config?.headingHi) ? this.config.headingHi : (this.config?.heading || '');
  }

  get activeTitle(): string {
    return (this.currentLang === 'hi' && this.config?.titleHi) ? this.config.titleHi : (this.config?.title || '');
  }

  get activeInspectionDateLabel(): string {
    return this.currentLang === 'hi' ? 'दिनांक' : this.t('label.inspectionDate', 'Date');
  }

  get activeQuestionPrefix(): string {
    return this.currentLang === 'hi' ? 'प्र. सं.' : this.t('label.question', 'Q. No.');
  }

  get langToggleLabel(): string {
    if (this.currentLang === 'en') return 'हिंदी';
    if (this.currentLang === 'hi') return 'Both';
    return 'English';
  }

  get langToggleTooltip(): string {
    if (this.currentLang === 'en') return 'हिंदी पर स्विच करें';
    if (this.currentLang === 'hi') return this.t('tooltips.showBothLanguages', 'Show both languages');
    return this.t('tooltips.switchToEnglish', 'Switch to English');
  }

  getOptionsAt(si: number, qi: number): Array<{ value: string; label: string }> {
    return this.computedRenderedOptions[si]?.[qi] ?? [];
  }

  getBilingualQuestionHi(si: number, qi: number): string {
    return this.computedBilingualData[si]?.questions[qi]?.questionHi || '';
  }

  getBilingualOptionLabelHi(si: number, qi: number, oi: number): string {
    return this.computedBilingualData[si]?.questions[qi]?.optionsHi[oi] || '';
  }

  private recomputeActiveData(): void {
    if (!this.config) {
      this.computedSections = [];
      this.computedRenderedOptions = [];
      this.computedBilingualData = [];
      return;
    }

    // Sections with localised display text
    if (this.currentLang === 'hi' && this.config.sectionsHi?.length) {
      this.computedSections = this.config.sectionsHi.map((hiSec: FormConfigSectionLocalized, si: number) => {
        const enSec = this.config!.sections[si] ?? { id: hiSec.id, title: hiSec.title, questions: [] };
        return {
          id: enSec.id,
          title: hiSec.title,
          questions: enSec.questions.map((enQ: FormConfigQuestion, qi: number) => ({
            ...enQ,
            question: hiSec.questions[qi]?.question ?? enQ.question
          }))
        };
      });
    } else {
      this.computedSections = this.config.sections;
    }

    // Options [sectionIndex][questionIndex] — value stays English key, label switches
    this.computedRenderedOptions = this.config.sections.map((sec, si) =>
      sec.questions.map((q, qi) => {
        const enOptions = q.options || [];
        if (this.currentLang === 'hi') {
          const hiRaw = this.config?.sectionsHi?.[si]?.questions[qi]?.options || [];
          return enOptions.map((enOpt, i) => {
            const hiOpt = hiRaw[i];
            const label = hiOpt == null
              ? enOpt
              : typeof hiOpt === 'string'
                ? hiOpt
                : (hiOpt as { key: string; label: string }).label;
            return { value: enOpt, label };
          });
        }
        return enOptions.map(opt => ({ value: opt, label: opt }));
      })
    );

    // Bilingual data (for 'both' mode)
    if (this.currentLang === 'both') {
      this.computedBilingualData = this.config.sections.map((sec, si) => {
        const hiSec = this.config!.sectionsHi?.[si];
        return {
          titleHi: hiSec?.title || '',
          questions: sec.questions.map((q, qi) => {
            const hiQ = hiSec?.questions[qi];
            const enOptions = q.options || [];
            const hiRaw = hiQ?.options || [];
            return {
              questionHi: hiQ?.question || '',
              optionsHi: enOptions.map((_, i) => {
                const hiOpt = hiRaw[i];
                if (!hiOpt) return '';
                return typeof hiOpt === 'string' ? hiOpt : (hiOpt as { key: string; label: string }).label;
              })
            };
          })
        };
      });
    } else {
      this.computedBilingualData = [];
    }
  }

  toggleLang(): void {
    if (this.currentLang === 'en') this.currentLang = 'hi';
    else if (this.currentLang === 'hi') this.currentLang = 'both';
    else this.currentLang = 'en';
    this.recomputeActiveData();
  }

  get hasBasicInfo(): boolean {
    if (!this.basicInfo) return false;
    return !!(
      this.basicInfo.name ||
      this.basicInfo.email ||
      this.basicInfo.mobile ||
      this.basicInfo.contactNo ||
      this.basicInfo.notifyVia ||
      this.basicInfo.sendVia ||
      this.basicInfo.lastResponseDate
    );
  }
  responseForm: FormGroup<Record<string, FormControl<string | string[] | Date | null>>> = this.fb.group({});
  submittedPayload: object | null = null;

  ngOnInit(): void {
    if (this.renderConfig) {
      this.applyConfig(this.renderConfig);
      return;
    }

    if (this.formConfigId) {
      this.loadConfig(this.formConfigId);
      return;
    }

    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const id = params.get('id') || '';
      this.loadConfig(id);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['renderConfig'] && this.renderConfig) {
      this.applyConfig(this.renderConfig);
      return;
    }

    if (changes['formConfigId'] && !changes['formConfigId'].firstChange && this.formConfigId) {
      this.loadConfig(this.formConfigId);
    }

    if (changes['initialAnswers'] && this.config) {
      this.applyInitialAnswers();
    }

    if (changes['readOnlyMode'] && this.responseForm) {
      this.setReadonlyState();
    }
  }

  controlName(question: FormConfigQuestion): string {
    return `question_${question.id}`;
  }

  onSubmit(): void {
    if (this.previewMode || this.readOnlyMode) {
      return;
    }

    if (this.responseForm.invalid || !this.config) {
      this.responseForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.mandatoryQuestions', 'Please answer all mandatory questions.')
      );
      return;
    }

    this.submittedPayload = {
      formId: this.config.formId,
      answers: this.responseForm.getRawValue()
    };

    const submitEvent = this.buildSubmitEvent();
    if (submitEvent) {
      this.formSubmitted.emit(submitEvent);
    }

    if (!this.formSubmitted.observers.length) {
      this.utilityService.showSuccess(
        this.t('messages.formResponseValidated', 'Form response validated successfully.')
      );
    }
  }

  downloadPdf(): void {
    if (!this.config) return;

    const renderEl = this.elRef.nativeElement.querySelector('.render-shell') as HTMLElement | null;
    if (!renderEl) return;

    // Clone the rendered form and strip button rows
    const clone = renderEl.cloneNode(true) as HTMLElement;
    clone.querySelector('.render-top-actions')?.remove();
    clone.querySelector('.render-top-spacer')?.remove();
    clone.querySelector('.dynamic-form-sticky-actions')?.remove();

    // Append clone directly to body — same page, so every CSS variable,
    // font, Angular scoped style and PrimeNG theme applies identically
    const overlay = document.createElement('div');
    overlay.id = 'tms-form-print-overlay';
    overlay.appendChild(clone);
    document.body.appendChild(overlay);

    // Inject scoped print styles
    const printStyle = document.createElement('style');
    printStyle.id = 'tms-form-print-style';
    printStyle.textContent = `
      @media screen { #tms-form-print-overlay { display: none; } }
      @media print {
        body > *:not(#tms-form-print-overlay) { display: none !important; }
        #tms-form-print-overlay { display: block; }
        #tms-form-print-overlay .render-shell { padding-bottom: 0 !important; }
        #tms-form-print-overlay .render-top-bar { display: block; text-align: center; }
        #tms-form-print-overlay .render-header-main { text-align: center; }
        #tms-form-print-overlay .card.render-section { break-inside: avoid; }
        @page { margin: 15mm; size: A4 portrait; }
      }
    `;
    document.head.appendChild(printStyle);

    const cleanup = () => {
      document.body.removeChild(overlay);
      document.head.removeChild(printStyle);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    window.print();
  }

  onBack(): void {
    if (this.embeddedMode) {
      this.closeRequested.emit();
      return;
    }
    this.router.navigateByUrl('/master/config/master-configs');
  }

  isInvalid(question: FormConfigQuestion): boolean {
    const control = this.responseForm.get(this.controlName(question));
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  private buildResponseForm(config: DynamicFormConfig): void {
    const controls: Record<string, FormControl<string | string[] | Date | null>> = {};

    if (config.inspectionDate) {
      controls['inspectionDate'] = this.fb.control<Date | null>(null, Validators.required);
    }

    config.sections.forEach((section) => {
      section.questions.forEach((question) => {
        const validators = question.mandatory ? [Validators.required] : [];
        const initialValue = question.fieldType === 'checkbox' ? [] : null;
        controls[this.controlName(question)] = this.fb.control<string | string[] | null>(initialValue, validators);
      });
    });

    this.responseForm = this.fb.group(controls);
    this.applyInitialAnswers();
    this.setReadonlyState();
  }

  private loadConfig(id: string): void {
    if (!id) {
      return;
    }

    this.formConfigService.getByIdOrFormId(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (config) => {
        if (!config) {
          this.utilityService.showWarn(
            this.t('errorMessages.formConfigNotFound', 'Form configuration was not found.')
          );
          return;
        }
        this.applyConfig(config);
      },
      error: (error) => {
        this.utilityService.showError(error?.error?.message || error?.message);
      }
    });
  }

  private applyConfig(config: DynamicFormConfig): void {
    this.config = config;
    this.currentLang = 'both';
    this.recomputeActiveData();
    this.buildResponseForm(config);
  }

  private applyInitialAnswers(): void {
    if (!this.initialAnswers || !this.responseForm) {
      return;
    }

    const patchValue: Record<string, string | string[] | Date | null> = {};

    Object.entries(this.initialAnswers).forEach(([key, value]) => {
      if (!this.responseForm.contains(key)) {
        return;
      }

      if (key === 'inspectionDate' && typeof value === 'string' && value) {
        patchValue[key] = new Date(value);
        return;
      }

      patchValue[key] = value;
    });

    this.responseForm.patchValue(patchValue);
  }

  private setReadonlyState(): void {
    if (!this.responseForm) {
      return;
    }

    if (this.readOnlyMode) {
      this.responseForm.disable({ emitEvent: false });
      return;
    }

    this.responseForm.enable({ emitEvent: false });
  }

  private buildSubmitEvent(): InspectionFormSubmitEvent | null {
    if (!this.config) {
      return null;
    }

    const answers = this.responseForm.getRawValue();
    const inspectionDateRaw = this.config.inspectionDate ? answers['inspectionDate'] : null;
    const inspectionDate = inspectionDateRaw instanceof Date ? inspectionDateRaw.toISOString() : null;

    const responses: InspectionSectionResponse[] = this.config.sections.map((section) => ({
      sectionId: section.id,
      sectionTitle: section.title,
      questions: section.questions.map((question) => ({
        questionId: question.id,
        question: question.question,
        fieldType: question.fieldType,
        mandatory: question.mandatory,
        photoRequired: !!question.photoRequired,
        answer: answers[this.controlName(question)] ?? null
      }))
    }));

    return {
      config: this.config,
      inspectionDate,
      responses,
      answers
    };
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}




