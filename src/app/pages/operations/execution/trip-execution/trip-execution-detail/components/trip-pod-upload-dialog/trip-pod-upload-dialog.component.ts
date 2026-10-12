import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TooltipModule } from 'primeng/tooltip';
import { FileUploadComponent, FileUploadConfig, UploadedFile } from '@/shared/components/file-upload/file-upload.component';
import { ExecutionService } from '@/pages/operations/execution/execution.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { finalize } from 'rxjs';

export interface PodSavedEvent {
  cnId: string;
  cnNumber: string;
  podOk: boolean;
  podStatus: 'OK' | 'NOT_OK';
  remarks?: string;
  files: UploadedFile[];
}

@Component({
  selector: 'app-trip-pod-upload-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    ToggleSwitchModule,
    TooltipModule,
    FileUploadComponent
  ],
  templateUrl: './trip-pod-upload-dialog.component.html',
  styleUrls: ['./trip-pod-upload-dialog.component.scss']
})
export class TripPodUploadDialogComponent implements OnInit {
  private executionService = inject(ExecutionService);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);

  @Input() visible = false;
  @Input() cnNumber = '';
  @Input() cnId = '';
  @Input() existingFiles: UploadedFile[] = [];
  @Input() initialPodOk = true;

  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() podSaved = new EventEmitter<PodSavedEvent>();
  @Output() closed = new EventEmitter<void>();

  podStatus: 'OK' | 'NOT_OK' = 'OK';
  remarks = '';
  uploadedFiles: UploadedFile[] = [];
  submitting = signal<boolean>(false);

  get isPodOk(): boolean {
    return this.podStatus === 'OK';
  }

  set isPodOk(val: boolean) {
    this.podStatus = val ? 'OK' : 'NOT_OK';
  }

  setPodStatus(status: 'OK' | 'NOT_OK'): void {
    this.podStatus = status;
  }

  readonly podStatusOptions = [
    { label: 'POD OK', value: 'OK' },
    { label: 'POD NOT OK', value: 'NOT_OK' }
  ];

  readonly podFileUploadConfig: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: true
  };

  podDocType: string | null = 'CN';

  t(key: string, defaultText: string, params?: Record<string, string | number>): string {
    return this.translationService.translate(key, defaultText, params);
  }

  ngOnInit(): void {
    this.resetState();
  }

  ngOnChanges(): void {
    if (this.visible) {
      this.resetState();
    }
  }

  resetState(): void {
    this.podStatus = this.initialPodOk ? 'OK' : 'NOT_OK';
    this.remarks = '';
    this.uploadedFiles = this.existingFiles ? [...this.existingFiles] : [];
  }

  onFilesChange(files: UploadedFile[]): void {
    this.uploadedFiles = [...files];
  }

  close(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.closed.emit();
  }

  submit(): void {
    if (!this.cnId) {
      this.utilityService.showError('Consignment ID is missing.');
      return;
    }

    if (!this.uploadedFiles || this.uploadedFiles.length === 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.podDocumentRequired', 'POD document is mandatory. Please upload at least one document.')
      );
      return;
    }

    const podOk = this.podStatus === 'OK';
    const formData = new FormData();

    const filesWithMeta: Array<{
      file: File;
      meta: { id?: string; documentType?: string; documentNumber?: string; description?: string; uniqueId: string; cnNumber: string };
    }> = [];

    const podDocuments = this.uploadedFiles.map((file) => {
      const meta = {
        id: file.id,
        documentType: file.documentType,
        documentNumber: file.documentNumber || file.name,
        description: file.description
      };

      if (file.originalFile instanceof File) {
        const uniqueId = crypto.randomUUID();
        filesWithMeta.push({
          file: file.originalFile,
          meta: { ...meta, uniqueId, cnNumber: this.cnNumber }
        });
        return { ...meta, uniqueId };
      }

      return meta;
    });

    filesWithMeta.forEach((item) => {
      const fileName = item.file.name || 'pod-file';
      const uniqueName = item.meta.uniqueId ? `${item.meta.uniqueId}_${fileName}` : fileName;
      formData.append('files', item.file, uniqueName);
      formData.append('filesMeta', JSON.stringify(item.meta));
    });

    const payloadData = {
      podOk,
      podStatus: this.podStatus,
      remarks: this.remarks?.trim() || ''
    };

    formData.append('data', JSON.stringify(payloadData));

    this.submitting.set(true);
    this.executionService.updateCnPodStatus(this.cnId, formData).pipe(
      finalize(() => {
        this.submitting.set(false);
      })
    ).subscribe({
      next: (res: any) => {
        this.utilityService.showSuccess(
          res?.message || this.t('info.podUploadedSuccessfully', 'POD uploaded successfully.')
        );
        this.podSaved.emit({
          cnId: this.cnId,
          cnNumber: this.cnNumber,
          podOk,
          podStatus: this.podStatus,
          remarks: this.remarks?.trim() || '',
          files: [...this.uploadedFiles]
        });
        this.close();
      },
      error: (err: any) => {
        this.utilityService.showError(
          err?.error?.message || err?.message || 'Failed to upload POD.'
        );
      }
    });
  }
}
