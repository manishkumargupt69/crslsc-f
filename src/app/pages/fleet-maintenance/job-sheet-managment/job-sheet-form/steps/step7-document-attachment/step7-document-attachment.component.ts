import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '@/core/i18n/translation.service';
import { FileUploadComponent } from '@/shared/components/file-upload/file-upload.component';
import { environment } from 'src/environment/environment';

const API = environment.baseUrls.api;

@Component({
  selector: 'app-step7-document-attachment',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, FileUploadComponent],
  templateUrl: './step7-document-attachment.component.html'
})
export class Step7DocumentAttachmentComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input({ required: true }) formGroup!: FormGroup;
  @Input() isReadOnly = false;
  @Input() existingFiles: any[] = [];

  readonly fileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.jpg', '.jpeg', '.png'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both' as const,
    groupByDocumentType: true,
  };

  readonly docTypeOptionsConfig = {
    apiUrl: `${API}documentType/search-documentType`,
    payload: {
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { documentType: { codeValue: { equals: 'JobSheet' } } },
    },
  };

  onFilesChange(files: any[]): void {
    this.formGroup.get('attachments')?.setValue(files);
  }
}

