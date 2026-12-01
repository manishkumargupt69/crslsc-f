import {
  Component, Input, Output, EventEmitter, OnChanges, AfterViewInit, SimpleChanges, ViewChild, TemplateRef, inject,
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
import { SortableFilterTableComponent } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { SimpleDocumentUploadComponent, FileUploadConfig, UploadedFile } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { OperationService } from '../../operation.service';
import { environment } from 'src/environment/environment';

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
export class AssessmentAuditComponent implements OnChanges, AfterViewInit, OnDestroy {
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
  filteredParameters: any[] = [];
  statusFilter = 'ALL';
  statusFilterButtons: Array<{ key: string; label: string }> = [];
  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  // 5 Stars representing 1 to 10 scale (each star has 2 halves)
  readonly stars = [1, 2, 3, 4, 5];

  // Parameter Audit Modal State (takes Rating, Answer, and Document)
  activeParam: any = null;
  activeParamIndex = -1;
  popupRating: number | null = null;
  popupAnswer = '';
  popupRatingRemarks = '';
  popupSelfRating: number | null = null;
  popupSelfRemarks = '';
  popupSingleAnswer = '';
  popupMultipleAnswers: string[] = [];
  activeParamOptions: string[] = [];
  popupRatingError = false;
  activeParamFiles: UploadedFile[] = [];
  auditViewMode: 'list' | 'tab' = 'tab';

  docUploadConfig: FileUploadConfig = {
    maxFileSize: 25,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp'],
    multipleFiles: false,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'grid',
    groupByDocumentType: false,
    crossOrigin: 'anonymous'
  };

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
      this.statusFilter = 'ALL';
      this.loadParameters();
    }
  }

  get dialogTitle(): string {
    const no = this.assessment?.assessmentNo || '';
    const baseTitle = this.t('dialogs.auditAssessment', 'Audit Assessment');
    return no ? `${baseTitle} - ${no}` : baseTitle;
  }

  get isSelfAssessment(): boolean {
    const selectedRole = this.getLocalStorageSelectedRole();
    if (selectedRole?.trim().toLowerCase() === 'lsp assessor') {
      return false;
    }
    const currentUserId = this.getLocalStorageUserId();
    const createdById = this.assessment?.createdById;
    return Boolean(currentUserId && createdById && String(currentUserId) === String(createdById));
  }

  private getLocalStorageSelectedRole(): string | null {
    try {
      const raw = localStorage.getItem('selectedRole');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const role = typeof parsed === 'string' ? parsed : parsed?.role;
      return role ? String(role) : null;
    } catch {
      return localStorage.getItem('selectedRole');
    }
  }

  private getLocalStorageUserId(): string | null {
    try {
      const raw = localStorage.getItem('loginInfo');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.userData?.id ? String(parsed.userData.id) : null;
    } catch {
      return null;
    }
  }

  get parameterInfoFields(): Array<{ label: string; value: string }> {
    const param = this.activeParam;
    if (!param) return [];

    const fields: Array<{ label: string; value: unknown }> = [
      { label: this.t('label.parameterCode', 'Parameter Code'), value: param.parameterCode },
      { label: this.t('label.mainParameter', 'Main Parameter'), value: this.getRelationName(param.mainParameter) },
      { label: this.t('label.subParameter', 'Sub Parameter'), value: param.subParameter },
      { label: this.t('label.weightageLabel', 'Weightage'), value: param.weightage == null ? null : `${param.weightage}%` },
      { label: this.t('label.parameterType', 'Parameter Type'), value: this.getRelationName(param.parameterType) },
      { label: this.t('label.parameterAssessment', 'Parameter Assessment'), value: param.parameterAssessment },
      { label: this.t('label.lastDateAmendment', 'Last Date Amendment'), value: param.lastDateAmendment },
      { label: this.t('label.hint', 'Hint'), value: param.hintForParameter },
      { label: this.t('label.domains', 'Domain'), value: this.getRelationName(param.domain) },
      { label: this.t('label.country', 'Country'), value: this.getRelationName(param.country, 'nameCode') },
      { label: this.t('label.state', 'State'), value: this.getRelationName(param.state, 'nameCode') },
      { label: this.t('label.mandatory', 'Mandatory'), value: param.mandatory },
      { label: this.t('label.apiSource', 'API Source'), value: this.getRelationName(param.apiSource) },
      { label: this.t('label.apiUrl', 'API URL'), value: param.apiUrl },
      { label: this.t('label.service', 'Service'), value: this.getRelationName(param.service, 'nameCode') },
      { label: this.t('label.subService', 'Sub Service'), value: this.getRelationName(param.subService, 'name') },
      { label: this.t('label.auditTaskApplicable', 'Audit Task Applicable'), value: param.auditTaskApplicable },
      { label: this.t('label.dataAnalysisApplicable', 'Data Analysis Applicable'), value: param.dataAnalysisApplicable },
      { label: this.t('label.complianceAmendments', 'Compliance Amendments'), value: param.complianceAmendments },
      { label: this.t('label.source', 'Source'), value: this.getRelationName(param.source) },
      { label: this.t('label.overallGroupingValue', 'Overall Grouping Value'), value: this.getRelationName(param.overallGroupingValue) },
      { label: this.t('label.transport', 'Transport'), value: param.transport },
      { label: this.t('label.warehouse', 'Warehouse'), value: param.warehouse },
      { label: this.t('label.accessDataFromApi', 'Access Data From API'), value: param.accessDataFromApi },
      { label: this.t('label.standardMandatory', 'Standard Mandatory'), value: param.standardMandatory },
      { label: this.t('label.specialCommodityValue', 'Special Commodity Value'), value: this.getRelationName(param.specialCommodityValue) },
      { label: this.t('label.productCategory', 'Product Category'), value: this.getRelationName(param.productCategory) }
    ];

    return fields.flatMap(({ label, value }) => {
      if (value == null) return [];

      const displayValue = typeof value === 'boolean'
        ? this.t(value ? 'buttons.yes' : 'buttons.no', value ? 'Yes' : 'No')
        : String(value).trim();

      return displayValue ? [{ label, value: displayValue }] : [];
    });
  }

  trackParameterInfoField(index: number): number {
    return index;
  }

  loadParameters(): void {
    if (!this.assessment?.id) return;

    this.isLoading = true;
    this.parameters = [];
    this.filteredParameters = [];
    this.statusFilterButtons = [];
    this.activeParam = null;
    this.activeParamIndex = -1;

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
            productCategory: { select: { codeValue: true } },
            source: { select: { codeValue: true } }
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
          this.updateStatusFilterState();
          if (this.filteredParameters.length > 0) {
            this.openParamByIndex(0);
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoading = false;
          this.parameters = this.mapRawParameters(this.assessment?.parameters || []);
          this.updateStatusFilterState();
          if (this.filteredParameters.length > 0) {
            this.openParamByIndex(0);
          }
          this.cdr.markForCheck();
        }
      });
  }

  private mapRawParameters(rawParams: any[]): any[] {
    return rawParams.map((p: any) => {
      const documentPaths: string[] = Array.isArray(p.documents) && p.documents.length > 0
        ? p.documents
        : p.document
          ? [p.document]
          : [];
      const initialFiles: UploadedFile[] = documentPaths
        .filter((path: unknown): path is string => typeof path === 'string' && path.trim().length > 0)
        .map((path: string, index: number) => {
          const fileUrl = this.resolveDocumentUrl(path);
          const fileName = fileUrl.split('/').pop() || 'Document';
          const extension = fileName.split('.').pop()?.toLowerCase();
          const imageTypes: Record<string, string> = {
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            png: 'image/png',
            webp: 'image/webp',
            gif: 'image/gif'
          };

          return {
            id: `doc-${p.id}-${index}`,
            name: fileName,
            size: 0,
            type: extension === 'pdf' ? 'application/pdf' : imageTypes[extension || ''] || '',
            lastModified: 0,
            objectURL: fileUrl,
            attachmentUrl: fileUrl,
            signedUrl: fileUrl,
            originalFile: null
          };
        });

      const q = p.questions || p.question || '';
      return {
        ...p,
        question: q,
        questions: q,
        answer: p.answer || '',
        rating: p.rating != null ? Math.round(Number(p.rating)) : null,
        ratingRemarks: p.ratingRemarks || p.remarks || '',
        selfRating: p.selfRating != null ? Math.round(Number(p.selfRating)) : null,
        selfRemarks: p.selfRemarks || '',
        ratingError: false,
        document: p.document || documentPaths[0] || null,
        uploadedFiles: initialFiles
      };
    });
  }

  private resolveDocumentUrl(path: string): string {
    const cleanPath = path.trim().replace(/\\/g, '/');
    if (/^https?:\/\//i.test(cleanPath)) {
      return cleanPath;
    }

    const apiBase = new URL(environment.baseUrls.api, window.location.origin);
    if (!apiBase.pathname.endsWith('/')) {
      apiBase.pathname += '/';
    }
    return new URL(cleanPath.replace(/^\/+/, ''), apiBase).toString();
  }

  getRelationName(val: any, field = 'codeValue'): string {
    if (!val) return '';
    if (typeof val === 'string') return val;
    return val[field] || val.nameCode || val.name || val.code || val.codeValue || '';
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

  setStatusFilter(filter: string): void {
    if (this.statusFilter === filter) return;
    if (this.auditViewMode === 'tab') {
      this.saveActiveParamValues();
    }
    this.statusFilter = filter;
    this.updateStatusFilterState();

    if (this.filteredParameters.length > 0) {
      const existingIdx = this.activeParam
        ? this.filteredParameters.findIndex(p => p === this.activeParam || (p.id && p.id === this.activeParam?.id))
        : -1;
      this.openParamByIndex(existingIdx !== -1 ? existingIdx : 0);
    } else {
      this.activeParam = null;
      this.activeParamIndex = -1;
    }
    this.cdr.markForCheck();
  }

  private updateStatusFilterState(): void {
    const counts = new Map<string, number>();
    for (const p of this.parameters) {
      const status = String(p.status || 'Pending').trim();
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
    if (this.statusFilter !== 'ALL' && !counts.has(this.statusFilter)) {
      this.statusFilter = 'ALL';
    }
    this.statusFilterButtons = [
      {
        key: 'ALL',
        label: `${this.t('label.all', 'All')} (${this.parameters.length})`
      },
      ...Array.from(counts.entries()).map(([status, count]) => ({
        key: status,
        label: `${status} (${count})`
      }))
    ];

    this.filteredParameters = this.statusFilter === 'ALL'
      ? [...this.parameters]
      : this.parameters.filter(p => String(p.status || 'Pending').trim() === this.statusFilter);
  }

  get hasPreviousParam(): boolean {
    return this.activeParamIndex > 0;
  }

  get hasNextParam(): boolean {
    return this.activeParamIndex >= 0 && this.activeParamIndex < this.filteredParameters.length - 1;
  }

  setViewMode(mode: 'list' | 'tab'): void {
    if (this.auditViewMode === 'tab') {
      this.saveActiveParamValues();
    }
    this.auditViewMode = mode;
    if (mode === 'tab') {
      const idx = this.activeParamIndex >= 0 && this.activeParamIndex < this.filteredParameters.length
        ? this.activeParamIndex
        : 0;
      if (this.filteredParameters.length > 0) {
        this.openParamByIndex(idx);
      }
    }
    this.cdr.markForCheck();
  }

  openAuditParamDialog(param: any): void {
    const idx = this.filteredParameters.findIndex(p => p === param || (p.id && p.id === param?.id));
    this.openParamByIndex(idx !== -1 ? idx : 0);
    this.setViewMode('tab');
  }

  openParamByIndex(index: number): void {
    if (index < 0 || index >= this.filteredParameters.length) return;
    this.activeParamIndex = index;
    const param = this.filteredParameters[index];
    this.activeParam = param;
    this.popupRating = param.rating != null ? Number(param.rating) : null;
    this.popupAnswer = param.answer || '';
    this.popupRatingRemarks = param.ratingRemarks || '';
    this.popupSelfRating = param.selfRating != null ? Number(param.selfRating) : null;
    this.popupSelfRemarks = param.selfRemarks || '';
    this.activeParamOptions = this.getResponseOptions(param);
    this.popupSingleAnswer = '';
    this.popupMultipleAnswers = [];

    if (this.isSingleChoice(param)) {
      this.popupSingleAnswer = typeof param.answer === 'string' ? param.answer : '';
    } else if (this.isMultipleChoice(param)) {
      this.popupMultipleAnswers = this.parseStringList(param.answer);
    }

    this.activeParamFiles = param.uploadedFiles ? [...param.uploadedFiles] : [];
    this.popupRatingError = false;
    this.cdr.markForCheck();
  }

  prevParam(): void {
    if (!this.hasPreviousParam || this.isSaving) return;
    if (this.auditViewMode === 'tab') {
      this.saveActiveParamValues();
    }
    this.openParamByIndex(this.activeParamIndex - 1);
  }

  nextParam(): void {
    if (!this.hasNextParam || !this.activeParam) return;
    this.saveParameters([this.activeParam], () => {
      this.openParamByIndex(this.activeParamIndex + 1);
    });
  }

  private saveActiveParamValues(): void {
    if (!this.activeParam) return;

    if (this.isSelfAssessment) {
      this.activeParam.selfRating = this.popupSelfRating != null ? Math.round(this.popupSelfRating) : null;
      this.activeParam.selfRemarks = this.popupSelfRemarks;
      return;
    }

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

  onPopupFilesChange(files: UploadedFile[]): void {
    this.activeParamFiles = files;
  }

  private isRatingInvalid(rating: number | null | undefined, mandatory: boolean): boolean {
    if (!mandatory) return false;
    const num = Number(rating);
    return rating == null || isNaN(num) || num < 1 || num > 10;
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

  onPopupRatingChange(value: number | null): void {
    this.popupRating = value == null
      ? null
      : Math.round(Math.min(10, Math.max(1, value)));
    this.popupRatingError = false;
  }

  setPopupSelfRating(value: number): void {
    const intVal = Math.round(Math.min(10, Math.max(1, value)));
    this.popupSelfRating = this.popupSelfRating === intVal ? null : intVal;
  }

  onPopupSelfRatingChange(value: number | null): void {
    this.popupSelfRating = value == null
      ? null
      : Math.round(Math.min(10, Math.max(1, value)));
  }

  saveAudit(): void {
    const paramsToSave = this.auditViewMode === 'tab' && this.activeParam
      ? [this.activeParam]
      : this.filteredParameters;
    this.saveParameters(paramsToSave);
  }

  private saveParameters(paramsToSave: any[], onSuccess?: () => void): void {
    if (!this.assessment?.id || paramsToSave.length === 0 || this.isSaving) return;

    if (this.auditViewMode === 'tab') {
      this.saveActiveParamValues();
    }

    let hasMandatoryError = false;
    if (!this.isSelfAssessment) {
      for (const p of paramsToSave) {
        p.ratingError = this.isRatingInvalid(p.rating, this.isMandatory(p));
        if (p.ratingError) {
          hasMandatoryError = true;
        }
      }
    }

    if (hasMandatoryError) {
      this.popupRatingError = Boolean(this.activeParam?.ratingError);
      const message = paramsToSave.length === 1
        ? this.t('errorMessages.ratingRequired', 'Rating is required')
        : this.t('errorMessages.ratingRequiredForMandatory', 'Rating is mandatory for all parameters marked as mandatory.');
      this.utilityService.showWarn(message);
      this.cdr.markForCheck();
      return;
    }

    this.isSaving = true;
    this.cdr.markForCheck();

    const payload = this.buildAuditPayload(paramsToSave);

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
          onSuccess?.();
          this.cdr.markForCheck();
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

  private buildAuditPayload(paramsToSave: any[]): any {
    if (this.isSelfAssessment) {
      return {
        parameters: paramsToSave.map((p: any) => ({
          id: p.id,
          question: p.question,
          selfRating: p.selfRating ?? null,
          selfRemarks: p.selfRemarks || null
        }))
      };
    }

    const parametersPayload = paramsToSave.map((p: any) => ({
      id: p.id,
      question: p.question,
      answer: p.answer || null,
      rating: p.rating,
      ratingRemarks: p.ratingRemarks || null,
      document: p.document
    }));

    const newFiles: Array<{ file: File; meta: any }> = [];
    paramsToSave.forEach((param: any) => {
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

    if (newFiles.length > 0) {
      const formData = new FormData();
      formData.append('data', JSON.stringify({ parameters: parametersPayload }));
      formData.append('parameters', JSON.stringify(parametersPayload));
      newFiles.forEach(({ file, meta }) => {
        formData.append('files', file, meta.name);
        formData.append('filesMeta', JSON.stringify(meta));
      });
      return formData;
    }

    return { parameters: parametersPayload };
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
