import { TranslationService } from '@/core/i18n/translation.service';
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
import { c } from "../../../../../node_modules/@angular/cdk/a11y-module.d-DBHGyKoh";
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { environment } from 'src/environment/environment';

export interface DropdownOptionsConfig {
  apiUrl?: string; // If provided, fetch options from here
  staticOptions?: any[]; // If provided, use these options
  labelField?: string; // e.g. 'name' or 'label'
  valueField?: string; // e.g. 'id' or 'value'
  mapFn?: (item: any) => { label: string; value: any }; // Optional custom mapping
  payload?: any; // Optional payload for POST requests
}

export interface FileUploadConfig {
  maxFileSize?: number; // in MB
  allowedFileTypes?: string[];
  multipleFiles?: boolean;
  showPreview?: boolean;
  showDownload?: boolean;
  showDelete?: boolean;
  viewMode?: 'grid' | 'list' | 'both';
  groupByDocumentType?: boolean;
}

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  lastModified: number;
  objectURL: string;
  originalFile: File | null;
  documentType?: string;
  documentNumber?: string;
  description?: string;
  attachmentUrl?: string; // for backend files
  signedUrl?: string; // for backend preview
}

@Component({
  selector: 'app-file-upload',
  templateUrl: './file-upload.component.html',
  styleUrls: ['./file-upload.component.scss'],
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
    TooltipModule]
})

export class FileUploadComponent {
readonly translationService = inject(TranslationService);
readonly t = this.translationService.translate.bind(this.translationService);
  private commonFunctionService = inject(CommonFunctionService);
  private utilityService = inject(UtilityService);

  endpoints = {
    DELETE_IMAGE: `document/delete`,
    getDocumentCategories: 'documentType/search-documentType',
  }

  tabularVisibility: { [key: string]: boolean } = {
    documentDetails: false
  };
  
  // Cache for safe URLs to prevent re-sanitization and blinking
  private safeUrlCache = new Map<string, SafeResourceUrl>();
  private _groupedFilesCache: { [key: string]: UploadedFile[] } | null = null;
  
