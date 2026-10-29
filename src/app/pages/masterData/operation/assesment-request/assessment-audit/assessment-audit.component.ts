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
  popupRating: number | null = null;
  popupAnswer = '';
  popupSingleAnswer = '';
  popupMultipleAnswers: string[] = [];
  activeParamOptions: string[] = [];
  popupRatingError = false;
  activeParamFiles: UploadedFile[] = [];

  docUploadConfig: FileUploadConfig = {
    maxFileSize: 25,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp'],
    multipleFiles: false,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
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
          const assessmentData = res?.data?.data || {};
          if (assessmentData && typeof assessmentData === 'object') {
            this.assessment = { ...this.assessment, ...assessmentData };
          }
          const paramsList = assessmentData?.parameters || [];
          this.parameters = this.mapRawParameters(paramsList);
          this.cdr.markForCheck();
        },
        error: (err: any) => {
          this.isLoading = false;
          const paramsList = this.assessment?.parameters || [];
          this.parameters = this.mapRawParameters(paramsList);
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

      return {
        ...p,
        rating: p.rating != null && p.rating !== '' ? Math.round(Number(p.rating)) : null,
        answer: p.answer || '',
        ratingError: false,
        document: docStr || null,
        uploadedFiles: initialFiles
      };
    });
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
    return (
      (rt === 'multiple choice multiple response' || (rt.includes('multiple') && rt.includes('choice'))) &&
      !this.isSingleChoice(param)
    );
  }

  isDescriptive(param: any): boolean {
    const rt = this.getResponseType(param).toLowerCase();
    return rt === 'descriptive' || (!this.isSingleChoice(param) && !this.isMultipleChoice(param));
  }

  getResponseOptions(param: any): string[] {
    if (!param) return [];
    const opts = param.responseOptions ?? param.mainParameter?.responseOptions;
    if (Array.isArray(opts)) {
      return opts.map(o => (typeof o === 'string' ? o.trim() : String(o).trim())).filter(Boolean);
    }
    if (typeof opts === 'string' && opts.trim()) {
      try {
        const parsed = JSON.parse(opts);
        if (Array.isArray(parsed)) {
          return parsed.map(o => String(o).trim()).filter(Boolean);
        }
      } catch {
        // Not JSON string
      }
      return opts.includes(',')
        ? opts.split(',').map(s => s.trim()).filter(Boolean)
        : [opts.trim()];
    }
    return [];
  }

  parseMultipleAnswer(answer: any): string[] {
    if (!answer) return [];
    if (Array.isArray(answer)) {
      return answer.map(x => (typeof x === 'string' ? x.trim() : String(x).trim())).filter(Boolean);
    }
    if (typeof answer === 'string' && answer.trim()) {
      try {
        const parsed = JSON.parse(answer);
        if (Array.isArray(parsed)) {
          return parsed.map(x => String(x).trim()).filter(Boolean);
        }
      } catch {
        // Not JSON
      }
      return answer.includes(',')
        ? answer.split(',').map(s => s.trim()).filter(Boolean)
        : [answer.trim()];
    }
    return [];
  }

  hasAnswerSection(param: any): boolean {
    if (!param) return false;
    return Boolean(param.questions || this.getResponseType(param) || this.getResponseOptions(param).length > 0);
  }

  openAuditParamDialog(param: any): void {
    this.activeParam = param;
    this.popupRating = param.rating != null ? Number(param.rating) : null;
    this.popupAnswer = param.answer || '';
    this.activeParamOptions = this.getResponseOptions(param);

    if (this.isSingleChoice(param)) {
      this.popupSingleAnswer = typeof param.answer === 'string' ? param.answer : '';
      this.popupMultipleAnswers = [];
    } else if (this.isMultipleChoice(param)) {
      this.popupMultipleAnswers = this.parseMultipleAnswer(param.answer);
      this.popupSingleAnswer = '';
    } else {
      this.popupSingleAnswer = '';
      this.popupMultipleAnswers = [];
    }

    this.activeParamFiles = param.uploadedFiles ? [...param.uploadedFiles] : [];
    this.popupRatingError = false;
    this.auditParamDialogVisible = true;
    this.cdr.markForCheck();
  }

  closeAuditParamDialog(): void {
    this.auditParamDialogVisible = false;
    this.activeParam = null;
    this.popupSingleAnswer = '';
    this.popupMultipleAnswers = [];
    this.activeParamOptions = [];
    this.cdr.markForCheck();
  }

  onPopupFilesChange(files: UploadedFile[]): void {
    this.activeParamFiles = files;
  }

  applyParamAudit(): void {
    if (!this.activeParam) return;

    if (this.isMandatory(this.activeParam)) {
      const num = Number(this.popupRating);
      if (this.popupRating == null || isNaN(num) || num < 1 || num > 10) {
        this.popupRatingError = true;
        this.utilityService.showWarn(
          this.t('errorMessages.ratingRequiredForMandatory', 'Rating is mandatory for this parameter.')
        );
        return;
      }
    }

    // Resolve answer based on responseType
    if (this.isSingleChoice(this.activeParam) && this.activeParamOptions.length > 0) {
      this.activeParam.answer = this.popupSingleAnswer || '';
    } else if (this.isMultipleChoice(this.activeParam) && this.activeParamOptions.length > 0) {
      this.activeParam.answer = this.popupMultipleAnswers.length > 0
        ? this.popupMultipleAnswers.join(', ')
        : '';
    } else {
      this.activeParam.answer = this.popupAnswer || '';
    }

    this.activeParam.rating = this.popupRating != null && (this.popupRating as any) !== ''
      ? Math.round(Number(this.popupRating))
      : null;
    this.activeParam.uploadedFiles = [...this.activeParamFiles];
    const attached = this.activeParamFiles.find(f => f.attachmentUrl || f.signedUrl || f.originalFile);
    this.activeParam.document = attached ? (attached.attachmentUrl || attached.signedUrl || attached.name) : null;
    this.activeParam.ratingError = false;

    this.auditParamDialogVisible = false;
    this.activeParam = null;
    this.cdr.markForCheck();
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
    if (this.popupRating != null && !isNaN(this.popupRating)) {
      this.popupRatingError = false;
    }
  }

  saveAudit(): void {
    if (!this.assessment?.id) return;

    let hasMandatoryError = false;
    for (const p of this.parameters) {
      const num = Number(p.rating);
      if (this.isMandatory(p) && (p.rating == null || p.rating === '' || isNaN(num) || num < 1 || num > 10)) {
        p.ratingError = true;
        hasMandatoryError = true;
      } else {
        p.ratingError = false;
      }
    }

    if (hasMandatoryError) {
      this.utilityService.showWarn(
        this.t('errorMessages.ratingRequiredForMandatory', 'Rating is mandatory for all parameters marked as mandatory.')
      );
      this.cdr.markForCheck();
      return;
    }

    this.isSaving = true;

    // Parameters payload array with integer ratings (1 to 10), answer, and document
    const parametersPayload = this.parameters.map((p: any) => ({
      id: p.id,
      rating: p.rating != null && p.rating !== '' ? Math.round(Number(p.rating)) : null,
      answer: p.answer || null,
      document: p.document || null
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
    this.visible = false;
    this.visibleChange.emit(false);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
