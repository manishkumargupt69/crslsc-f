import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { UtilityService } from '@/layout/service/utility.service';
import { environment } from 'src/environment/environment';
import { FileUploadConfig, SimpleDocumentUploadComponent, UploadedFile } from '@/shared/components/simple-document-upload/simple-document-upload.component';
import { Router } from '@angular/router';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { CLIENT_ENDPOINTS, COMPONENT_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';
import { UploadService } from '../upload.service';

@Component({
  selector: 'app-bulk-file-upload',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, SimpleDocumentUploadComponent, LazyDropdownComponent],
  templateUrl: './bulk-file-upload.component.html',
  styleUrl: './bulk-file-upload.component.scss'
})
export class BulkFileUploadComponent {

  selectedModuleName: string = '';
  selectedSubModuleName: string = '';
  selectedComponentName: string = '';
  selectedSubComponentName: string = '';
  selectedClientId: number | null = null;
  selectedFile: File | null = null;
  uploadedFiles: UploadedFile[] = [];
  isUploading: boolean = false;
  isDownloading: boolean = false;
  componentEndpoint = COMPONENT_ENDPOINTS.GET_ALL;
  readonly clientEndpoint = CLIENT_ENDPOINTS.GET_ALL;
  readonly clientPayload: Record<string, unknown> = this.buildClientPayload();

