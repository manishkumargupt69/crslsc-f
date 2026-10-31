import {
  Component, Input, Output, EventEmitter, OnInit, OnChanges, AfterViewInit, SimpleChanges, ViewChild, TemplateRef, inject,
  ChangeDetectorRef,
  OnDestroy,
  ViewEncapsulation
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { RadioButtonModule } from 'primeng/radiobutton';
import { CheckboxModule } from 'primeng/checkbox';
import { TooltipModule } from 'primeng/tooltip';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { SimpleDocumentUploadComponent, FileUploadConfig, UploadedFile } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { OperationService } from '../../operation.service';
import { getAuditParameterTableColumns } from '../assesment-request-form/main-parameter-columns';

@Component({
  selector: 'app-assessment-audit',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputNumberModule,
    TextareaModule,
    TooltipModule,
    RadioButtonModule,
    CheckboxModule,
    SortableFilterTableComponent,
    SimpleDocumentUploadComponent
  ],
  templateUrl: './assessment-audit.component.html',
  styleUrl: './assessment-audit.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class AssessmentAuditComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  private readonly translationService = inject(TranslationService);
  private readonly operationService = inject(OperationService);
  private readonly utilityService = inject(UtilityService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() visible = false;
  @Input() assessment: any = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() saved = new EventEmitter<any>();

  @ViewChild('lineNoTpl', { static: false }) lineNoTpl!: TemplateRef<any>;
  @ViewChild('mandatoryTpl', { static: false }) mandatoryTpl!: TemplateRef<any>;
  @ViewChild('auditActionTpl', { static: false }) auditActionTpl!: TemplateRef<any>;

  isLoading = false;
  isSaving = false;
  parameters: any[] = [];
  columns: SortableFilterColumn[] = [];
  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  // 5 Stars representing 1 to 10 scale (each star has 2 halves)
  readonly stars = [1, 2, 3, 4, 5];

  // Parameter Audit Modal State (takes Rating, Answer, and Document)
  auditParamDialogVisible = false;
  activeParam: any = null;
  activeParamIndex = -1;
  popupRating: number | null = null;
  popupAnswer = '';
  popupRatingRemarks = '';
  popupSingleAnswer = '';
  popupMultipleAnswers: string[] = [];
  activeParamOptions: string[] = [];
  popupRatingError = false;
  activeParamFiles: UploadedFile[] = [];
  isParamDetailsExpanded = false;
  auditViewMode: 'list' | 'tab' = 'tab';

  docUploadConfig: FileUploadConfig = {
    maxFileSize: 25,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp'],
    multipleFiles: false,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'grid',
    groupByDocumentType: false
  };

  ngOnInit(): void {
    this.columns = getAuditParameterTableColumns(this.t);
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoTpl,
      mandatory: this.mandatoryTpl
    };
    this.cdr.markForCheck();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && this.visible && this.assessment?.id) {
      this.auditViewMode = 'tab';
      this.loadParameters();
    }
  }

  get dialogTitle(): string {
    const no = this.assessment?.assessmentNo || '';
    const baseTitle = this.t('dialogs.auditAssessment', 'Audit Assessment');
    return no ? `${baseTitle} - ${no}` : baseTitle;
  }

  loadParameters(): void {
    if (!this.assessment?.id) return;

    this.isLoading = true;
    this.parameters = [];

    const detailPayload = {
      include: {
        parameters: {
          include: {
            mainParameter: { select: { codeValue: true } },
            parameterType: { select: { codeValue: true } },
            domain: { select: { codeValue: true } },
            apiSource: { select: { codeValue: true } },
            country: { select: { nameCode: true } },
            state: { select: { nameCode: true } },
            responseType: { select: { codeValue: true } },
            service: { select: { nameCode: true } },
            subService: { select: { name: true } },
            overallGroupingValue: { select: { codeValue: true } },
            specialCommodityValue: { select: { codeValue: true } },
            productCategory: { select: { codeValue: true } }
          }
        }
      }
    };

    this.operationService
      .getAssesmentRequestDetail(this.assessment.id, detailPayload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.isLoading = false;
          const assessmentData = res?.data?.data;
          if (assessmentData) {
            this.assessment = { ...this.assessment, ...assessmentData };
          }
          this.parameters = this.mapRawParameters(assessmentData?.parameters || []);
          if (this.parameters.length > 0) {
            this.openParamByIndex(0);
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoading = false;
          this.parameters = this.mapRawParameters(this.assessment?.parameters || []);
          if (this.parameters.length > 0) {
            this.openParamByIndex(0);
          }
          this.cdr.markForCheck();
        }
      });
  }

  private mapRawParameters(rawParams: any[]): any[] {
    return rawParams.map((p: any) => {
      const docStr = p.document || '';
      const initialFiles: UploadedFile[] = [];

      if (docStr) {
        const fileName = docStr.split('/').pop() || 'Document';
        initialFiles.push({
          id: `doc-${p.id}`,
          name: fileName,
          size: 1024,
          type: fileName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
          lastModified: Date.now(),
          objectURL: docStr,
          attachmentUrl: docStr,
          signedUrl: docStr,
          originalFile: null
        });
      }

      const q = p.questions || p.question || '';
      return {
        ...p,
        question: q,
        questions: q,
        answer: p.answer || '',
        rating: p.rating != null ? Math.round(Number(p.rating)) : null,
        ratingRemarks: p.ratingRemarks || p.remarks || '',
        ratingError: false,
        document: docStr || null,
        uploadedFiles: initialFiles
      };
    });
  }

  getRelationName(val: any, field = 'codeValue'): string {
    if (!val) return '';
    if (typeof val === 'string') return val;
    return val[field] || val.nameCode || val.name || val.code || val.codeValue || '';
  }

  toggleParamDetails(): void {
    this.isParamDetailsExpanded = !this.isParamDetailsExpanded;
  }

  isMandatory(param: any): boolean {
    return Boolean(param?.mandatory);
  }

  getResponseType(param: any): string {
    return param?.responseType?.codeValue || '';
  }

  isSingleChoice(param: any): boolean {
    const rt = this.getResponseType(param).toLowerCase();
    return rt === 'multiple choice single response' || (rt.includes('single') && rt.includes('choice'));
  }

  isMultipleChoice(param: any): boolean {
    const rt = this.getResponseType(param).toLowerCase();
    return rt.includes('multiple') && rt.includes('choice') && !this.isSingleChoice(param);
  }

  isDescriptive(param: any): boolean {
    return !this.isSingleChoice(param) && !this.isMultipleChoice(param);
  }

  private parseStringList(val: any): string[] {
    if (!val) return [];
    if (Array.isArray(val)) {
      return val.map(x => String(x).trim()).filter(Boolean);
    }
    if (typeof val === 'string' && val.trim()) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) {
          return parsed.map(x => String(x).trim()).filter(Boolean);
        }
      } catch {
        // Fallback to comma-separated parsing
      }
      return val.includes(',')
        ? val.split(',').map(s => s.trim()).filter(Boolean)
        : [val.trim()];
    }
    return [];
  }

  getResponseOptions(param: any): string[] {
    return this.parseStringList(param?.responseOptions ?? param?.mainParameter?.responseOptions);
  }

  parseMultipleAnswer(answer: any): string[] {
    return this.parseStringList(answer);
  }

  hasAnswerSection(param: any): boolean {
    if (!param) return false;
    return Boolean(param.questions || this.getResponseType(param) || this.getResponseOptions(param).length > 0);
  }

  get paramDialogHeader(): string {
    const title = this.t('dialogs.parameterAudit', 'Parameter Assessment');
    if (!this.activeParam) return title;
    const code = this.activeParam.parameterCode ? ` - ${this.activeParam.parameterCode}` : '';
    const counter = this.activeParamIndex >= 0 && this.parameters.length > 0
      ? ` (${this.activeParamIndex + 1} / ${this.parameters.length})`
      : '';
    return `${title}${code}${counter}`;
  }

  get hasPreviousParam(): boolean {
    return this.activeParamIndex > 0;
  }

  get hasNextParam(): boolean {
    return this.activeParamIndex >= 0 && this.activeParamIndex < this.parameters.length - 1;
  }

  setViewMode(mode: 'list' | 'tab'): void {
    if (this.auditViewMode === 'tab') {
      this.saveActiveParamValues();
    }
    this.auditViewMode = mode;
    if (mode === 'tab') {
      const idx = this.activeParamIndex >= 0 && this.activeParamIndex < this.parameters.length
        ? this.activeParamIndex
        : 0;
      if (this.parameters.length > 0) {
        this.openParamByIndex(idx);
      }
    }
    this.cdr.markForCheck();
  }

  openAuditParamDialog(param: any): void {
    const idx = this.parameters.findIndex(p => p === param || (p.id && p.id === param?.id));
    this.openParamByIndex(idx !== -1 ? idx : 0);
    this.setViewMode('tab');
  }

  openParamByIndex(index: number): void {
    if (index < 0 || index >= this.parameters.length) return;
    this.activeParamIndex = index;
    const param = this.parameters[index];
    this.activeParam = param;
    this.popupRating = param.rating != null ? Number(param.rating) : null;
    this.popupAnswer = param.answer || '';
    this.popupRatingRemarks = param.ratingRemarks || '';
    this.activeParamOptions = this.getResponseOptions(param);
    this.popupSingleAnswer = '';
    this.popupMultipleAnswers = [];

    if (this.isSingleChoice(param)) {
      this.popupSingleAnswer = typeof param.answer === 'string' ? param.answer : '';
    } else if (this.isMultipleChoice(param)) {
      this.popupMultipleAnswers = this.parseMultipleAnswer(param.answer);
    }

    this.activeParamFiles = param.uploadedFiles ? [...param.uploadedFiles] : [];
    this.popupRatingError = false;
    this.auditParamDialogVisible = true;
    this.cdr.markForCheck();
  }

  prevParam(): void {
    if (!this.hasPreviousParam) return;
    this.saveActiveParamValues();
    this.openParamByIndex(this.activeParamIndex - 1);
  }

  nextParam(): void {
    if (!this.hasNextParam) return;
    this.saveActiveParamValues();
    this.openParamByIndex(this.activeParamIndex + 1);
  }

  switchParamTab(index: number): void {
    if (index === this.activeParamIndex) return;
    this.saveActiveParamValues();
    this.openParamByIndex(index);
  }

  private saveActiveParamValues(): void {
    if (!this.activeParam) return;

    if (this.isSingleChoice(this.activeParam) && this.activeParamOptions.length > 0) {
      this.activeParam.answer = this.popupSingleAnswer;
    } else if (this.isMultipleChoice(this.activeParam) && this.activeParamOptions.length > 0) {
      this.activeParam.answer = this.popupMultipleAnswers.join(', ');
    } else {
      this.activeParam.answer = this.popupAnswer;
    }

    this.activeParam.rating = this.popupRating != null ? Math.round(this.popupRating) : null;
    this.activeParam.ratingRemarks = this.popupRatingRemarks;
    this.activeParam.uploadedFiles = [...this.activeParamFiles];
    const attached = this.activeParamFiles.find(f => f.attachmentUrl || f.signedUrl || f.originalFile);
    this.activeParam.document = attached ? (attached.attachmentUrl || attached.signedUrl || attached.name) : null;
    this.activeParam.ratingError = false;
  }

  closeAuditParamDialog(): void {
    this.auditParamDialogVisible = false;
    this.activeParam = null;
    this.activeParamIndex = -1;
    this.popupRating = null;
    this.popupAnswer = '';
    this.popupRatingRemarks = '';
    this.popupSingleAnswer = '';
    this.popupMultipleAnswers = [];
    this.activeParamOptions = [];
    this.cdr.markForCheck();
  }

  onPopupFilesChange(files: UploadedFile[]): void {
    this.activeParamFiles = files;
  }

  private isRatingInvalid(rating: number | null | undefined, mandatory: boolean): boolean {
    if (!mandatory) return false;
    const num = Number(rating);
    return rating == null || isNaN(num) || num < 1 || num > 10;
  }

  applyParamAudit(): void {
    if (!this.activeParam) return;

    if (this.isRatingInvalid(this.popupRating, this.isMandatory(this.activeParam))) {
      this.popupRatingError = true;
      this.utilityService.showWarn(
        this.t('errorMessages.ratingRequiredForMandatory', 'Rating is mandatory for this parameter.')
      );
      return;
    }

    this.saveActiveParamValues();
    this.closeAuditParamDialog();
  }

  getStarIcon(rating: number | null | undefined, starIndex: number): string {
    const val = Number(rating) || 0;
    if (val >= starIndex * 2) {
      return 'pi pi-star-fill text-amber-500';
    }
    if (val >= starIndex * 2 - 1) {
      return 'pi pi-star-half-fill text-amber-500';
    }
    return 'pi pi-star text-surface-300 dark:text-surface-600';
  }

  setPopupRating(value: number): void {
    const intVal = Math.round(Math.min(10, Math.max(1, value)));
    this.popupRating = this.popupRating === intVal && !this.isMandatory(this.activeParam) ? null : intVal;
    if (this.popupRating != null) {
      this.popupRatingError = false;
    }
  }

  saveAudit(): void {
    if (!this.assessment?.id) return;

    if (this.auditViewMode === 'tab') {
      this.saveActiveParamValues();
    }

    let hasMandatoryError = false;
    let firstErrorIndex = -1;
    for (let i = 0; i < this.parameters.length; i++) {
      const p = this.parameters[i];
      p.ratingError = this.isRatingInvalid(p.rating, this.isMandatory(p));
      if (p.ratingError && !hasMandatoryError) {
        hasMandatoryError = true;
        firstErrorIndex = i;
      }
    }

    if (hasMandatoryError) {
      if (this.auditViewMode === 'tab' && firstErrorIndex >= 0) {
        this.openParamByIndex(firstErrorIndex);
      }
      this.utilityService.showWarn(
        this.t('errorMessages.ratingRequiredForMandatory', 'Rating is mandatory for all parameters marked as mandatory.')
      );
      this.cdr.markForCheck();
      return;
    }

    this.isSaving = true;

    // Parameters payload array arranged with question, answer, rating, ratingRemarks, and document
    const parametersPayload = this.parameters.map((p: any) => ({
      id: p.id,
      question: p.question,
      answer: p.answer || null,
      rating: p.rating,
      ratingRemarks: p.ratingRemarks || null,
      document: p.document
    }));

    // Collect all new files across parameters for standard FormData submission
    const newFiles: Array<{ file: File; meta: any }> = [];
    this.parameters.forEach((param: any) => {
      (param.uploadedFiles || []).forEach((f: UploadedFile) => {
        const originalFile = f.originalFile instanceof File ? f.originalFile : null;
        if (originalFile) {
          const uniqueId = f.id || `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
          const fileName = `${uniqueId}_${originalFile.name}`;
          newFiles.push({
            file: originalFile,
            meta: {
              ...f,
              uniqueId,
              parameterId: param.id,
              name: fileName,
              size: originalFile.size,
              type: originalFile.type,
              documentType: 'AuditDocument'
            }
          });
        }
      });
    });

    let payload: any;
    if (newFiles.length > 0) {
      const formData = new FormData();
      formData.append('data', JSON.stringify({ parameters: parametersPayload }));
      formData.append('parameters', JSON.stringify(parametersPayload));
      newFiles.forEach(({ file, meta }) => {
        formData.append('files', file, meta.name);
        formData.append('filesMeta', JSON.stringify(meta));
      });
      payload = formData;
    } else {
      payload = { parameters: parametersPayload };
    }

    this.operationService
      .auditAssessmentParameters(this.assessment.id, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.isSaving = false;
          this.utilityService.showSuccess(
            res?.message || this.t('info.auditSavedSuccess', 'Audit details saved successfully.')
          );
          this.saved.emit(res);
          this.closeDialog();
        },
        error: (err: any) => {
          this.isSaving = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.failedToSaveAudit', 'Failed to save audit details.')
          );
          this.cdr.markForCheck();
        }
      });
  }

  closeDialog(): void {
    if (this.auditViewMode === 'tab') {
      this.saveActiveParamValues();
    }
    this.visible = false;
    this.visibleChange.emit(false);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