  toggleTabularVisibility(fieldName: string): void {
    this.tabularVisibility[fieldName] = !this.tabularVisibility[fieldName];
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['isDocumentNumberRequired']) {
      this.updateDocumentNumberValidation();
    }
    if (changes['existingFiles'] && !changes['existingFiles'].firstChange) {
      // Map backend files (edit mode) to UploadedFile shape if needed
      this.selectedFiles = (this.existingFiles || []).map((file: any) => {
        // If already an UploadedFile (has objectURL or originalFile), return as is
        if ((typeof file.objectURL === 'string' && file.objectURL) || file.originalFile) return file;
        // Infer type from extension if missing
        let inferredType = file.type || '';
        if (!inferredType && (file.attachmentUrl || file.signedUrl)) {
          const url = this.getFileUrl(file);
          // Remove query params
          const baseUrl = url.split('?')[0];
          const ext = baseUrl.split('.').pop()?.toLowerCase();
          if (ext === 'pdf') inferredType = 'application/pdf';
          if (["jpg", "jpeg", "png", "gif", "bmp", "webp"].includes(ext || '')) {
            if (ext === 'jpg' || ext === 'jpeg') {
              inferredType = 'image/jpeg';
            } else if (ext) {
              inferredType = 'image/' + ext;
            }
          }
        }
        // Set dummy size if missing
        const fileSize = file.size && file.size > 0 ? file.size : 1;
        // Ensure objectURL is set to a valid image URL if available, else fallback to a placeholder
        let objectURL = '';
        if (this.getFileUrl(file)) {
          objectURL = this.getFileUrl(file);
        } else {
          // Fallback placeholder image (optional: replace with your own placeholder if needed)
          objectURL = 'https://via.placeholder.com/150?text=No+Image';
        }
        return {
          id: file.id || this.generateId(),
          name: file.name || file.documentName || file.documentNumber || 'Document',
          size: fileSize,
          type: inferredType,
          lastModified: file.lastModified || 0,
          objectURL: objectURL,
          signedUrl: this.getFileUrl(file),
          originalFile: null,
          documentType: file.documentType,
          documentNumber: file.documentNumber || file.documentName,
          description: file.description,
          attachmentUrl: this.getFileUrl(file)
        };
      });
      // Clear cache when files change
      this.safeUrlCache.clear();
      this.emitFilesChange();
    }
  }

  private updateDocumentNumberValidation() {
    const control = this.documentForm?.get('documentNumber');
    if (control) {
      if (this.isDocumentNumberRequired) {
        control.setValidators([Validators.required]);
      } else {
        control.clearValidators();
      }
      control.updateValueAndValidity();
    }
  }
  @Input() isDocumentNumberRequired: boolean = true;
  @Input() config: FileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.xlsx', '.xls'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: true,
    viewMode: 'both',
    groupByDocumentType: false
  };

  @Input() isReadOnly: boolean = false;

  /**
   * Config for the document type dropdown. Supports static or dynamic (API) options.
   * Example:
   * { apiUrl: '/api/document-types', labelField: 'name', valueField: 'id' }
   * or { staticOptions: [{id: 1, name: 'Invoice'}], labelField: 'name', valueField: 'id' }
   */
  @Input() documentTypeOptionsConfig?: DropdownOptionsConfig;
  @Input() docType: string | null = null;
  documentTypeOptions: any[] = [];
  @Input() existingFiles: UploadedFile[] = [];
  @Input() disabled: boolean = false;

  @Output() filesChange = new EventEmitter<UploadedFile[]>();
  @Output() filePreview = new EventEmitter<UploadedFile>();
  @Output() fileDownload = new EventEmitter<UploadedFile>();
  @Output() fileDelete = new EventEmitter<string>();

  // Component state
  selectedFiles: UploadedFile[] = [];
  currentViewMode: 'grid' | 'list' = 'grid';

  // Preview modals
  filePreviewVisible: boolean = false;
  currentPreviewFile: UploadedFile | null = null;
  currentPreviewSafeUrl: SafeResourceUrl | null = null;

  // Document form
  documentForm: FormGroup;
  currentDocumentDetails: any = null;

  // Carousel state
  carouselIndices: { [key: string]: number } = {};

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private sanitizer: DomSanitizer,
    private http: HttpClient
  ) {
    this.documentForm = this.fb.group({
      documentType: ['', Validators.required],
      documentNumber: ['', Validators.required],
      description: ['']
    });
  }

  ngOnInit() {
    this.updateDocumentNumberValidation();
    if(this.docType){
      const endpoint = environment.baseUrls.api + this.endpoints.getDocumentCategories; // Set this in your endpoints
          const payload: any = {
            sortBy: 'category',
            sortOrder: 'asc',
            filters: {documentType:{codeValue:{equals:this.docType}}}
          };
          this.commonFunctionService.postApi(endpoint, payload)
            .subscribe((response: any) => {
              this.documentTypeOptions = response?.data?.data[0]?.category?.map((item:any)=>({label:item,value:item}));
            }, (error: any) => {
              this.documentTypeOptions = [];
            });

    }else if (this.documentTypeOptionsConfig) {
      if (this.documentTypeOptionsConfig.apiUrl) {
        const payload = this.documentTypeOptionsConfig.payload || {};
        this.http.post<any[]>(this.documentTypeOptionsConfig.apiUrl, payload).subscribe({
          next: (data) => {
            if (!Array.isArray(data)) {
            }
            this.documentTypeOptions = this.mapDropdownOptions(data);
          },
          error: (err) => {
            if (err && err.error) {
            }
            if (err.status === 200 && err.ok === false) {
            }
          }
        });
      } else if (this.documentTypeOptionsConfig.staticOptions) {
        this.documentTypeOptions = this.mapDropdownOptions(this.documentTypeOptionsConfig.staticOptions);
      }
    }

    // Map backend files (edit mode) to UploadedFile shape if needed
    this.selectedFiles = (this.existingFiles || []).map((file: any) => {
      // If already an UploadedFile (has objectURL or originalFile), return as is
      if (file.objectURL || file.originalFile) return file;
      // Infer type from extension if missing
      let inferredType = file.type || '';
      if (!inferredType && (file.attachmentUrl || file.signedUrl)) {
        const url = this.getFileUrl(file);
        // Remove query params
        const baseUrl = url.split('?')[0];
        const ext = baseUrl.split('.').pop()?.toLowerCase();
        if (ext === 'pdf') inferredType = 'application/pdf';
        if (["jpg", "jpeg", "png", "gif", "bmp", "webp"].includes(ext || '')) {
          if (ext === 'jpg' || ext === 'jpeg') {
            inferredType = 'image/jpeg';
          } else if (ext) {
            inferredType = 'image/' + ext;
          }
        }
      }
      // Set dummy size if missing
      const fileSize = file.size && file.size > 0 ? file.size : 1;
      return {
        id: file.id || this.generateId(),
        name: file.name || file.documentName || file.documentNumber || 'Document',
        size: fileSize,
        type: inferredType,
        lastModified: file.lastModified || 0,
        objectURL: this.getFileUrl(file),
        signedUrl: this.getFileUrl(file),
        originalFile: null,
        documentType: file.documentType,
        documentNumber: file.documentNumber || file.documentName,
        description: file.description,
        attachmentUrl: this.getFileUrl(file)
      };
    });
    // this.emitFilesChange();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.cleanupObjectURLs();
    this.safeUrlCache.clear();
  }

  /**
   * Maps raw options to {label, value} using config
   */
  private mapDropdownOptions(options: any): { label: string; value: any }[] {
    if (!this.documentTypeOptionsConfig) return options;
    // If options is an object with a 'data' property, use that if it's an array
    if (options && typeof options === 'object' && !Array.isArray(options) && 'data' in options) {
      if (Array.isArray(options.data)) {
        options = options.data;
      } else if (options.data && typeof options.data === 'object') {
        // Try to find the first array property in options.data
        const arrayKey = Object.keys(options.data).find(key => Array.isArray(options.data[key]));
        if (arrayKey) {
          options = options.data[arrayKey];
        } else {
          return [];
        }
      } else {
        return [];
      }
    }
    if (!Array.isArray(options)) {
      return [];
    }
    if (this.documentTypeOptionsConfig.mapFn) {
      return options.map(this.documentTypeOptionsConfig.mapFn);
    }
    const labelField = this.documentTypeOptionsConfig.labelField || 'label';
    const valueField = this.documentTypeOptionsConfig.valueField || 'value';
    return options.map((opt: any) => ({
      label: opt[labelField],
      value: opt[labelField]
    }));
  }
  // File selection and validation
  onFileSelect(event: any) {
    if (this.disabled) return;

    const files = Array.from(event.target.files) as File[];
    const currentFormValues = this.documentForm.value;

    // If no document type is selected (or document number when required), don't upload
    if (!currentFormValues.documentType || (this.isDocumentNumberRequired && !currentFormValues.documentNumber)) {
      return;
    }

    files.forEach(file => {
      if (this.validateFile(file)) {
        const fileWithPreview: UploadedFile = {
          id: this.generateId(),
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
          objectURL: URL.createObjectURL(file),
          originalFile: file,
          documentType: currentFormValues.documentType,
          documentNumber: currentFormValues.documentNumber,
          description: currentFormValues.description
        };
        this.selectedFiles.push(fileWithPreview);
      }
    });

    this.emitFilesChange();
    event.target.value = ''; // Reset input

    // Auto-reset form after upload to allow new document type selection
    this.resetFormAfterUpload();
  }

  validateFile(file: File): boolean {
    // Check file size
    if (this.config.maxFileSize && file.size > this.config.maxFileSize * 1024 * 1024) {
      return false;
    }

    // Check file type
    if (this.config.allowedFileTypes && this.config.allowedFileTypes.length > 0) {
      const fileExtension = '.' + (file.name.split('.').pop()?.toLowerCase() || '');
      if (!this.config.allowedFileTypes.includes(fileExtension)) {
        return false;
      }
    }

    return true;
  }


  // File management
  /**
   * Removes a file/document from the selectedFiles array and emits deletion event.
   * This is the ONLY method used for file/document deletion in this component.
   * Call this from your parent component to track deleted IDs if needed.
   */
  removeFile(fileOrId: any, event?: Event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const fileId = typeof fileOrId === 'string' ? fileOrId : (fileOrId?.id || '');
    const fileIndex = this.selectedFiles.findIndex(f =>
      (fileId && f.id === fileId) ||
      (typeof fileOrId === 'object' && f === fileOrId) ||
      (fileOrId?.name && f.name === fileOrId.name && f.size === fileOrId.size)
    );
    if (fileIndex > -1) {
      const file = this.selectedFiles[fileIndex];
      const actualId = file.id || fileId || this.generateId();
      if (file.objectURL && file.objectURL.startsWith('blob:')) {
        URL.revokeObjectURL(file.objectURL);
      }

      // Check if file is saved in backend (came from database with signedUrl/attachmentUrl and no local originalFile)
      const isSavedInBackend = !file.originalFile && (!!file.signedUrl || !!file.attachmentUrl);

      if (isSavedInBackend) {
        const apiEndpoint = environment.baseUrls.api + this.endpoints.DELETE_IMAGE;
        this.commonFunctionService.putApi(apiEndpoint, { id: actualId }).subscribe((res: any) => {
          if (res && res.status && res.status.toLowerCase() === 'error') {
            this.utilityService.showError(res.message || "Error deleting file", res.status || 'Close');
            return;
          } else {
            this.selectedFiles = this.selectedFiles.filter((_, idx) => idx !== fileIndex);
            this.safeUrlCache.clear();
            this.utilityService.showSuccess(res.message || "File deleted successfully", res.status || 'Close');
            this.fileDelete.emit(actualId);
            this.emitFilesChange();
          }
        });
      } else {
        // Recently added / local on-screen file: just remove locally without API call
        this.selectedFiles = this.selectedFiles.filter((_, idx) => idx !== fileIndex);
        this.safeUrlCache.clear();
        this.fileDelete.emit(actualId);
        this.emitFilesChange();
      }
    }
  }

  clearAllFiles() {
    // Emit fileDelete for all files being cleared
    this.selectedFiles.forEach(file => {
      this.fileDelete.emit(file.id);
    });
    this.cleanupObjectURLs();
    this.selectedFiles = [];
    this.safeUrlCache.clear();
    this.emitFilesChange();
  }

  // Remove all files of a specific document type
  /**
   * Removes all files of a specific document type. Used for bulk removal.
   */
  removeDocumentType(documentType: string) {
    // Emit fileDelete for all files of this type
    this.selectedFiles.forEach(file => {
      if (file.documentType === documentType) {
        this.fileDelete.emit(file.id);
        URL.revokeObjectURL(file.objectURL);
      }
    });
    this.selectedFiles = this.selectedFiles.filter(file => file.documentType !== documentType);
    this.safeUrlCache.clear();
    this.emitFilesChange();
  }

  // Auto-reset form after file upload to allow new document type selection
  private resetFormAfterUpload() {
    // Reset form after file upload to allow new document type selection
    this.documentForm.reset();
    this.currentDocumentDetails = null;
  }

  clearDocumentForm() {
    this.documentForm.reset();
    this.currentDocumentDetails = null;
  }

  // Document management methods
  isDocumentDetailsSaved(): boolean {
    return !!this.currentDocumentDetails;
  }

  addNewDocumentType() {
    // Clear the form and reset document details for new document type
    this.documentForm.reset();
    this.currentDocumentDetails = null;
  }

  // Carousel methods
  getCarouselTransform(documentType: string): number {
    const index = this.carouselIndices[documentType] || 0;
    return -index * 200; // 200px per card (180px card + 20px gap)
  }

  getCarouselIndex(documentType: string): number {
    return this.carouselIndices[documentType] || 0;
  }

  getTotalSlides(fileCount: number): number {
    return Math.max(1, Math.ceil(fileCount / 3)); // 3 cards per slide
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

  // Drag and Drop methods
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
    const currentFormValues = this.documentForm.value;

    // If no document type is selected (or document number when required), don't upload
    if (!currentFormValues.documentType || (this.isDocumentNumberRequired && !currentFormValues.documentNumber)) {
      return;
    }

    files.forEach(file => {
      if (this.validateFile(file)) {
        const fileWithPreview: UploadedFile = {
          id: this.generateId(),
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
          objectURL: URL.createObjectURL(file),
          originalFile: file,
          documentType: currentFormValues.documentType,
          documentNumber: currentFormValues.documentNumber,
          description: currentFormValues.description
        };
        this.selectedFiles.push(fileWithPreview);
      }
    });
    this.emitFilesChange();
  }

  // View mode switching
  setViewMode(mode: 'grid' | 'list') {
    this.currentViewMode = mode;
  }

  // Preview functionality
  previewFile(file: UploadedFile) {
    // Always prefer signedUrl for preview if present
    const previewUrl = this.getFileUrl(file);
    // If file is from backend and has no type, try to infer type from extension
    if (!file.type && file.name) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'pdf') file.type = 'application/pdf';
      if (["jpg", "jpeg", "png", "gif", "bmp", "webp"].includes(ext || '')) file.type = 'image/' + ext;
    }
    // Set preview URL for dialog
    this.currentPreviewFile = { ...file, objectURL: previewUrl };
    
    // Cache the safe URL to prevent re-sanitization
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
    const downloadUrl = this.getFileUrl(file);
    if (downloadUrl) {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = file.name || 'download';
      link.target = '_blank';
      link.click();
    }
    this.fileDownload.emit(file);
  }


  // Utility methods
  private getFileUrl(file: any): string {
    const rawUrl = file?.signedUrl || file?.objectURL || file?.attachmentUrl || file?.url;
    if (typeof rawUrl === 'string') return rawUrl;
    if (rawUrl && typeof rawUrl === 'object') {
      const nestedUrl = rawUrl.signedUrl || rawUrl.attachmentUrl || rawUrl.url;
      return typeof nestedUrl === 'string' ? nestedUrl : '';
    }
    return '';
  }

  isImageFile(file: UploadedFile): boolean {
    if (!file) return false;
    const name = file.name || '';
    const type = file.type || '';
    const url = this.getFileUrl(file);
    const ext = name.split('.').pop()?.toLowerCase() || '';
    return type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext) || /\.(jpeg|jpg|gif|png|webp|svg)/i.test(url);
  }

  isPdfFile(file: UploadedFile): boolean {
    if (!file) return false;
    const name = file.name || '';
    const type = file.type || '';
    const url = this.getFileUrl(file);
    const ext = name.split('.').pop()?.toLowerCase() || '';
    return type === 'application/pdf' || type.includes('pdf') || ext === 'pdf' || url.toLowerCase().includes('.pdf');
  }

  isDocFile(file: UploadedFile): boolean {
    if (!file) return false;
    const name = file.name || '';
    const type = file.type || '';
    const url = this.getFileUrl(file);
    const ext = name.split('.').pop()?.toLowerCase() || '';
    return ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext) || type.includes('word') || type.includes('document') || type.includes('excel') || type.includes('spreadsheet') || type.includes('msword') || type.includes('officedocument');
  }

  getDocViewerUrl(file: UploadedFile): SafeResourceUrl | null {
    if (!file) return null;
    const url = this.getFileUrl(file);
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

  /**
   * Get cached safe URL or create and cache a new one
   * This prevents re-sanitization on every change detection cycle
   */
  getSafeUrl(url: string): SafeResourceUrl {
    if (!url) {
      return this.sanitizer.bypassSecurityTrustResourceUrl('');
    }
    
    if (!this.safeUrlCache.has(url)) {
      this.safeUrlCache.set(url, this.sanitizer.bypassSecurityTrustResourceUrl(url));
    }
    
    return this.safeUrlCache.get(url)!;
  }

  getDocumentTypeLabel(documentType: string): string {
    const option = this.documentTypeOptions?.find(opt => opt.value === documentType);
    return option ? option.label : documentType;
  }

  trackByKey(index: number, item: any): string {
    return item?.key || index.toString();
  }

  trackByFileId(index: number, file: UploadedFile): string {
    return file?.id || file?.name || index.toString();
  }

  // Grouping methods
  getGroupedFiles(): { [key: string]: UploadedFile[] } {
    if (this._groupedFilesCache) {
      return this._groupedFilesCache;
    }

    if (!this.config.groupByDocumentType) {
      this._groupedFilesCache = { 'All Files': this.selectedFiles };
      return this._groupedFilesCache;
    }

    const grouped: { [key: string]: UploadedFile[] } = {};
    this.selectedFiles.forEach(file => {
      const key = file.documentType || 'Uncategorized';
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(file);
    });
    this._groupedFilesCache = grouped;
    return this._groupedFilesCache;
  }

  // Private methods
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




