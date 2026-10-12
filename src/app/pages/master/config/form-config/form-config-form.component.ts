import { TranslationService } from '@/core/i18n/translation.service';
import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TooltipModule } from 'primeng/tooltip';
import { Subject, takeUntil } from 'rxjs';
import { COMPONENT_ENDPOINTS } from '@/apiEndPoint';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { DynamicFormConfig, FormConfigFieldType, FormConfigQuestion, FormConfigSection, SelectOption, FormConfigComponentRef } from './form-config.model';
import { FormConfigService } from './form-config.service';
import { FormConfigRenderComponent } from './form-config-render.component';
import { GlobalService } from '@/pages/masterData/global/global.service';

type QuestionFormGroup = FormGroup<{
  id: FormControl<number>;
  question: FormControl<string>;
  fieldType: FormControl<FormConfigFieldType>;
  mandatory: FormControl<boolean>;
  photoRequired: FormControl<boolean>;
  options: FormArray<FormControl<string>>;
}>;

type SectionFormGroup = FormGroup<{
  id: FormControl<number>;
  title: FormControl<string>;
  questions: FormArray<QuestionFormGroup>;
}>;

type QuestionEditorValue = {
  id: number;
  question: string;
  fieldType: FormConfigFieldType;
  mandatory: boolean;
  photoRequired: boolean;
  options: string[];
};

type ActiveQuestionEditor = {
  sectionIndex: number;
  questionIndex: number;
  isNew: boolean;
  initialValue: QuestionEditorValue | null;
};

