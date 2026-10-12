import { Component, EventEmitter, Input, OnInit, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import {
  PublicFormConfig,
  PublicFormQuestion,
  PublicFormSection,
  PublicFormSectionLocalized,
  PublicFormSubmitEvent,
  PublicSectionResponse
} from '../interfaces/public-form.interface';
import { FieldTextComponent } from './field-text.component';
import { FieldTextareaComponent } from './field-textarea.component';
import { FieldDropdownComponent } from './field-dropdown.component';
import { FieldCheckboxComponent } from './field-checkbox.component';
import { FieldRadioComponent } from './field-radio.component';
import { FieldDateComponent } from './field-date.component';

@Component({
  selector: 'app-dynamic-form-renderer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    FieldTextComponent,
    FieldTextareaComponent,
    FieldDropdownComponent,
    FieldCheckboxComponent,
    FieldRadioComponent,
    FieldDateComponent
  ],
  template: `
    <form [formGroup]="responseForm" (ngSubmit)="onSubmit()" class="render-form flex flex-col gap-4">
      
      <!-- Optional Inspection Date -->
      <div *ngIf="config.inspectionDate" class="card render-section-intro p-5 border border-slate-200/60 bg-white rounded-lg shadow-sm">
        <label class="form-label font-semibold text-sm text-slate-500 mb-1.5 block">
          {{ lang === 'hi' ? 'दिनांक' : t('label.inspectionDate', 'Inspection Date') }}
          <span *ngIf="lang === 'both'" class="italic font-normal text-xs ml-1 text-slate-400">(दिनांक)</span>
          <span class="text-red-500">*</span>
        </label>
        <app-field-date [form]="responseForm" controlName="inspectionDate" [showTime]="true"></app-field-date>
        <div *ngIf="isControlInvalid('inspectionDate')" class="text-red-500 font-semibold text-sm mt-1.5 block animate-fadein">
          {{ t('errorMessages.inspectionDateRequired', 'Inspection date is required.') }}
        </div>
      </div>

      <!-- Sections & Questions -->
      <div *ngFor="let section of displaySections; let sectionIndex = index" class="render-section mb-4 last:mb-0 w-full">
        <div class="render-section-header flex items-center gap-2 pb-2 mb-3 border-b-2 border-blue-500 w-full">
          <div class="render-section-index w-7 h-7 rounded-full bg-[#512da8] text-white flex items-center justify-center font-bold text-xs shadow-md shadow-purple-500/10">
            {{ sectionIndex + 1 }}
          </div>
          <h3 class="margin-0 font-bold text-base text-[#512da8] flex flex-wrap items-baseline gap-x-1.5">
              <span>{{ section.title }}</span>
              <span *ngIf="lang === 'both' && getBilingualSectionTitleHi(sectionIndex)" class="font-normal italic text-sm text-[#7c5cbf]">({{ getBilingualSectionTitleHi(sectionIndex) }})</span>
            </h3>
        </div>

        <div class="flex flex-col gap-4">
          <div *ngFor="let question of section.questions; let questionIndex = index" class="render-question last:mb-0 w-full">
            <div class="flex items-start gap-2.5">
              <span class="text-slate-800 font-bold text-base select-none leading-snug">{{ questionIndex + 1 }}.</span>
              <div class="flex-grow min-w-0">
                <label class="form-label font-bold mb-1.5 text-slate-800 text-base leading-snug flex flex-wrap items-baseline gap-x-1.5">
                  <span>{{ question.question }}<span *ngIf="question.mandatory" class="text-red-500 ml-0.5 font-bold">*</span></span>
                  <span *ngIf="lang === 'both' && getBilingualQuestionHi(sectionIndex, questionIndex)" class="text-slate-500 italic font-normal text-sm">({{ getBilingualQuestionHi(sectionIndex, questionIndex) }})</span>
                </label>

                <!-- Dynamic Fields Container -->
                <div class="mt-1.5">
                  <app-field-text
                    *ngIf="question.fieldType === 'text'"
                    [form]="responseForm"
                    [controlName]="controlName(question)"
                    [placeholder]="t('placeholder.enterAnswer', 'Enter your answer')"
                  ></app-field-text>

                  <app-field-textarea
                    *ngIf="question.fieldType === 'textarea'"
                    [form]="responseForm"
                    [controlName]="controlName(question)"
                    [placeholder]="t('placeholder.enterDetailedAnswer', 'Enter detailed answer')"
                  ></app-field-textarea>

                  <app-field-dropdown
                    *ngIf="question.fieldType === 'dropdown'"
                    [form]="responseForm"
                    [controlName]="controlName(question)"
                    [options]="question.options || []"
                    [placeholder]="t('placeholder.selectOption', 'Select an option')"
                  ></app-field-dropdown>

                  <app-field-checkbox
                    *ngIf="question.fieldType === 'checkbox'"
                    [form]="responseForm"
                    [controlName]="controlName(question)"
                    [options]="question.options || []"
                    [displayLabels]="getDisplayLabels(sectionIndex, questionIndex)"
                  ></app-field-checkbox>

                  <app-field-radio
                    *ngIf="question.fieldType === 'radio'"
                    [form]="responseForm"
                    [controlName]="controlName(question)"
                    [options]="question.options || []"
                    [displayLabels]="getDisplayLabels(sectionIndex, questionIndex)"
                  ></app-field-radio>

                  <app-field-date
                    *ngIf="question.fieldType === 'date' || question.fieldType === 'datepicker'"
                    [form]="responseForm"
                    [controlName]="controlName(question)"
                    [showTime]="false"
                  ></app-field-date>
                </div>

                <div *ngIf="isInvalid(question)" class="text-red-500 font-semibold text-sm mt-1.5 block animate-fadein">
                  {{ t('errorMessages.questionRequired', 'This question is required.') }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div *ngIf="!readOnly" class="flex justify-end items-center mt-4 pt-3 border-t border-slate-100 w-full">
        <button
          type="submit"
          [disabled]="submitting"
          class="rounded-full bg-[#512da8] hover:bg-[#4527a0] active:scale-95 text-white py-2.5 px-6 font-bold shadow-lg shadow-purple-500/20 flex items-center gap-2 transition-all duration-200 border-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed text-sm"
        >
          <i class="pi pi-check-circle text-base"></i>
          <span>{{ lang === 'hi' ? 'सुरक्षित करें' : t('buttons.submit', 'Submit') }}<ng-container *ngIf="lang === 'both'"> (सुरक्षित करें)</ng-container></span>
        </button>
      </div>

      <!-- Already Submitted Notice -->
      <div *ngIf="readOnly" class="mt-8 p-5 text-center bg-slate-50 text-slate-500 border border-slate-200/60 rounded-xl font-semibold flex items-center justify-center gap-2 w-full">
        <i class="pi pi-info-circle text-lg text-[#512da8]"></i>
        <span class="text-slate-600 text-base">{{ t('messages.formAlreadySubmitted', 'Form already submitted') }}</span>
      </div>
    </form>
  `
})
export class DynamicFormRendererComponent implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() config!: PublicFormConfig;
  @Input() initialAnswers: Record<string, any> | null = null;
  @Input() submitting = false;
  @Input() readOnly = false;
  @Input() lang: 'en' | 'hi' | 'both' = 'both';
  @Input() sectionsHi?: PublicFormSectionLocalized[];

  @Output() formSubmitted = new EventEmitter<PublicFormSubmitEvent>();
  @Output() cancelled = new EventEmitter<void>();

  responseForm: FormGroup<Record<string, FormControl<any>>> = this.fb.group({});

  // Stable pre-computed display arrays — rebuilt only when lang/config/sectionsHi changes
  displaySections: PublicFormSection[] = [];
  private displayOptionsMap: string[][][] = [];
  private bilingualData: { titleHi: string; questions: { questionHi: string }[] }[] = [];

  ngOnInit(): void {
    if (this.config) {
      this.buildForm();
      this.recomputeDisplay();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['config'] && this.config && !changes['config'].firstChange) {
      this.buildForm();
      this.recomputeDisplay();
    }
    if ((changes['lang'] || changes['sectionsHi']) && this.config) {
      this.recomputeDisplay();
    }
    if (changes['initialAnswers'] && this.initialAnswers) {
      this.applyInitialAnswers();
    }
    if (changes['readOnly'] && this.responseForm) {
      if (this.readOnly) {
        this.responseForm.disable({ emitEvent: false });
      } else {
        this.responseForm.enable({ emitEvent: false });
      }
    }
  }

  getDisplayLabels(si: number, qi: number): string[] {
    return this.displayOptionsMap[si]?.[qi] ?? [];
  }

  getBilingualSectionTitleHi(si: number): string {
    return this.bilingualData[si]?.titleHi || '';
  }

  getBilingualQuestionHi(si: number, qi: number): string {
    return this.bilingualData[si]?.questions[qi]?.questionHi || '';
  }

  private recomputeDisplay(): void {
    if (!this.config) {
      this.displaySections = [];
      this.displayOptionsMap = [];
      this.bilingualData = [];
      return;
    }

    const hiSections = this.sectionsHi;
    if (this.lang === 'hi' && hiSections?.length) {
      this.displaySections = hiSections.map((hiSec: PublicFormSectionLocalized, si: number) => {
        const enSec = this.config.sections[si] ?? { id: hiSec.id, title: hiSec.title, questions: [] };
        return {
          id: enSec.id,
          title: hiSec.title,
          questions: enSec.questions.map((enQ: PublicFormQuestion, qi: number) => ({
            ...enQ,
            question: hiSec.questions[qi]?.question ?? enQ.question
          }))
        };
      });
      this.displayOptionsMap = this.config.sections.map((sec, si) =>
        sec.questions.map((q, qi) => {
          const enOptions = q.options || [];
          const hiRaw = hiSections[si]?.questions[qi]?.options || [];
          return enOptions.map((enOpt, i) => {
            const hiOpt = hiRaw[i];
            if (hiOpt == null) return enOpt;
            if (typeof hiOpt === 'string') return hiOpt;
            return (hiOpt as { key: string; label: string }).label;
          });
        })
      );
      this.bilingualData = [];
    } else if (this.lang === 'both') {
      this.displaySections = this.config.sections;
      this.displayOptionsMap = this.config.sections.map((sec, si) =>
        sec.questions.map((q, qi) => {
          const enOptions = q.options || [];
          const hiRaw = hiSections?.[si]?.questions[qi]?.options || [];
          return enOptions.map((enOpt, i) => {
            const hiOpt = hiRaw[i];
            if (!hiOpt) return enOpt;
            const hiLabel = typeof hiOpt === 'string' ? hiOpt : (hiOpt as { key: string; label: string }).label;
            return hiLabel ? `${enOpt} (${hiLabel})` : enOpt;
          });
        })
      );
      this.bilingualData = this.config.sections.map((sec, si) => ({
        titleHi: hiSections?.[si]?.title || '',
        questions: sec.questions.map((q, qi) => ({
          questionHi: hiSections?.[si]?.questions[qi]?.question || ''
        }))
      }));
    } else {
      this.displaySections = this.config.sections;
      this.displayOptionsMap = this.config.sections.map(sec =>
        sec.questions.map(q => q.options || [])
      );
      this.bilingualData = [];
    }
  }

  controlName(question: PublicFormQuestion): string {
    return `question_${question.id}`;
  }

  isInvalid(question: PublicFormQuestion): boolean {
    const name = this.controlName(question);
    const control = this.responseForm.get(name);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  isControlInvalid(name: string): boolean {
    const control = this.responseForm.get(name);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  onBack(): void {
    this.cancelled.emit();
  }

  onSubmit(): void {
    if (this.responseForm.invalid) {
      this.responseForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.mandatoryQuestions', 'Please answer all mandatory questions.')
      );
      this.scrollToFirstInvalid();
      return;
    }

    const answers = this.responseForm.getRawValue();
    const inspectionDateRaw = this.config.inspectionDate ? answers['inspectionDate'] : null;
    const inspectionDate = inspectionDateRaw instanceof Date ? inspectionDateRaw.toISOString() : null;

    const responses: PublicSectionResponse[] = this.config.sections.map((section) => ({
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

    this.formSubmitted.emit({
      config: this.config,
      inspectionDate,
      responses
    });
  }

  private buildForm(): void {
    const controls: Record<string, FormControl<any>> = {};

    if (this.config.inspectionDate) {
      controls['inspectionDate'] = this.fb.control<Date | null>(null, Validators.required);
    }

    this.config.sections.forEach((section) => {
      section.questions.forEach((question) => {
        const validators = question.mandatory ? [Validators.required] : [];
        const initialValue = question.fieldType === 'checkbox' ? [] : null;
        controls[this.controlName(question)] = this.fb.control<any>(initialValue, validators);
      });
    });

    this.responseForm = this.fb.group(controls);
    this.applyInitialAnswers();
    if (this.readOnly) {
      this.responseForm.disable({ emitEvent: false });
    }
  }

  private applyInitialAnswers(): void {
    if (!this.initialAnswers || !this.responseForm) return;

    const patchValue: Record<string, any> = {};
    Object.entries(this.initialAnswers).forEach(([key, value]) => {
      if (!this.responseForm.contains(key)) return;

      if (key === 'inspectionDate' && typeof value === 'string' && value) {
        patchValue[key] = new Date(value);
      } else {
        patchValue[key] = value;
      }
    });

    this.responseForm.patchValue(patchValue);
  }

  private scrollToFirstInvalid(): void {
    setTimeout(() => {
      const firstInvalid = document.querySelector('.ng-invalid:not(form)');
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const input = firstInvalid.querySelector('input, textarea, select, [tabindex="0"]') as HTMLElement;
        if (input) {
          input.focus();
        }
      }
    }, 100);
  }
}
