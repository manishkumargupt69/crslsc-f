import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, OnChanges, SimpleChanges, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormGroup, FormBuilder, FormArray, FormControl, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Subject, takeUntil } from 'rxjs';
import { CommonModule, JsonPipe } from '@angular/common';

// PrimeNG Modules
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { environment } from 'src/environment/environment';

export interface DropdownOptionsConfig {
  apiUrl?: string;
  staticOptions?: any[];
  labelField?: string;
  valueField?: string;
  mapFn?: (item: any) => { label: string; value: any };
  payload?: any;
}

export interface FileUploadConfig {
  maxFileSize?: number;
  allowedFileTypes?: string[];
  multipleFiles?: boolean;
  showPreview?: boolean;
  showDownload?: boolean;
  showDelete?: boolean;
  viewMode?: 'grid' | 'list' | 'both';
  groupByDocumentType?: boolean;
  crossOrigin?: 'anonymous';
}

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  lastModified: number;
  objectURL: string;
  originalFile: File | null;
  attachmentUrl?: string;
  signedUrl?: string;
}

@Component({
  selector: 'app-simple-document-upload',
  templateUrl: './simple-document-upload.component.html',
  styleUrls: ['./simple-document-upload.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    TableModule,
    DialogModule,
    TooltipModule,
  ]
})
export class SimpleDocumentUploadComponent implements OnInit, OnDestroy, OnChanges {
  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);

  endpoints = {
    DELETE_IMAGE: `document/delete`
  }

  tabularVisibility: { [key: string]: boolean } = {
    documentDetails: false
  };

  private safeUrlCache = new Map<string, SafeResourceUrl>();
  private _groupedFilesCache: { [key: string]: UploadedFile[] } | null = null;

  toggleTabularVisibility(fieldName: string): void {
    this.tabularVisibility[fieldName] = !this.tabularVisibility[fieldName];
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['existingFiles'] && !changes['existingFiles'].firstChange) {
      this.selectedFiles = (this.existingFiles || []).map((file: any) => {
        if (file.objectURL || file.originalFile) return file;

        let inferredType = file.type || '';
        if (!inferredType && (file.attachmentUrl || file.signedUrl)) {
          const url = file.attachmentUrl || file.signedUrl;
          const baseUrl = url.split('?')[0];
          const ext = baseUrl.split('.').pop()?.toLowerCase();
          if (ext === 'pdf') inferredType = 'application/pdf';
          if (["jpg", "jpeg", "png", "gif", "bmp", "webp"].includes(ext || '')) {
            inferredType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/' + ext;
          }
        }

        const fileSize = file.size && file.size > 0 ? file.size : 1;
        let objectURL = file.signedUrl || file.attachmentUrl || file.url || 'https://via.placeholder.com/150?text=No+Image';

        return {
          id: file.id || this.generateId(),
          name: file.name || file.documentName || 'Document',
          size: fileSize,
          type: inferredType,
          lastModified: file.lastModified || 0,
          objectURL: objectURL,
          signedUrl: file.signedUrl,
          originalFile: null,
          attachmentUrl: file.attachmentUrl
        };
      });
      this.safeUrlCache.clear();
      this.emitFilesChange();
    }
  }

  @Input() config: FileUploadConfig = {
    maxFileSize: 25, // in MB
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: false
  };

  @Input() isReadOnly: boolean = false;
  @Input() isShowClearButton: boolean = true;
  @Input() documentTypeOptionsConfig?: DropdownOptionsConfig;
  @Input() existingFiles: UploadedFile[] = [];
  @Input() disabled: boolean = false;

  @Output() filesChange = new EventEmitter<UploadedFile[]>();
  @Output() filePreview = new EventEmitter<UploadedFile>();
  @Output() fileDownload = new EventEmitter<UploadedFile>();
  @Output() fileDelete = new EventEmitter<string>();

  selectedFiles: UploadedFile[] = [];
  currentViewMode: 'grid' | 'list' = 'grid';

  filePreviewVisible: boolean = false;
  currentPreviewFile: UploadedFile | null = null;
  currentPreviewSafeUrl: SafeResourceUrl | null = null;

  carouselIndices: { [key: string]: number } = {};

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private sanitizer: DomSanitizer,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.selectedFiles = (this.existingFiles || []).map((file: any) => {
      if (file.objectURL || file.originalFile) return file;

      let inferredType = file.type || '';
      if (!inferredType && (file.attachmentUrl || file.signedUrl)) {
        const url = file.attachmentUrl || file.signedUrl;
        const baseUrl = url.split('?')[0];
        const ext = baseUrl.split('.').pop()?.toLowerCase();
        if (ext === 'pdf') inferredType = 'application/pdf';
        if (["jpg", "jpeg", "png", "gif", "bmp", "webp"].includes(ext || '')) {
          inferredType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/' + ext;
        }
      }

      const fileSize = file.size && file.size > 0 ? file.size : 1;
      return {
        id: file.id || this.generateId(),
        name: file.name || file.documentName || 'Document',
        size: fileSize,
        type: inferredType,
        lastModified: file.lastModified || 0,
        objectURL: file.signedUrl || file.attachmentUrl || '',
        signedUrl: file.signedUrl,
        originalFile: null,
        attachmentUrl: file.attachmentUrl
      };
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.cleanupObjectURLs();
    this.safeUrlCache.clear();
  }

  onFileSelect(event: any) {
    if (this.disabled) return;

    const files = Array.from(event.target.files) as File[];

    files.forEach(file => {
      if (this.validateFile(file)) {
        const fileWithPreview: UploadedFile = {
          id: this.generateId(),
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
          objectURL: URL.createObjectURL(file),
          originalFile: file
        };
        this.selectedFiles.push(fileWithPreview);
      }
    });

    this.emitFilesChange();
    event.target.value = '';
  }

  validateFile(file: File): boolean {
    if (this.config.maxFileSize && file.size > this.config.maxFileSize * 1024 * 1024) {
      this.utilityService.showError(
        `"${file.name}" is too large. Max allowed size is ${this.config.maxFileSize}MB.`
      );
      return false;
    }

    if (this.config.allowedFileTypes && this.config.allowedFileTypes.length > 0) {
      const fileExtension = '.' + (file.name.split('.').pop()?.toLowerCase() || '');
      if (!this.config.allowedFileTypes.includes(fileExtension)) {
        this.utilityService.showError(
          `"${file.name}" file type is not allowed.`
        );
        return false;
      }
    }

    return true;
  }

  removeFile(fileId: string, event?: Event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const fileIndex = this.selectedFiles.findIndex(f => f.id === fileId);
    if (fileIndex > -1) {
      const file = this.selectedFiles[fileIndex];
      if (file.objectURL && file.objectURL.startsWith('blob:')) {
        URL.revokeObjectURL(file.objectURL);
      }

      // Check if file is saved in backend (came from database with signedUrl/attachmentUrl and no local originalFile)
      const isSavedInBackend = !file.originalFile && (!!file.signedUrl || !!file.attachmentUrl);

      if (isSavedInBackend) {
        const apiEndpoint = environment.baseUrls.api + this.endpoints.DELETE_IMAGE;
        this.commonFunctionService.putApi(apiEndpoint, { id: fileId }).subscribe((res: any) => {
          if (res && res.status && res.status.toLowerCase() === 'error') {
            this.utilityService.showError(res.message || "Error deleting file", res.status || 'Close');
            return;
          } else {
            this.selectedFiles.splice(fileIndex, 1);
            this.utilityService.showSuccess(res.message || "File deleted successfully", res.status || 'Close');
            this.fileDelete.emit(fileId);
            this.emitFilesChange();
          }
        });
      } else {
        // Recently added / local on-screen file: just remove locally without API call
        this.selectedFiles.splice(fileIndex, 1);
        this.fileDelete.emit(fileId);
        this.emitFilesChange();
      }
    }
  }

  clearAllFiles() {
    this.selectedFiles.forEach(file => {
      this.fileDelete.emit(file.id);
    });
    this.cleanupObjectURLs();
    this.selectedFiles = [];
    this.safeUrlCache.clear();
    this.emitFilesChange();
  }

  removeDocumentType(documentType: string) {
    this.selectedFiles.forEach(file => {
      this.fileDelete.emit(file.id);
      URL.revokeObjectURL(file.objectURL);
    });
    this.selectedFiles = [];
    this.safeUrlCache.clear();
    this.emitFilesChange();
  }

  getCarouselTransform(documentType: string): number {
    const index = this.carouselIndices[documentType] || 0;
    return -index * 200;
  }

  getCarouselIndex(documentType: string): number {
    return this.carouselIndices[documentType] || 0;
  }

  getTotalSlides(fileCount: number): number {
    return Math.max(1, Math.ceil(fileCount / 3));
  }

  previousSlide(documentType: string) {
    const currentIndex = this.carouselIndices[documentType] || 0;
    if (currentIndex > 0) {
      this.carouselIndices[documentType] = currentIndex - 1;
    }
  }

  nextSlide(documentType: string) {
    const currentIndex = this.carouselIndices[documentType] || 0;
    const maxIndex = this.getTotalSlides(this.getGroupedFiles()[documentType]?.length || 0) - 1;
    if (currentIndex < maxIndex) {
      this.carouselIndices[documentType] = currentIndex + 1;
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();

    if (this.disabled) return;

    const files = Array.from(event.dataTransfer?.files || []);

    files.forEach(file => {
      if (this.validateFile(file)) {
        const fileWithPreview: UploadedFile = {
          id: this.generateId(),
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
          objectURL: URL.createObjectURL(file),
          originalFile: file
        };
        this.selectedFiles.push(fileWithPreview);
      }
    });
    this.emitFilesChange();
  }

  setViewMode(mode: 'grid' | 'list') {
    this.currentViewMode = mode;
  }

  previewFile(file: UploadedFile) {
    let previewUrl = file.signedUrl || file.objectURL || file.attachmentUrl || '';

    if (!file.type && file.name) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'pdf') file.type = 'application/pdf';
      if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext || '')) file.type = 'image/' + ext;
      if (['doc', 'docx'].includes(ext || '')) file.type = 'application/msword';
      if (['xls', 'xlsx'].includes(ext || '')) file.type = 'application/vnd.ms-excel';
    }

    this.currentPreviewFile = { ...file, objectURL: previewUrl };

    if (previewUrl && !this.safeUrlCache.has(previewUrl)) {
      this.safeUrlCache.set(previewUrl, this.sanitizer.bypassSecurityTrustResourceUrl(previewUrl));
    }
    this.currentPreviewSafeUrl = this.safeUrlCache.get(previewUrl) || null;

    this.filePreviewVisible = true;
    this.filePreview.emit(this.currentPreviewFile);
  }

  closeFilePreview() {
    this.filePreviewVisible = false;
    this.currentPreviewFile = null;
    this.currentPreviewSafeUrl = null;
  }

  downloadFile(file: UploadedFile) {
    const downloadUrl = file?.signedUrl || file?.objectURL || file?.attachmentUrl;
    if (downloadUrl) {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = file.name || 'download';
      link.target = '_blank';
      link.click();
    }
    this.fileDownload.emit(file);
  }

  isImageFile(file: UploadedFile): boolean {
    if (!file) return false;
    const name = file.name || '';
    const type = file.type || '';
    const url = file.signedUrl || file.objectURL || file.attachmentUrl || '';
    const ext = name.split('.').pop()?.toLowerCase() || '';
    return type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext) || /\.(jpeg|jpg|gif|png|webp|svg)/i.test(url);
  }

  isPdfFile(file: UploadedFile): boolean {
    if (!file) return false;
    const name = file.name || '';
    const type = file.type || '';
    const url = file.signedUrl || file.objectURL || file.attachmentUrl || '';
    const ext = name.split('.').pop()?.toLowerCase() || '';
    return type === 'application/pdf' || type.includes('pdf') || ext === 'pdf' || url.toLowerCase().includes('.pdf');
  }

  isDocFile(file: UploadedFile): boolean {
    if (!file) return false;
    const name = file.name || '';
    const type = file.type || '';
    const url = file.signedUrl || file.objectURL || file.attachmentUrl || '';
    const ext = name.split('.').pop()?.toLowerCase() || '';
    return ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext) || type.includes('word') || type.includes('document') || type.includes('excel') || type.includes('spreadsheet') || type.includes('msword') || type.includes('officedocument');
  }

  getDocViewerUrl(file: UploadedFile): SafeResourceUrl | null {
    if (!file) return null;
    const url = file.signedUrl || file.objectURL || file.attachmentUrl || '';
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`;
      return this.sanitizer.bypassSecurityTrustResourceUrl(viewerUrl);
    }
    return this.currentPreviewSafeUrl;
  }

  getFileIcon(fileType: string): string {
    if (!fileType) return 'pi pi-file';
    if (fileType.startsWith('image/')) return 'pi pi-image';
    if (fileType === 'application/pdf') return 'pi pi-file-pdf';
    if (fileType.includes('word') || fileType.includes('document')) return 'pi pi-file-word';
    if (fileType.includes('excel') || fileType.includes('spreadsheet')) return 'pi pi-file-excel';
    if (fileType.includes('powerpoint') || fileType.includes('presentation')) return 'pi pi-file-powerpoint';
    if (fileType.includes('text')) return 'pi pi-file-text';
    return 'pi pi-file';
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  getSafeUrl(url: string): SafeResourceUrl {
    if (!url) {
      return this.sanitizer.bypassSecurityTrustResourceUrl('');
    }

    if (!this.safeUrlCache.has(url)) {
      this.safeUrlCache.set(url, this.sanitizer.bypassSecurityTrustResourceUrl(url));
    }

    return this.safeUrlCache.get(url)!;
  }

  trackByKey(index: number, item: any): string {
    return item?.key || index.toString();
  }

  trackByFileId(index: number, file: UploadedFile): string {
    return file?.id || file?.name || index.toString();
  }

  getGroupedFiles(): { [key: string]: UploadedFile[] } {
    if (!this._groupedFilesCache) {
      this._groupedFilesCache = { 'All Files': this.selectedFiles };
    }
    return this._groupedFilesCache;
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private emitFilesChange() {
    this._groupedFilesCache = null;
    this.filesChange.emit([...this.selectedFiles]);
  }

  private cleanupObjectURLs() {
    this.selectedFiles.forEach(file => {
      if (file.objectURL) {
        URL.revokeObjectURL(file.objectURL);
      }
    });
  }
}