  fileUploadConfig: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.xlsx', '.xls', '.csv'],
    multipleFiles: false,
    showPreview: false,
    showDownload: false,
    showDelete: true,
    viewMode: 'list',
    groupByDocumentType: false
  };

  readonly t: (key: string, fallback?: string) => string;

  constructor(
    private uploadService: UploadService,
    private utilityService: UtilityService,
    private router: Router,
    private translationService: TranslationService
  ) {
    this.t = this.translationService.translate.bind(this.translationService);
  }

  private buildClientPayload(): Record<string, unknown> {
    if (this.isLspAssessor()) {
      return {
        sortBy: 'displayName',
        sortOrder: 'asc'
      };
    }
    const loginClientId = this.getLoginClientId();
    return {
      sortBy: 'displayName',
      sortOrder: 'asc',
      ...(loginClientId != null ? { filters: { clientId: loginClientId } } : {})
    };
  }

  private isLspAssessor(): boolean {
    try {
      const raw = localStorage.getItem('selectedRole');
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed?.role?.trim().toLowerCase() === 'lsp assessor';
    } catch {
      return false;
    }
  }

  private getLoginClientId(): number | null {
    try {
      const raw = localStorage.getItem('loginInfo');
      const parsed = raw ? JSON.parse(raw) : null;
      const clientId = parsed?.userData?.clientId;
      return clientId != null ? Number(clientId) : null;
    } catch {
      return null;
    }
  }

  get modulePayload(): any {
    return {
      filters: {
        componentType: { equals: 'Module' },
        bulkUpload: true
      },
      sortBy: 'componentName',
      sortOrder: 'asc'
    };
  }

  get subModulePayload(): any {
    return {
      filters: {
        componentType: { equals: 'Sub-Module' },
        moduleName: { equals: this.selectedModuleName },
        bulkUpload: true
      },
      sortBy: 'componentName',
      sortOrder: 'asc'
    };
  }

  get componentPayload(): any {
    return {
      filters: {
        componentType: { equals: 'Component' },
        moduleName: { equals: this.selectedSubModuleName },
        bulkUpload: true
      },
      sortBy: 'componentName',
      sortOrder: 'asc'
    };
  }

  get subComponentPayload(): any {
    return {
      filters: {
        componentType: { equals: 'Sub-Component' },
        moduleName: { equals: this.selectedComponentName },
        bulkUpload: true
      },
      sortBy: 'componentName',
      sortOrder: 'asc'
    };
  }

  onModuleValueChange(moduleName: string | null): void {
    this.selectedModuleName = moduleName || '';
    this.selectedSubModuleName = '';
    this.selectedComponentName = '';
    this.selectedSubComponentName = '';
  }

  onSubModuleValueChange(subModuleName: string | null): void {
    this.selectedSubModuleName = subModuleName || '';
    this.selectedComponentName = '';
    this.selectedSubComponentName = '';
  }

  onComponentValueChange(componentName: string | null): void {
    this.selectedComponentName = componentName || '';
    this.selectedSubComponentName = '';
  }

  onSubComponentValueChange(subComponentName: string | null): void {
    this.selectedSubComponentName = subComponentName || '';
  }

  onClientValueChange(clientId: number | null): void {
    this.selectedClientId = clientId;
  }

  buildPayload(): any {
    const payload: any = {
      moduleName: this.selectedModuleName,
      subModuleName: this.selectedSubModuleName,
    };
    if (this.selectedComponentName) {
      payload.componentName = this.selectedComponentName;
      console.log('Selected Component Name:', this.selectedComponentName);
    }
    if (this.selectedSubComponentName) {
      payload.subComponentName = this.selectedSubComponentName;
    }
    if (this.selectedClientId != null) {
      payload.clientId = this.selectedClientId;
    }
    return payload;
  }

  isMandatorySelected(): boolean {
    return !!(this.selectedModuleName && this.selectedSubModuleName);
  }

  onSampleDownload(): void {
    if (!this.isMandatorySelected()) {
      this.utilityService.showWarn('Please select Module and Sub-Module first');
      return;
    }
    this.isDownloading = true;
    const payload = this.buildPayload();

    this.uploadService.sampleDownload(payload).subscribe({
      next: (res: any) => {
        const responseUrl = res?.data?.fileUrl;
        if (responseUrl) {
          const baseUrl = environment.baseUrls.api.replace(/\/$/, '');
          const fileUrl = baseUrl + (responseUrl.startsWith('/') ? responseUrl : '/' + responseUrl);
          const link = document.createElement('a');
          link.href = fileUrl;
          link.download = '';
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          this.utilityService.showSuccess('Sample file downloaded successfully');
        } else {
          this.utilityService.showError('Download failed: No file URL received');
        }
        this.isDownloading = false;
      },
      error: (err: any) => {
        this.isDownloading = false;
        this.utilityService.showError(err?.error?.message || 'Sample download failed');
      }
    });
  }

  onFilesChange(files: UploadedFile[]): void {
    this.uploadedFiles = files
      .filter(file => file?.originalFile)
      .map(file => ({
        ...file,
        documentType: 'BULK_UPLOAD',
        documentNumber: file.id,
        description: 'Bulk upload Excel file'
      }));
    this.selectedFile = this.uploadedFiles[0]?.originalFile || null;
  }

  onFilePreview(file: UploadedFile): void {
  }

  onFileDownload(file: UploadedFile): void {
  }

  onFileDelete(fileId: string): void {
  }

  private createFileMeta(file: UploadedFile, uniqueId: string): Record<string, unknown> {
    return {
      id: uniqueId,
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
      originalFile: {},
      documentType: 'BULK_UPLOAD',
      documentNumber: uniqueId,
      description: 'Bulk upload Excel file',
      uniqueId
    };
  }

  onUploadExcel(): void {
    if (!this.isMandatorySelected()) {
      this.utilityService.showWarn('Please select Module and Sub-Module first');
      return;
    }

    if (!this.selectedFile) {
      this.utilityService.showWarn('Please select an Excel file to upload');
      return;
    }

    this.isUploading = true;
    const payload = this.buildPayload();
    const uploadedFile = this.uploadedFiles[0];
    const originalFile = uploadedFile?.originalFile || this.selectedFile;
    const formData = new FormData();
    const uniqueId = uploadedFile?.id || `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const fileName = `${uniqueId}_${originalFile.name}`;
    const fileMeta = this.createFileMeta(uploadedFile || {
      id: uniqueId,
      name: originalFile.name,
      size: originalFile.size,
      type: originalFile.type,
      lastModified: originalFile.lastModified,
      objectURL: '',
      originalFile
    }, uniqueId);

    formData.append('data', JSON.stringify(payload));
    formData.append('files', originalFile, fileName);
    formData.append('filesMeta', JSON.stringify(fileMeta));

    this.uploadService.bulkExcelUpload(formData).subscribe({
      next: (res: any) => {
        this.isUploading = false;
        this.utilityService.showSuccess(res?.message);
        this.selectedFile = null;
        this.uploadedFiles = [];
        const tempId = res?.error;
        if (!tempId) {
          this.router.navigate(['/upload/bulk-upload']);
        }
      },
      error: (err: any) => {
        this.isUploading = false;
        this.utilityService.showExcelErrors(err?.error?.errors, 'Upload Errors', err?.error?.message || 'Upload failed');
      }
    });
  }

  onCancel() {
    this.router.navigate(['/upload/bulk-upload']);
  }

}