@Component({
  selector: 'app-form-config-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    DropdownModule,
    DialogModule,
    DatePickerModule,
    RadioButtonModule,
    CheckboxModule,
    ToggleSwitchModule,
    ButtonModule,
    TooltipModule,
    FormConfigRenderComponent],
  templateUrl: './form-config-form.component.html',
  styleUrl: './form-config-form.component.scss',
  encapsulation: ViewEncapsulation.None,
  providers: []
})
export class FormConfigFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly globalService = inject(GlobalService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly formConfigService = inject(FormConfigService);
  private readonly utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly destroy$ = new Subject<void>();
  private readonly navigationInfo = this.router.getCurrentNavigation()?.extras?.info as {
    initialValue?: DynamicFormConfig;
    viewOnly?: boolean;
    returnUrl?: string;
  } | undefined;

  readonly fieldTypeOptions: SelectOption[] = [
    { label: this.t('label.text', 'Text'), value: 'text' },
    { label: this.t('label.paragraph', 'Paragraph'), value: 'textarea' },
    { label: this.t('label.singleChoice', 'Single Choice'), value: 'radio' },
    { label: this.t('label.multiChoice', 'Multi Choice'), value: 'checkbox' }
  ];

  form!: FormGroup<{
    formId: FormControl<string>;
    heading: FormControl<string>;
    title: FormControl<string>;
    moduleId: FormControl<string>;
    subModuleId: FormControl<string>;
    componentId: FormControl<string>;
    inspectionDate: FormControl<boolean>;
    showQuestionNumbers: FormControl<boolean>;
    sections: FormArray<SectionFormGroup>;
  }>;

  moduleOptions: SelectOption[] = [];
  subModuleOptions: SelectOption[] = [];
  componentOptions: SelectOption[] = [];
  selectedModuleId: string | null = null;
  selectedSubModuleId: string | null = null;
  isReadOnly = false;
  formConfigId: string | null = null;
  returnUrl = '/master/config/master-configs';
  showPreviewDialog = false;
  previewConfig: DynamicFormConfig | null = null;
  activeQuestionEditor: ActiveQuestionEditor | null = null;
  private isPopulating = false;
  /** Hindi fields preserved from the loaded config — not editable in the form but passed to preview */
  private loadedHindiFields: { headingHi?: string; titleHi?: string; sectionsHi?: any[] } = {};
  private readonly endpoints = {
    component: COMPONENT_ENDPOINTS.GET_ALL
  };

  ngOnInit(): void {
    this.initializeForm();
    this.loadModuleOptions();

    const state = window.history.state as { row?: DynamicFormConfig; viewOnly?: boolean; returnUrl?: string };
    const selectedConfig = this.navigationInfo?.initialValue || state?.row;
    this.returnUrl = this.navigationInfo?.returnUrl || state?.returnUrl || this.returnUrl;

    if (selectedConfig && Object.keys(selectedConfig).length) {
      this.formConfigId = selectedConfig.id || null;
      this.loadedHindiFields = {
        headingHi: selectedConfig.headingHi,
        titleHi: selectedConfig.titleHi,
        sectionsHi: selectedConfig.sectionsHi
      };
      this.populateForm(selectedConfig);
    } else {
      this.addSection();
      this.enterQuestionEditMode(0, 0, { isNew: true });
    }

    const isReleased = selectedConfig?.status?.codeValue === 'Released' || (selectedConfig as any)?.isReleased === true;
    if (this.navigationInfo?.viewOnly || state?.viewOnly || isReleased) {
      this.isReadOnly = true;
      this.form.disable({ emitEvent: false });
    }
  }

  get sections(): FormArray<SectionFormGroup> {
    return this.form.controls.sections;
  }

  questions(sectionIndex: number): FormArray<QuestionFormGroup> {
    return this.sections.at(sectionIndex).controls.questions;
  }

  optionControls(sectionIndex: number, questionIndex: number): FormArray<FormControl<string>> {
    return this.questions(sectionIndex).at(questionIndex).controls.options;
  }

  requiresOptions(sectionIndex: number, questionIndex: number): boolean {
    const fieldType = this.questions(sectionIndex).at(questionIndex).controls.fieldType.value;
    return fieldType === 'radio' || fieldType === 'checkbox';
  }

  addSection(): void {
    this.sections.push(this.createSectionGroup({
      id: this.nextSectionId(),
      title: '',
      questions: [this.createDefaultQuestion()]
    }));
  }

  addSectionAfter(sectionIndex: number): void {
    this.sections.insert(sectionIndex + 1, this.createSectionGroup({
      id: this.nextSectionId(),
      title: '',
      questions: [this.createDefaultQuestion()]
    }));
    this.enterQuestionEditMode(sectionIndex + 1, 0, { isNew: true });
  }

  removeSection(sectionIndex: number): void {
    if (this.sections.length === 1) {
      this.utilityService.showWarn(
        this.t('errorMessages.oneSectionRequired', 'At least one section is required.')
      );
      return;
    }
    this.sections.removeAt(sectionIndex);
  }

  addQuestion(sectionIndex: number): void {
    this.questions(sectionIndex).push(this.createQuestionGroup(this.createDefaultQuestion()));
    this.enterQuestionEditMode(sectionIndex, this.questions(sectionIndex).length - 1, { isNew: true });
  }

  removeQuestion(sectionIndex: number, questionIndex: number): void {
    const questions = this.questions(sectionIndex);
    if (questions.length === 1) {
      this.utilityService.showWarn(
        this.t('errorMessages.oneQuestionRequired', 'At least one question is required in each section.')
      );
      return;
    }
    questions.removeAt(questionIndex);
    this.realignActiveEditorAfterRemove(sectionIndex, questionIndex);
  }

  copyQuestion(sectionIndex: number, questionIndex: number): void {
    const source = this.questions(sectionIndex).at(questionIndex).getRawValue();
    const copiedQuestion = {
      id: this.nextQuestionId(),
      question: source.question,
      fieldType: source.fieldType,
      mandatory: source.mandatory,
      photoRequired: !!source.photoRequired,
      options: [...(source.options || [])]
    };

    this.questions(sectionIndex).insert(questionIndex + 1, this.createQuestionGroup(copiedQuestion));
    this.enterQuestionEditMode(sectionIndex, questionIndex + 1, { isNew: true });
  }

  enterQuestionEditMode(sectionIndex: number, questionIndex: number, options?: { isNew?: boolean }): void {
    const isNew = !!options?.isNew;
    const question = this.questions(sectionIndex).at(questionIndex);

    this.activeQuestionEditor = {
      sectionIndex,
      questionIndex,
      isNew,
      initialValue: isNew ? null : this.getQuestionEditorValue(question)
    };
  }

  cancelQuestionEdit(sectionIndex: number, questionIndex: number): void {
    if (!this.isQuestionInEditMode(sectionIndex, questionIndex)) {
      return;
    }

    if (this.activeQuestionEditor?.isNew) {
      const sectionQuestions = this.questions(sectionIndex);
      if (sectionQuestions.length > 1) {
        sectionQuestions.removeAt(questionIndex);
      } else {
        const question = sectionQuestions.at(questionIndex);
        question.patchValue(this.createDefaultQuestion(), { emitEvent: false });
        question.controls.options.clear();
      }
      this.activeQuestionEditor = null;
      return;
    }

    if (this.activeQuestionEditor?.initialValue) {
      const question = this.questions(sectionIndex).at(questionIndex);
      const previous = this.activeQuestionEditor.initialValue;
      question.patchValue({
        id: previous.id,
        question: previous.question,
        fieldType: previous.fieldType,
        mandatory: previous.mandatory,
        photoRequired: previous.photoRequired
      }, { emitEvent: false });

      question.controls.options.clear();
      previous.options.forEach((option) => {
        question.controls.options.push(this.fb.nonNullable.control(option, Validators.required));
      });
    }

    this.activeQuestionEditor = null;
  }

  updateQuestion(sectionIndex: number, questionIndex: number): void {
    const questionForm = this.questions(sectionIndex).at(questionIndex);
    const requiresOptions = this.requiresOptions(sectionIndex, questionIndex);
    const hasValidOptions = !requiresOptions ||
      questionForm.controls.options.controls.some((option) => option.value.trim());

    if (questionForm.invalid || !hasValidOptions) {
      questionForm.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.questionRequired', 'Please complete question details before updating.')
      );
      return;
    }

    this.activeQuestionEditor = null;
  }

  isQuestionInEditMode(sectionIndex: number, questionIndex: number): boolean {
    return this.activeQuestionEditor?.sectionIndex === sectionIndex && this.activeQuestionEditor?.questionIndex === questionIndex;
  }

  addOption(sectionIndex: number, questionIndex: number): void {
    this.optionControls(sectionIndex, questionIndex).push(this.fb.nonNullable.control('', Validators.required));
  }

  removeOption(sectionIndex: number, questionIndex: number, optionIndex: number): void {
    const options = this.optionControls(sectionIndex, questionIndex);
    if (options.length <= 1) {
      this.utilityService.showWarn(
        this.t('errorMessages.oneOptionRequired', 'At least one option is required.')
      );
      return;
    }
    options.removeAt(optionIndex);
  }

  onFieldTypeChange(sectionIndex: number, questionIndex: number): void {
    const question = this.questions(sectionIndex).at(questionIndex);
    const options = question.controls.options;

    while (options.length) {
      options.removeAt(0);
    }

    if (this.requiresOptions(sectionIndex, questionIndex)) {
      options.push(this.fb.nonNullable.control('', Validators.required));
      options.push(this.fb.nonNullable.control('', Validators.required));
    }
  }

  onSubmit(release: boolean = false): void {
    if (this.form.invalid || !this.hasValidSections()) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.formConfigRequired', 'Please fill all mandatory form configuration fields.')
      );
      return;
    }

    const payload = this.buildPayload();
    if (release) {
      payload.release = true;
    }
    const request$ = this.formConfigId
      ? this.formConfigService.update(this.formConfigId, payload)
      : this.formConfigService.add(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.utilityService.showSuccess(release
          ? this.t('messages.releasedSuccessfully', 'Released successfully')
          : this.formConfigId
            ? this.t('messages.formConfigUpdated', 'Form configuration updated successfully')
            : this.t('messages.formConfigCreated', 'Form configuration created successfully'));
        this.router.navigateByUrl(this.returnUrl);
      },
      error: (error) => {
        this.utilityService.showError(error?.error?.message || error?.message);
      }
    });
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  openPreview(): void {
    if (!this.hasValidSections()) {
      this.form.markAllAsTouched();
      this.utilityService.showWarn(
        this.t('errorMessages.previewConfigRequired', 'Please add section titles, questions, and options before preview.')
      );
      return;
    }

    this.previewConfig = { ...this.buildPayload(), ...this.loadedHindiFields };
    this.showPreviewDialog = true;
  }

  closePreview(): void {
    this.showPreviewDialog = false;
  }

  resetForm(): void {
    if (this.isReadOnly) {
      return;
    }
    this.form.reset({
      formId: this.generateFormId(),
      heading: '',
      title: '',
      moduleId: '',
      subModuleId: '',
      componentId: '',
      inspectionDate: true,
      showQuestionNumbers: true
    });
    this.selectedModuleId = null;
    this.selectedSubModuleId = null;
    this.subModuleOptions = [];
    this.componentOptions = [];
    this.sections.clear();
    this.addSection();
    this.enterQuestionEditMode(0, 0, { isNew: true });
  }

  onModuleDropdownTypeahead(event: { filter?: string }): void {
    const endpoint = `${environment.baseUrls.api}${this.endpoints.component}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      event?.filter ?? '',
      'componentName',
      { sortBy: 'componentName', sortOrder: 'asc', filters: { componentType: 'Module' } }
    ).pipe(takeUntil(this.destroy$)).subscribe((response: { data?: { data?: { id: string; componentName: string }[] } }) => {
      this.moduleOptions = this.mapComponentOptions(response?.data?.data || []);
    });
  }

  onSubModuleDropdownTypeahead(event: { filter?: string }): void {
    if (!this.selectedModuleId) {
      return;
    }
    const endpoint = `${environment.baseUrls.api}${this.endpoints.component}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      event?.filter ?? '',
      'componentName',
      {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Sub-Module', parentId: this.selectedModuleId }
      }
    ).pipe(takeUntil(this.destroy$)).subscribe((response: { data?: { data?: { id: string; componentName: string }[] } }) => {
      this.subModuleOptions = this.mapComponentOptions(response?.data?.data || []);
    });
  }

  onComponentDropdownTypeahead(event: { filter?: string }): void {
    if (!this.selectedSubModuleId) {
      return;
    }
    const endpoint = `${environment.baseUrls.api}${this.endpoints.component}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      event?.filter ?? '',
      'componentName',
      {
        sortBy: 'componentName',
        sortOrder: 'asc',
        filters: { componentType: 'Component', parentId: this.selectedSubModuleId }
      }
    ).pipe(takeUntil(this.destroy$)).subscribe((response: { data?: { data?: { id: string; componentName: string }[] } }) => {
      this.componentOptions = this.mapComponentOptions(response?.data?.data || []);
    });
  }

  private initializeForm(): void {
    this.form = this.fb.group({
      formId: this.fb.nonNullable.control(this.generateFormId(), Validators.required),
      heading: this.fb.nonNullable.control('', Validators.required),
      title: this.fb.nonNullable.control('', Validators.required),
      moduleId: this.fb.nonNullable.control('', Validators.required),
      subModuleId: this.fb.nonNullable.control('', Validators.required),
      componentId: this.fb.nonNullable.control('', Validators.required),
      inspectionDate: this.fb.nonNullable.control(true),
      showQuestionNumbers: this.fb.nonNullable.control(true),
      sections: this.fb.array<SectionFormGroup>([])
    });

    this.form.controls.moduleId.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((moduleId) => {
      this.selectedModuleId = moduleId || null;
      if (!this.isPopulating) {
        this.form.patchValue({ subModuleId: '', componentId: '' }, { emitEvent: false });
        this.loadSubModuleOptions(moduleId);
      }
    });

    this.form.controls.subModuleId.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((subModuleId) => {
      this.selectedSubModuleId = subModuleId || null;
      if (!this.isPopulating) {
        this.form.patchValue({ componentId: '' }, { emitEvent: false });
        this.loadComponentOptions(subModuleId);
      }
    });
  }

  private populateForm(config: DynamicFormConfig): void {
    this.isPopulating = true;
    const moduleId = config.moduleId || this.getRelationId(config.module);
    const subModuleId = config.subModuleId || this.getRelationId(config.subModule);
    const componentId = config.componentId || this.getRelationId(config.component);

    this.form.patchValue({
      formId: config.formId || this.generateFormId(),
      heading: config.heading || '',
      title: config.title || '',
      moduleId,
      subModuleId,
      componentId,
      inspectionDate: !!config.inspectionDate,
      showQuestionNumbers: config.showQuestionNumbers !== false
    }, { emitEvent: false });

    this.selectedModuleId = moduleId || null;
    this.selectedSubModuleId = subModuleId || null;
    this.seedSelectedOptions(config);

    this.sections.clear();
    const sections = Array.isArray(config.sections) && config.sections.length ? config.sections : [];
    sections.forEach((section) => this.sections.push(this.createSectionGroup(section)));
    if (!this.sections.length) {
      this.addSection();
    }

    this.isPopulating = false;
  }

  private createSectionGroup(section: FormConfigSection): SectionFormGroup {
    return this.fb.group({
      id: this.fb.nonNullable.control(section.id),
      title: this.fb.nonNullable.control(section.title || '', Validators.required),
      questions: this.fb.array<QuestionFormGroup>(
        (section.questions?.length ? section.questions : [this.createDefaultQuestion()]).map((question) => this.createQuestionGroup(question))
      )
    });
  }

  private createQuestionGroup(question: FormConfigQuestion): QuestionFormGroup {
    return this.fb.group({
      id: this.fb.nonNullable.control(question.id),
      question: this.fb.nonNullable.control(question.question || '', Validators.required),
      fieldType: this.fb.nonNullable.control(question.fieldType || 'text', Validators.required),
      mandatory: this.fb.nonNullable.control(!!question.mandatory),
      photoRequired: this.fb.nonNullable.control(!!question.photoRequired),
      options: this.fb.array<FormControl<string>>(
        (question.options || []).map((option) => this.fb.nonNullable.control(option, Validators.required))
      )
    });
  }

  private createDefaultQuestion() {
    return {
      id: this.nextQuestionId(),
      question: '',
      fieldType: 'text' as FormConfigFieldType,
      mandatory: false,
      photoRequired: false,
      options: []
    };
  }

  private buildPayload(): DynamicFormConfig {
    const raw = this.form.getRawValue();
    return {
      formId: raw.formId,
      heading: raw.heading,
      title: raw.title,
      moduleId: raw.moduleId,
      subModuleId: raw.subModuleId,
      componentId: raw.componentId,
      inspectionDate: raw.inspectionDate,
      showQuestionNumbers: raw.showQuestionNumbers,
      sections: raw.sections.map((section) => ({
        id: section.id,
        title: section.title,
        questions: section.questions.map((question) => {
          const baseQuestion = {
            id: question.id,
            question: question.question,
            fieldType: question.fieldType,
            mandatory: question.mandatory,
            photoRequired: question.photoRequired
          };
          const options = question.options.map((option) => option.trim()).filter(Boolean);
          return options.length ? { ...baseQuestion, options } : baseQuestion;
        })
      }))
    };
  }

  private hasValidSections(): boolean {
    const payload = this.buildPayload();
    return payload.sections.length > 0 && payload.sections.every((section) =>
      section.title.trim() &&
      section.questions.length > 0 &&
      section.questions.every((question) =>
        question.question.trim() &&
        (!['radio', 'checkbox'].includes(question.fieldType) || (question.options?.length || 0) > 0)
      )
    );
  }

  private realignActiveEditorAfterRemove(sectionIndex: number, questionIndex: number): void {
    if (!this.activeQuestionEditor || this.activeQuestionEditor.sectionIndex !== sectionIndex) {
      return;
    }

    if (this.activeQuestionEditor.questionIndex === questionIndex) {
      this.activeQuestionEditor = null;
      return;
    }

    if (this.activeQuestionEditor.questionIndex > questionIndex) {
      this.activeQuestionEditor = {
        ...this.activeQuestionEditor,
        sectionIndex,
        questionIndex: this.activeQuestionEditor.questionIndex - 1
      };
    }
  }

  private getQuestionEditorValue(question: QuestionFormGroup): QuestionEditorValue {
    const raw = question.getRawValue();
    return {
      id: raw.id,
      question: raw.question,
      fieldType: raw.fieldType,
      mandatory: raw.mandatory,
      photoRequired: raw.photoRequired,
      options: [...raw.options]
    };
  }

  private loadModuleOptions(): void {
    this.globalService.getMenuMaster({
      sortBy: 'componentName',
      sortOrder: 'asc',
      filters: { componentType: 'Module' }
    }).pipe(takeUntil(this.destroy$)).subscribe((response: { data?: { data?: { id: string; componentName: string }[] } }) => {
      this.moduleOptions = this.mapComponentOptions(response?.data?.data || []);
    });
  }

  private loadSubModuleOptions(moduleId: string): void {
    if (!moduleId) {
      this.subModuleOptions = [];
      return;
    }
    this.globalService.getMenuMaster({
      sortBy: 'componentName',
      sortOrder: 'asc',
      filters: { componentType: 'Sub-Module', parentId: moduleId }
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: { data?: { data?: { id: string; componentName: string }[] } }) => {
        this.subModuleOptions = this.mapComponentOptions(response?.data?.data || []);
      },
      error: () => {
        this.subModuleOptions = [];
      }
    });
  }

  private loadComponentOptions(subModuleId: string): void {
    if (!subModuleId) {
      this.componentOptions = [];
      return;
    }
    this.globalService.getMenuMaster({
      sortBy: 'componentName',
      sortOrder: 'asc',
      filters: { componentType: 'Component', parentId: subModuleId }
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: { data?: { data?: { id: string; componentName: string }[] } }) => {
        this.componentOptions = this.mapComponentOptions(response?.data?.data || []);
      },
      error: () => {
        this.componentOptions = [];
      }
    });
  }

  private seedSelectedOptions(config: DynamicFormConfig & { moduleName?: string; subModuleName?: string; componentName?: string }): void {
    const moduleId = config.moduleId || this.getRelationId(config.module);
    const subModuleId = config.subModuleId || this.getRelationId(config.subModule);
    const componentId = config.componentId || this.getRelationId(config.component);

    this.moduleOptions = this.withSelectedOption(this.moduleOptions, moduleId, this.getRelationLabel(config.module, config.moduleName));
    this.subModuleOptions = this.withSelectedOption(this.subModuleOptions, subModuleId, this.getRelationLabel(config.subModule, config.subModuleName));
    this.componentOptions = this.withSelectedOption(this.componentOptions, componentId, this.getRelationLabel(config.component, config.componentName));
  }

  private getRelationId(value?: string | FormConfigComponentRef): string {
    if (!value) {
      return '';
    }
    return typeof value === 'string' ? value : value.id || '';
  }

  private getRelationLabel(value?: string | FormConfigComponentRef, fallbackLabel?: string): string | undefined {
    if (fallbackLabel) {
      return fallbackLabel;
    }
    if (!value || typeof value === 'string') {
      return undefined;
    }
    return value.componentName || value.moduleName || value.id;
  }

  private withSelectedOption(options: SelectOption[], value?: string, label?: string): SelectOption[] {
    if (!value || options.some((option) => option.value === value)) {
      return options;
    }
    return [{ value, label: label || value }, ...options];
  }

  private mapComponentOptions(items: { id: string; componentName: string }[]): SelectOption[] {
    return items.map((item) => ({
      label: item.componentName,
      value: item.id
    }));
  }

  private nextSectionId(): number {
    const ids = this.sections.controls.map((section) => section.controls.id.value);
    return Math.max(0, ...ids) + 1;
  }

  private nextQuestionId(): number {
    const ids = this.sections.controls.flatMap((section) =>
      section.controls.questions.controls.map((question) => question.controls.id.value)
    );
    return Math.max(100, ...ids) + 1;
  }

  private generateFormId(): string {
    return `FORM_${Date.now()}`;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}




