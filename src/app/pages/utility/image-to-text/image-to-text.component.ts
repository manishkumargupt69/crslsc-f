import { Component } from '@angular/core';
import { primeNgModules } from '@/importPrimeNg';
import { HttpClient } from '@angular/common/http';
import { UtilityService } from '@/layout/service/utility.service';
import { AI_DOCUMENT_TYPE, AI_SUB_DOCUMENT_TYPE, UTILITIES_ENDPOINTS } from '@/apiEndPoint';
import { environment } from '../../../../environment/environment';
import { CommonModule } from '@angular/common';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';

@Component({
  selector: 'app-image-to-text',
  imports: [primeNgModules, CommonModule, LazyDropdownComponent],
  templateUrl: './image-to-text.component.html',
  styleUrl: './image-to-text.component.scss'
})
export class ImageToTextComponent {

  selectedFile: File | null = null;
  imagePreview: string | null = null;
  isLoading: boolean = false;
  ocrResponse: any = null;
  isPdfFile: boolean = false;
  extractTyreNumberUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.EXTRACT_TYRE_NUMBER;
  extractContainerNumberUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.EXTRACT_CONTAINER_NUMBER;
  detectPersonWithLogoUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.DETECT_PERSON_WITH_LOGO;
  classifyDocumentUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.CLASSIFY_DOCUMENT;
  extractDocumentDetailUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.CLASSIFICATION_DOCUMENT;
  recognizeLicensePlateUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.RECOGNIZE_LICENSE_PLATE;
  validateNumberPlateWithHumanDetectUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.VALIDATE_NUMBER_PLATE_WITH_HUMAN_DETECT;
  checkDuplicateImageUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.CHECK_DUPLICATE_IMAGE;
  extractGcDetailsUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.EXTRACT_GC_DETAILS;
  extractContractClausesUrl: string = environment.baseUrls.api + UTILITIES_ENDPOINTS.EXTRACT_CONTRACT_CLAUSES;
  selectedDocType: string = '';
  selectedDuplicateFolder: string = '';
  showImageDialog: boolean = false;
  isDragging: boolean = false;

  quickCodeUrl: string = QUICK_CODE_ENDPOINTS.GET_ALL;
  aiSubDocumentTypeUrl: string = AI_SUB_DOCUMENT_TYPE.GET_ALL;
  aiDocumentTypeUrl: string = AI_DOCUMENT_TYPE.GET_ALL;
  classifySubTypePayload: any = {};
  readonly docTypePayload = {
    filters: { codeType: 'AiApiName' },
    sortBy: 'codeValue', sortOrder: 'asc'
  };
  readonly duplicateFolderPayload = {
    filters: { documentType: { name: 'Folder Name' } }
  };

  get classifyCategoryPayload() {
    return {
      filters: {
        category: {
          codeValue: this.isExtractDocumentDetailCheck
            ? 'Document Classification Extract'
            : 'Document Classification'
        }
      },
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: { nameCode: true, name: true, id: true }
    };
  }


  classifySubTypeOptions: { label: string; value: string }[] = [];
  selectedClassifyCategory: string = '';
  selectedClassifySubType: string = '';

  get isClassifyDocumentCheck(): boolean {
    return this.selectedDocType === 'Classify Document';
  }

  get isExtractDocumentDetailCheck(): boolean {
    return this.selectedDocType === 'Extract Document Detail';
  }

  get isDocumentClassificationCheck(): boolean {
    return this.isClassifyDocumentCheck || this.isExtractDocumentDetailCheck;
  }

  onClassifyCategoryChange(selectedOption: any): void {
    this.selectedClassifySubType = '';

    if (selectedOption?.id) {
      this.classifySubTypePayload = {
        filters: { documentTypeId: { equals: selectedOption.id } }
      };
    } else {
      this.classifySubTypePayload = {};
    }
  }

  constructor(
    private http: HttpClient,
    private utilityService: UtilityService
  ) { }

  onFileSelect(event: any): void {
    const file = event.files[0];
    if (file) {
      this.handleFileUpload(file);
    }
  }

  onUploadClear(): void {
    this.selectedFile = null;
    this.imagePreview = null;
    this.ocrResponse = null;
    this.isPdfFile = false;
  }

  get isDuplicateImageCheck(): boolean {
    return this.selectedDocType === 'Check Duplicate Image';
  }

  isProcessButtonEnabled(): boolean {
    return !!(
      this.selectedFile &&
      this.selectedDocType &&
      (!this.isDuplicateImageCheck || this.selectedDuplicateFolder) &&
      (!this.isDocumentClassificationCheck || this.selectedClassifyCategory) &&
      (!this.isDocumentClassificationCheck || this.selectedClassifySubType) &&
      !this.isLoading
    );
  }

  onDocTypeChange(): void {
    if (!this.isDuplicateImageCheck) {
      this.selectedDuplicateFolder = '';
    }
    if (!this.isDocumentClassificationCheck) {
      this.selectedClassifyCategory = '';
      this.selectedClassifySubType = '';
      this.classifySubTypeOptions = [];
    } else if (!this.isClassifyDocumentCheck) {
      this.selectedClassifySubType = '';
      this.classifySubTypeOptions = [];
    }
  }

