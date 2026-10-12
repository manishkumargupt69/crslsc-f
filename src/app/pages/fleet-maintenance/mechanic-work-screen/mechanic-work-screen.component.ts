import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule, FormArray } from '@angular/forms';
import { MasterListComponent } from '@/shared/master-list.component';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { FleetMaintenanceService } from '../fleet-maintenance.service';
import { SimpleDocumentUploadComponent, UploadedFile, FileUploadConfig } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { environment } from 'src/environment/environment';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { CalendarModule } from 'primeng/calendar';
import { TableModule } from 'primeng/table';
import type { ColDef } from 'ag-grid-community';

@Component({
  selector: 'app-mechanic-work-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MasterListComponent,
    DialogModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    DatePickerModule,
    CalendarModule,
    TableModule,
    SimpleDocumentUploadComponent
  ],
  templateUrl: './mechanic-work-screen.component.html',
  styleUrl: './mechanic-work-screen.component.scss'
})
export class MechanicWorkScreenComponent implements OnInit {
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);
  private fleetMaintenanceService = inject(FleetMaintenanceService);
  private sanitizer = inject(DomSanitizer);

  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  readonly tableKey = 'MECHANIC-WORK';
  readonly window = window;

  rowData: any[] = [];
  columnDefs: ColDef[] = [];
  selectedRow: any = null;
  selectedRows: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 10, search: '', sortBy: '', sortOrder: '' };

  showStartDialog = false;
  showHoldDialog = false;
  showResumeDialog = false;
  showEndDialog = false;
  showDetailDialog = false;

  detailData: any = null;
  isLoadingDetail = false;
  instructionAudioFiles: any[] = [];

  startForm: FormGroup;
  holdForm: FormGroup;
  resumeForm: FormGroup;
  endForm: FormGroup;
  maxDate = new Date();

  materialsList: any[] = [];
  isLoadingMaterials = false;

  // ─── Per-dialog file buckets ──────────────────────────────────────────────
  startFiles: UploadedFile[] = [];
  holdFiles: UploadedFile[] = [];
  resumeFiles: UploadedFile[] = [];
  endFiles: UploadedFile[] = [];

  // ─── Shared file upload config ───────────────────────────────────────────
  readonly fileUploadConfig: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: false,
  };

  constructor() {
    this.startForm = this.fb.group({
      startDate: ['', Validators.required],
      remarks: ['']
    });

    this.holdForm = this.fb.group({
      remarks: ['', Validators.required]
    });

    this.resumeForm = this.fb.group({
      remarks: ['']
    });

    this.endForm = this.fb.group({
      endDate: [new Date(), Validators.required],
      remarks: [''],
      materials: this.fb.array([])
    });
  }

  get materialsFormArray(): FormArray {
    return this.endForm.get('materials') as FormArray;
  }

  ngOnInit(): void {
    this.initializeColumns();
    this.loadJobSheets();
  }

  private initializeColumns(): void {
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.selectedRow = null;
    this.selectedRows = [];
    this.loadJobSheets();
  }

  loadJobSheets(): void {
    const payload: any = {
      page: this.lastPayload.page || 1,
      limit: this.lastPayload.limit || 10,
      "include": {
        "status": {
          "select": {
            "codeValue": true
          }
        },
        "workSubGroup": {
          "select": {
            "itemWorkSubGroupName": true,
            "itemWorkSubGroup": {
              "select": {
                "id": true,
                "codeValue": true
              }
            }
          }
        },
        "workItem": {
          "select": {
            "id": true,
            "nameCode": true,
            "itemName": true,
            "itemCode": true
          }
        },
        "jobSheet": {
          "select": {
            "id": true,
            "jobSheetNumber": true,
            "vehicleNumber": true,
            "vehicleInDate": true,
            "locationName": true
          }
        },
        "documents": true
      }
    };

    if (this.lastPayload.search) {
      payload.search = this.lastPayload.search;
    }
    if (this.lastPayload.sortBy) {
      payload.sortBy = this.lastPayload.sortBy;
      payload.sortOrder = this.lastPayload.sortOrder || 'asc';
    }
    if (this.lastPayload.filters) {
      payload.filters = this.lastPayload.filters;
    }

    this.fleetMaintenanceService.searchJobSheets(payload).subscribe({
      next: (response) => {
        this.rowData = response?.data?.data || [];
        this.totalItems = response?.data?.totalRecords || response?.data?.total || response?.data?.pagination?.total || response?.totalRecords || 0;
        this.cdr.markForCheck();
      },
      error: () => {
        this.utilityService.showError('Failed to load mechanic work data');
      }
    });
  }

  get button1Enable(): boolean {
    return !!this.selectedRow && !this.selectedRow.endDate && !this.selectedRow.startDate;
  }

  get button5Enable(): boolean {
    return !!this.selectedRow;
  }

  private getNormalizedStatus(status?: string): string {
    return (status || '').toLowerCase().replace(/\s+/g, '');
  }

  get button2Enable(): boolean {
    const status = this.getNormalizedStatus(this.selectedRow?.status?.codeValue);
    return !!this.selectedRow && !this.selectedRow.endDate && !!this.selectedRow.startDate && (status === 'started' || status === 'resumed' || status === 'onhold');
  }

  get button3Enable(): boolean {
    const status = this.getNormalizedStatus(this.selectedRow?.status?.codeValue);
    return !!this.selectedRow && !this.selectedRow.endDate && !!this.selectedRow.startDate && (status === 'started' || status === 'resumed');
  }

  get button4Enable(): boolean {
    const status = this.getNormalizedStatus(this.selectedRow?.status?.codeValue);
    return !!this.selectedRow && !this.selectedRow.endDate && !!this.selectedRow.startDate && status === 'onhold';
  }

  onSelectionChanged(event: any): void {
    if (Array.isArray(event)) {
      this.selectedRows = event;
      this.selectedRow = event.length === 1 ? event[0] : null;
    } else {
      this.selectedRow = event || null;
      this.selectedRows = event ? [event] : [];
    }
    this.cdr.markForCheck();
  }

  // ─── Dialog open actions ─────────────────────────────────────────────────

  onViewAction(): void {
    if (!this.selectedRow) return;

    this.detailData = this.selectedRow;
    this.isLoadingDetail = true;
    this.showDetailDialog = true;
    this.instructionAudioFiles = [];
    this.cdr.markForCheck();

    const jobSheetId = this.selectedRow.jobSheetId || this.selectedRow.jobSheet?.id;
    if (!jobSheetId) {
      this.isLoadingDetail = false;
      this.cdr.markForCheck();
      return;
    }

    const payload = {
      page: 1,
      limit: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      search: '',
      select: {
        preventiveMaintenances: {
          where: {
            workItemId: this.selectedRow.workItem?.id
          },
          select: {
            attachments: {
              select: {
                id: true,
                moduleName: true,
                documentType: true,
                documentNumber: true,
                attachmentUrl: true,
                signedUrl: true
              }
            }
          },
          orderBy: {
            lineNo: 'asc'
          }
        },
        driverComplaints: {
          where: {
            workItemId: this.selectedRow.workItem?.id,
            moveToWorkList: true
          },
          select: {
            attachments: true
          }
        }
      },
      filters: {
        jobSheetNumber: this.selectedRow.jobSheet?.jobSheetNumber
      }
    };

    this.fleetMaintenanceService.getJobSheetDetail(jobSheetId, payload).subscribe({
      next: (res) => {
        const data = res?.data?.data ?? res?.data ?? res;
        const js = Array.isArray(data) ? data[0] : data;
        let audios: any[] = [];
        if (js) {
          const pmDocs = (js.preventiveMaintenances || []).flatMap((pm: any) => pm.attachments || []);
          const dcDocs = (js.driverComplaints || []).flatMap((dc: any) => dc.attachments || []);
          audios = [...pmDocs, ...dcDocs];
        }

        // Map to UploadedFile structure if needed, but simple-document-upload can handle raw objects usually 
        // as long as they have id, attachmentUrl etc.
        this.instructionAudioFiles = audios;
        this.isLoadingDetail = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingDetail = false;
        this.cdr.markForCheck();
      }
    });
  }

  closeDetailDialog(): void {
    this.showDetailDialog = false;
    this.detailData = null;
    this.instructionAudioFiles = [];
    this.cdr.markForCheck();
  }

  onStartAction(): void {
    if (!this.selectedRow) return;

    const now = new Date();
    this.maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    // Use datetime-local string — avoids p-calendar OnPush dialog timing bug
    this.startForm.setValue({ startDate: this.toDatetimeLocal(now), remarks: '' });
    this.startFiles = [];
    this.showStartDialog = true;
    this.cdr.markForCheck();
  }

  onHoldAction(): void {
    const status = this.getNormalizedStatus(this.selectedRow?.status?.codeValue);
    if (!this.selectedRow || (status !== 'started' && status !== 'resumed')) return;

    this.holdForm.setValue({ remarks: '' });
    this.holdFiles = [];
    this.showHoldDialog = true;
    this.cdr.markForCheck();
  }

  onResumeAction(): void {
    const status = this.getNormalizedStatus(this.selectedRow?.status?.codeValue);
    if (!this.selectedRow || status !== 'onhold') return;

    this.resumeForm.setValue({ remarks: '' });
    this.resumeFiles = [];
    this.showResumeDialog = true;
    this.cdr.markForCheck();
  }

  onEndAction(): void {
    if (!this.selectedRow) return;

    const status = this.getNormalizedStatus(this.selectedRow.status?.codeValue);
    if (status !== 'started' && status !== 'resumed' && status !== 'onhold') {
      this.utilityService.showWarn(this.t('errorMessages.mustBeStartedOrOnHoldToEnd', 'Work item must be in Started or On Hold status to end it.'));
      return;
    }

    const now = new Date();
    this.maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    // Fix: use setValue to atomically set both fields
    this.endForm.patchValue({ endDate: new Date(), remarks: '' });
    this.materialsFormArray.clear();
    this.materialsList = [];
    this.endFiles = [];
    this.isLoadingMaterials = true;

    this.showEndDialog = true;
    this.cdr.markForCheck();

    this.fleetMaintenanceService.getWorkItemMaterials(this.selectedRow.id).subscribe({
      next: (response) => {
        this.isLoadingMaterials = false;
        this.materialsList = response?.data?.materials || [];

        if (this.materialsList.length > 0) {
          this.materialsList.forEach((m) => {
            this.materialsFormArray.push(this.fb.group({
              id: [m.id],
              itemName: [m.item?.itemName || ''],
              itemCode: [m.item?.itemCode || ''],
              approvedQty: [m.approvedQty || 0],
              availableQty: [m.availableQty || 0],
              issuedQty: [m.issuedQty || 0],
              consumedQty: [null, [Validators.required, Validators.min(0)]]
            }));
          });
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingMaterials = false;
        this.cdr.markForCheck();
      }
    });
  }

  // ─── Dialog close actions ─────────────────────────────────────────────────

  closeStartDialog(): void {
    this.showStartDialog = false;
    this.startFiles = [];
    this.cdr.markForCheck();
  }

  closeHoldDialog(): void {
    this.showHoldDialog = false;
    this.holdFiles = [];
    this.cdr.markForCheck();
  }

  closeResumeDialog(): void {
    this.showResumeDialog = false;
    this.resumeFiles = [];
    this.cdr.markForCheck();
  }

  closeEndDialog(): void {
    this.showEndDialog = false;
    this.endFiles = [];
    this.cdr.markForCheck();
  }

  // ─── File change handlers (one per dialog) ────────────────────────────────

  onStartFilesChange(files: UploadedFile[]): void {
    this.startFiles = files;
  }

  onHoldFilesChange(files: UploadedFile[]): void {
    this.holdFiles = files;
  }

  onResumeFilesChange(files: UploadedFile[]): void {
    this.resumeFiles = files;
  }

  onEndFilesChange(files: UploadedFile[]): void {
    this.endFiles = files;
  }

  // ─── FormData helper ──────────────────────────────────────────────────────

  /**
   * If there are new local files, wraps the payload in a FormData object
   * matching the project-wide pattern (data / files / filesMeta).
   * Otherwise returns the plain object so a regular JSON PUT is made.
   */
  private buildPayloadOrFormData(data: object, files: UploadedFile[]): FormData | object {
    const newFiles = files.filter(f => f.originalFile instanceof File);
    if (!newFiles.length) return data;

    const fd = new FormData();
    fd.append('data', JSON.stringify(data));
    newFiles.forEach(f => {
      const uniqueId = f.id;
      fd.append('files', f.originalFile as File, `${uniqueId}_${(f.originalFile as File).name}`);
      fd.append('filesMeta', JSON.stringify({ ...f, uniqueId, documentType: 'MechanicAssignment' }));
    });
    return fd;
  }

  // ─── Date formatting ──────────────────────────────────────────────────────

  /** Convert a Date to the value format required by <input type="datetime-local"> */
  private toDatetimeLocal(date: Date): string {
    const d = new Date(date);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /** Max value string for the start-date native input */
  get maxStartDateStr(): string {
    return this.toDatetimeLocal(this.maxDate);
  }

  private formatDateTimeForApi(date: Date): string {
    if (!date) return '';
    const d = new Date(date);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  /** Build a full document URL from the relative attachmentUrl stored in the DB */
  getDocumentUrl(attachmentUrl: string): string {
    if (!attachmentUrl) return '';
    if (/^https?:\/\//i.test(attachmentUrl) || attachmentUrl.startsWith('blob:') || attachmentUrl.startsWith('data:')) return attachmentUrl;
    return `${environment.baseUrls.api}document/view?path=${encodeURIComponent(attachmentUrl)}`;
  }

  getAudioSource(file: any): SafeResourceUrl | string {
    if (!file) return '';
    let rawUrl = '';
    if (typeof file === 'string') {
      rawUrl = this.getDocumentUrl(file);
    } else {
      const url = file.signedUrl || file.attachmentUrl || file.url || file.audioUrl || '';
      rawUrl = this.getDocumentUrl(url);
    }
    if (!rawUrl) return '';
    return this.sanitizer.bypassSecurityTrustResourceUrl(rawUrl);
  }

  getAudioTitle(audio: any, index: number): string {
    if (!audio) return `${this.t('label.instructionAudio', 'Instruction Audio')} #${index + 1}`;
    return audio.documentNumber || audio.fileName || audio.name || `${this.t('label.instructionAudio', 'Instruction Audio')} #${index + 1}`;
  }

  getAudioSubtitle(audio: any): string {
    if (!audio) return '';
    return audio.documentType || audio.moduleName || '';
  }

  /** Status → PrimeNG severity class suffix */
  getStatusClass(status: string): string {
    const s = (status || '').toLowerCase().replace(/\s+/g, '');
    const map: Record<string, string> = {
      started: 'success',
      resumed: 'info',
      onhold: 'warning',
      ended: 'danger',
      pending: 'secondary',
    };
    return map[s] ?? 'secondary';
  }

  isImageFile(url: string): boolean {
    return /\.(jpg|jpeg|png|gif|bmp|webp|svg)(\?|$)/i.test(url);
  }

  isPdfFile(url: string): boolean {
    return /\.pdf(\?|$)/i.test(url);
  }


  // ─── Submit actions ───────────────────────────────────────────────────────

  submitStart(): void {
    if (this.startForm.invalid || !this.selectedRow) {
      this.startForm.markAllAsTouched();
      return;
    }

    const { startDate, remarks } = this.startForm.value;
    // startDate is a datetime-local string — parse to Date for the API formatter
    const parsedDate = startDate ? new Date(startDate) : new Date();
    const body = {
      startDate: this.formatDateTimeForApi(parsedDate),
      remarks: remarks || ''
    };

    const payload = this.buildPayloadOrFormData(body, this.startFiles);

    this.fleetMaintenanceService.startWork(this.selectedRow.id, payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(
          this.t('info.workStartedSuccess', '🚀 Work started! Let\'s get it done.')
        );
        this.showStartDialog = false;
        this.startFiles = [];
        this.loadJobSheets();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.startWorkFailed', 'Failed to start work.'));
      }
    });
  }

  submitHold(): void {
    if (this.holdForm.invalid || !this.selectedRow) {
      this.holdForm.markAllAsTouched();
      return;
    }

    const { remarks } = this.holdForm.value;
    const body = { remarks: remarks || '' };
    const payload = this.buildPayloadOrFormData(body, this.holdFiles);

    this.fleetMaintenanceService.holdWork(this.selectedRow.id, payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(
          this.t('info.workHoldSuccess', '⏸️ Work placed on hold. Resume when ready.')
        );
        this.showHoldDialog = false;
        this.holdFiles = [];
        this.loadJobSheets();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.holdWorkFailed', 'Failed to hold work.'));
      }
    });
  }

  submitResume(): void {
    if (this.resumeForm.invalid || !this.selectedRow) {
      this.resumeForm.markAllAsTouched();
      return;
    }

    const { remarks } = this.resumeForm.value;
    const body = { remarks: remarks || '' };
    const payload = this.buildPayloadOrFormData(body, this.resumeFiles);

    this.fleetMaintenanceService.resumeWork(this.selectedRow.id, payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(
          this.t('info.workResumedSuccess', '▶️ Back to work! Task resumed successfully.')
        );
        this.showResumeDialog = false;
        this.resumeFiles = [];
        this.loadJobSheets();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.resumeWorkFailed', 'Failed to resume work.'));
      }
    });
  }

  submitEnd(): void {
    if (this.endForm.invalid || !this.selectedRow) {
      this.endForm.markAllAsTouched();
      return;
    }

    const { endDate, remarks } = this.endForm.value;
    const body: any = {
      endDate: this.formatDateTimeForApi(endDate),
      remarks: remarks || ''
    };

    if (this.materialsList && this.materialsList.length > 0) {
      const materialsPayload = this.materialsFormArray.controls.map((control: any) => ({
        id: control.value.id,
        consumedQty: control.value.consumedQty
      }));
      body.materials = materialsPayload;
      body.consumedQty = materialsPayload.reduce((sum, item) => sum + (item.consumedQty || 0), 0);
    }

    const payload = this.buildPayloadOrFormData(body, this.endFiles);

    this.fleetMaintenanceService.endWork(this.selectedRow.id, payload).subscribe({
      next: () => {
        this.utilityService.showSuccess(
          this.t('info.workEndedSuccess', '✅ Great work! Task completed successfully.')
        );
        this.showEndDialog = false;
        this.endFiles = [];
        this.loadJobSheets();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.endWorkFailed', 'Failed to complete work.'));
      }
    });
  }
}