  processImage(): void {
    if (!this.selectedFile) {
      this.utilityService.showWarn('Please select an image first');
      return;
    }

    if (!this.selectedDocType) {
      this.utilityService.showWarn('Please select document type');
      return;
    }

    if (this.isDuplicateImageCheck && !this.selectedDuplicateFolder) {
      this.utilityService.showWarn('Please select folder name');
      return;
    }

    if (this.isDocumentClassificationCheck && (!this.selectedClassifyCategory || !this.selectedClassifySubType)) {
      this.utilityService.showWarn('Please select category and sub type');
      return;
    }

    if (this.isExtractDocumentDetailCheck && !this.selectedClassifyCategory) {
      this.utilityService.showWarn('Please select category');
      return;
    }

    this.isLoading = true;
    this.ocrResponse = null;

    const formData = new FormData();
    let url = '';
    if (this.selectedDocType === 'Tyre Number') {
      url = this.extractTyreNumberUrl;
      formData.append('image', this.selectedFile);
    } else if (this.selectedDocType === 'Container Number') {
      url = this.extractContainerNumberUrl;
      formData.append('image', this.selectedFile);
    } else if (this.selectedDocType === 'Person With Logo') {
      url = this.detectPersonWithLogoUrl;
      formData.append('file', this.selectedFile);
    } else if (this.selectedDocType === 'Classify Document') {
      url = this.classifyDocumentUrl;
      formData.append('file', this.selectedFile);
      formData.append('document_type', this.selectedClassifyCategory);
      formData.append('document_sub_type', this.selectedClassifySubType);
    } else if (this.selectedDocType === 'Extract Document Detail') {
      url = this.extractDocumentDetailUrl;
      formData.append('file', this.selectedFile);
      formData.append('document_type', this.selectedClassifyCategory);
      formData.append('document_sub_type', this.selectedClassifySubType);
    } else if (this.selectedDocType === 'Recognize License Plate') {
      url = this.recognizeLicensePlateUrl;
      formData.append('image', this.selectedFile);
    } else if (this.selectedDocType === 'Validate Number Plate With Human Detect') {
      url = this.validateNumberPlateWithHumanDetectUrl;
      formData.append('image', this.selectedFile);
    } else if (this.selectedDocType === 'Check Duplicate Image') {
      url = this.checkDuplicateImageUrl;
      formData.append('image', this.selectedFile);
      formData.append('folderName', this.selectedDuplicateFolder);
      formData.append('bucketName', 'backup_ap');
    } else if (this.selectedDocType === 'Extract CN Details') {
      url = this.extractGcDetailsUrl;
      formData.append('file', this.selectedFile);
    } else if (this.selectedDocType === 'Extract Contract Clauses') {
      url = this.extractContractClausesUrl;
      formData.append('file', this.selectedFile);
    } else {
      this.isLoading = false;
      return this.utilityService.showWarn('Invalid processing type selected');
    }

    this.http.post(url, formData).subscribe({
      next: (response: any) => {
        this.ocrResponse = response;
        this.isLoading = false;
        this.utilityService.showSuccess('Image processed successfully');
      },
      error: (error: any) => {
        this.isLoading = false;
        this.utilityService.showError('Failed to process image: ' + (error.error?.message || error.message));
        console.error('Error processing image:', error);
      }
    });
  }

  getFormattedJson(obj: any): string {
    return JSON.stringify(obj, null, 2);
  }

  clearAll(): void {
    this.selectedFile = null;
    this.imagePreview = null;
    this.ocrResponse = null;
    this.selectedDocType = '';
    this.selectedDuplicateFolder = '';
    this.selectedClassifyCategory = '';
    this.selectedClassifySubType = '';
    this.classifySubTypeOptions = [];
    this.isPdfFile = false;
  }

  objectKeys(obj: any): string[] {
    return obj ? Object.keys(obj) : [];
  }

  formatValue(value: any): string {
    if (typeof value === 'object' && value !== null) {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  }

  copyToClipboard(): void {
    const text = this.getFormattedJson(this.ocrResponse);
    navigator.clipboard.writeText(text).then(() => {
      this.utilityService.showSuccess('JSON response copied to clipboard');
    }).catch(err => {
      console.error('Failed to copy: ', err);
      this.utilityService.showError('Failed to copy JSON response to clipboard');
    });
  }

  openImageDialog(): void {
    this.showImageDialog = true;
  }

  closeImageDialog(): void {
    this.showImageDialog = false;
  }

  onDragOver(event: DragEvent): void {
    if (!this.selectedDocType) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onDrop(event: DragEvent): void {
    if (!this.selectedDocType) {
      this.utilityService.showWarn('Please select document type first');
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      this.handleFileUpload(file);
    }
  }

  private handleFileUpload(file: File): void {
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';

    if (!isImage && !isPdf) {
      this.utilityService.showWarn('Please select an image or PDF file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.utilityService.showWarn('File size should not exceed 10MB.');
      return;
    }
    this.selectedFile = file;
    this.ocrResponse = null;
    this.isPdfFile = isPdf;
    if (isImage) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.imagePreview = e.target.result;
      };
      reader.readAsDataURL(file);
    } else {
      this.imagePreview = null;
    }

    this.utilityService.showSuccess(`${file.name} selected successfully`);
  }
}
